import { ATAQUE_RIVAL, CALENDARIO, CONTRATOS, DIFICULDADES, DISPUTA_CONTRATO } from './balance';
import { cidade } from './data/cidades';
import { RIVAIS, rival, type RivalBase } from './data/rivais';
import { distanciaKm } from './geo';
import { maturidade, precoBaseTonelada } from './mercado';
import { montarConjuntos } from './frota';
import { noticiar } from './pessoas';
import type { Rng } from './rng';
import type { Ataque, Contrato, GameState, OfertaContrato, Resultado, Rota } from './tipos';

export function forcaRival(r: RivalBase, semana: number): number {
  return r.forca * (1 + ATAQUE_RIVAL.crescimentoAnualForca * (semana / CALENDARIO.semanasPorAno));
}

/** Presença do rival numa cidade: força × proximidade da sede. */
export function presenca(r: RivalBase, cidadeId: string, semana: number): number {
  return forcaRival(r, semana) * Math.exp(-distanciaKm(r.sedeId, cidadeId) / ATAQUE_RIVAL.alcanceKm);
}

/** Rival com mais presença entre origem e destino. */
export function rivalMaisForte(origemId: string, destinoId: string, semana: number): RivalBase {
  let melhor = RIVAIS[0]!;
  let valor = -1;
  for (const r of RIVAIS) {
    const v = presenca(r, origemId, semana) + presenca(r, destinoId, semana);
    if (v > valor) [melhor, valor] = [r, v];
  }
  return melhor;
}

export function ataqueNaRota(e: Pick<GameState, 'ataques'>, rotaId: string): Ataque | undefined {
  return e.ataques.find((a) => a.rotaId === rotaId);
}

/** Atenção que a empresa chama no mercado, pelo tamanho da frota. */
function atencao(e: GameState): number {
  return Math.min(ATAQUE_RIVAL.atencaoMaxima, 1 + ATAQUE_RIVAL.atencaoPorConjunto * montarConjuntos(e.frota).conjuntos.length);
}

/** Chance de algum rival atacar esta rota nesta semana. */
export function chanceAtaque(e: GameState, rota: Rota): number {
  if (rota.conjuntos.length === 0 || ataqueNaRota(e, rota.id) || rota.protegidaAte > e.semana) return 0;
  const presencaTotal = RIVAIS.reduce((s, r) => s + presenca(r, rota.origemId, e.semana) + presenca(r, rota.destinoId, e.semana), 0) / 2; // fixo: média das duas pontas
  const lucro = rota.ultima?.contribuicao ?? 0;
  const temContrato = e.contratos.some((c) => c.rotaId === rota.id);
  return (
    ATAQUE_RIVAL.chanceBaseSemana *
    DIFICULDADES[e.empresa.dificuldade].agressividadeRival *
    presencaTotal *
    (0.5 + maturidade(rota.semanasOperacao)) * // fixo: rota madura vale mais a pena atacar
    (lucro > 0 ? ATAQUE_RIVAL.fatorLucrativa : ATAQUE_RIVAL.fatorPrejuizo) *
    (temContrato ? ATAQUE_RIVAL.fatorContrato : 1) *
    atencao(e)
  );
}

function sortearRival(rng: Rng, rota: Rota, semana: number): RivalBase {
  const pesos = RIVAIS.map((r) => presenca(r, rota.origemId, semana) + presenca(r, rota.destinoId, semana));
  let x = rng.next() * pesos.reduce((s, p) => s + p, 0);
  for (let i = 0; i < RIVAIS.length; i++) {
    x -= pesos[i]!;
    if (x <= 0) return RIVAIS[i]!;
  }
  return RIVAIS.at(-1)!;
}

const nomeRotaCurto = (r: Rota) => `${cidade(r.origemId).nome} → ${cidade(r.destinoId).nome}`;

/** Ataques começam e terminam; rivais fecham ofertas disputadas. Roda no início do turno. */
export function processarRivais(e: GameState, rng: Rng) {
  const rotas = new Map(e.rotas.map((r) => [r.id, r]));
  const seguem: Ataque[] = [];
  for (const a of e.ataques) {
    const rota = rotas.get(a.rotaId);
    if (!rota) continue;
    const desistiu = rota.defesaPreco && rng.chance(ATAQUE_RIVAL.desistenciaComDefesa);
    if (a.ate < e.semana || desistiu) {
      rota.protegidaAte = e.semana + ATAQUE_RIVAL.tregua;
      noticiar(
        e,
        'boa',
        desistiu
          ? `${rival(a.rivalId).nome} desistiu de ${nomeRotaCurto(rota)} depois da sua resposta no preço.`
          : `${rival(a.rivalId).nome} recuou em ${nomeRotaCurto(rota)}. O preço volta ao normal.`,
      );
    } else seguem.push(a);
  }
  e.ataques = seguem;

  for (const rota of e.rotas) {
    if (!rng.chance(chanceAtaque(e, rota))) continue;
    const r = sortearRival(rng, rota, e.semana);
    const ate = e.semana + rng.int(ATAQUE_RIVAL.duracaoMinSemanas, ATAQUE_RIVAL.duracaoMaxSemanas) - 1;
    e.ataques.push({ rivalId: r.id, rotaId: rota.id, inicio: e.semana, ate });
    noticiar(
      e,
      'ruim',
      `${r.nome} entrou em ${nomeRotaCurto(rota)} com frete mais barato.${rota.defesaPreco ? ' Sua equipe comercial responde baixando o preço.' : ' Sem resposta, você perde clientes do spot.'}`,
    );
  }

  const fechadas: OfertaContrato[] = [];
  for (const o of e.ofertas) if (o.disputadaPor && rng.chance(DISPUTA_CONTRATO.chanceRivalFecha)) fechadas.push(o);
  if (fechadas.length > 0) {
    e.ofertas = e.ofertas.filter((o) => !fechadas.includes(o));
    for (const o of fechadas) noticiar(e, 'alerta', `${rival(o.disputadaPor!).nome} fechou antes o contrato de ${o.cliente}.`);
  }
}

/** Sorteia se a oferta nova já chega disputada por um rival. */
export function sortearDisputa(rng: Rng, origemId: string, destinoId: string, semana: number): string | null {
  return rng.chance(DISPUTA_CONTRATO.chanceDisputa) ? rivalMaisForte(origemId, destinoId, semana).id : null;
}

/** Ao fim do contrato, o cliente pode oferecer renovação a preço atualizado. */
export function talvezRenovar(e: GameState, c: Contrato, rng: Rng) {
  if (!rng.chance(DISPUTA_CONTRATO.chanceRenovacao)) return false;
  const preco = precoBaseTonelada(c.origemId, c.destinoId, c.carga) * rng.range(CONTRATOS.descontoMin, CONTRATOS.descontoMax);
  e.ofertas.push({
    id: `o${e.proximoId++}`,
    cliente: c.cliente,
    origemId: c.origemId,
    destinoId: c.destinoId,
    carga: c.carga,
    toneladasSemana: c.toneladasSemana,
    precoTonelada: Math.round(preco * 100) / 100, // fixo: centavos
    duracaoSemanas: c.duracaoSemanas,
    multaPorTonelada: Math.round(preco * CONTRATOS.multaSobrePreco * 100) / 100, // fixo: centavos
    expiraEm: e.semana + CONTRATOS.validadeOfertaSemanas,
    disputadaPor: sortearDisputa(rng, c.origemId, c.destinoId, e.semana),
    renovacao: true,
  });
  return true;
}

export function mudarDefesa(estado: GameState, rotaId: string, defesa: boolean): Resultado {
  if (!estado.rotas.some((r) => r.id === rotaId)) return { ok: false, erro: 'Rota não encontrada.' };
  return { ok: true, estado: { ...estado, rotas: estado.rotas.map((r) => (r.id === rotaId ? { ...r, defesaPreco: defesa } : r)) } };
}
