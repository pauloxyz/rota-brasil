import { CONTRATO_INICIAL, CONTRATOS, IMPLEMENTO_PADRAO, RECUPERACAO, VEICULOS, type TipoCarga } from './balance';
import { emRecuperacao } from './financas-calc';
import { limiteChequeEspecial } from './financas';
import { montarConjuntos } from './frota';
import { CIDADES } from './data/cidades';
import { CLIENTES } from './data/clientes';
import { distanciaKm } from './geo';
import { afinidadeDestino, CARGAS, origemGera, precoBaseTonelada } from './mercado';
import { Rng } from './rng';
import { sortearDisputa } from './rivais';
import { novaRotaEm, pertoDeFilial, viagensMaximas } from './rotas';
import type { Contrato, GameState, OfertaContrato, Resultado } from './tipos';

/** Gera novas ofertas de contrato perto das filiais (muta o estado clonado). */
export function gerarOfertas(e: GameState, rng: Rng) {
  const origens = CIDADES.filter((c) => pertoDeFilial(e, c.id));
  const quantas = CONTRATOS.ofertasPorRodada - (emRecuperacao(e) ? RECUPERACAO.ofertasMenos : 0);
  for (let i = 0; i < quantas; i++) {
    const origem = rng.pick(origens);
    const cargas = CARGAS.filter((c) => origemGera(origem.id, c));
    if (cargas.length === 0) continue;
    const carga: TipoCarga = rng.pick(cargas);
    const destinos = CIDADES.filter((d) => {
      const km = distanciaKm(origem.id, d.id);
      return km >= CONTRATOS.distanciaMinKm && km <= CONTRATOS.distanciaMaxKm && afinidadeDestino(d.id, carga) >= 0.5; // fixo: só destinos que de fato recebem a carga
    });
    if (destinos.length === 0) continue;
    const destino = rng.pick(destinos);
    const repetida = [...e.ofertas, ...e.contratos].some((o) => o.origemId === origem.id && o.destinoId === destino.id && o.carga === carga);
    if (repetida) continue;
    const preco = precoBaseTonelada(origem.id, destino.id, carga) * rng.range(CONTRATOS.descontoMin, CONTRATOS.descontoMax);
    const km = distanciaKm(origem.id, destino.id);
    const capacidadeFrota = montarConjuntos(e.frota).conjuntos.reduce((s, c) => s + viagensMaximas(km, 0) * VEICULOS[c.implemento.tipo].capacidadeT, 0);
    const maxT = Math.min(CONTRATOS.toneladasMax, Math.max(CONTRATOS.toneladasMin, capacidadeFrota * CONTRATOS.fatorTamanhoFrota));
    const passo = 10; // fixo: volumes redondos
    const oferta: OfertaContrato = {
      id: `o${e.proximoId}`,
      cliente: rng.pick(CLIENTES[carga]),
      origemId: origem.id,
      destinoId: destino.id,
      carga,
      toneladasSemana: Math.max(passo, Math.round(rng.range(CONTRATOS.toneladasMin, Math.max(CONTRATOS.toneladasMin, maxT)) / passo) * passo),
      precoTonelada: Math.round(preco * 100) / 100, // fixo: centavos
      duracaoSemanas: rng.pick(CONTRATOS.duracoesSemanas),
      multaPorTonelada: Math.round(preco * CONTRATOS.multaSobrePreco * 100) / 100, // fixo: centavos
      expiraEm: e.semana + CONTRATOS.validadeOfertaSemanas,
      disputadaPor: sortearDisputa(rng, origem.id, destino.id, e.semana),
      renovacao: false,
    };
    e.proximoId += 1;
    e.ofertas.push(oferta);
  }
}

/** Oferta de partida na sede, do tamanho de um conjunto, com preço cheio. Usa um sorteio à parte. */
export function gerarOfertaInicial(e: GameState): OfertaContrato | null {
  const sede = e.filiais.find((f) => f.sede);
  if (!sede) return null;
  const rng = new Rng((e.semente ^ CONTRATO_INICIAL.sal) >>> 0);
  const cargas = CARGAS.filter((c) => origemGera(sede.cidadeId, c));
  const carga: TipoCarga | undefined = cargas.includes('seca') ? 'seca' : cargas[0];
  if (!carga) return null;
  const destinos = CIDADES.filter((d) => {
    const km = distanciaKm(sede.cidadeId, d.id);
    return km >= CONTRATO_INICIAL.distanciaMinKm && km <= CONTRATO_INICIAL.distanciaMaxKm && afinidadeDestino(d.id, carga) >= 0.5; // fixo: destinos que recebem a carga
  });
  if (destinos.length === 0) return null;
  const destino = rng.pick(destinos);
  const km = distanciaKm(sede.cidadeId, destino.id);
  const passo = 10; // fixo: volumes redondos
  const capacidade = viagensMaximas(km, 0) * VEICULOS[IMPLEMENTO_PADRAO[carga]].capacidadeT;
  const preco = precoBaseTonelada(sede.cidadeId, destino.id, carga) * CONTRATO_INICIAL.precoSobreBase;
  return {
    id: `o${e.proximoId}`,
    cliente: rng.pick(CLIENTES[carga]),
    origemId: sede.cidadeId,
    destinoId: destino.id,
    carga,
    toneladasSemana: Math.max(passo, Math.floor((capacidade * CONTRATO_INICIAL.ocupacao) / passo) * passo),
    precoTonelada: Math.round(preco * 100) / 100, // fixo: centavos
    duracaoSemanas: CONTRATO_INICIAL.duracaoSemanas,
    multaPorTonelada: Math.round(preco * CONTRATOS.multaSobrePreco * 100) / 100, // fixo: centavos
    expiraEm: e.semana + CONTRATO_INICIAL.validadeSemanas,
    disputadaPor: null,
    renovacao: false,
  };
}

/** Aceita a oferta; se ainda não existe a rota correspondente, ela é aberta. */
export function aceitarOferta(estado: GameState, ofertaId: string): Resultado {
  const oferta = estado.ofertas.find((o) => o.id === ofertaId);
  if (!oferta) return { ok: false, erro: 'Oferta não encontrada ou expirada.' };
  const e: GameState = {
    ...estado,
    rotas: estado.rotas.map((r) => ({ ...r, conjuntos: [...r.conjuntos] })),
    ofertas: estado.ofertas.filter((o) => o.id !== ofertaId),
    contratos: [...estado.contratos],
  };
  const rota =
    e.rotas.find((r) => r.origemId === oferta.origemId && r.destinoId === oferta.destinoId && r.carga === oferta.carga) ??
    novaRotaEm(e, oferta.origemId, oferta.destinoId, oferta.carga);
  const contrato: Contrato = {
    id: oferta.id,
    cliente: oferta.cliente,
    origemId: oferta.origemId,
    destinoId: oferta.destinoId,
    carga: oferta.carga,
    toneladasSemana: oferta.toneladasSemana,
    precoTonelada: oferta.precoTonelada,
    duracaoSemanas: oferta.duracaoSemanas,
    multaPorTonelada: oferta.multaPorTonelada,
    rotaId: rota.id,
    inicioEm: e.semana,
    semanasRestantes: oferta.duracaoSemanas,
  };
  e.contratos.push(contrato);
  return { ok: true, estado: e };
}

export function recusarOferta(estado: GameState, ofertaId: string): Resultado {
  return { ok: true, estado: { ...estado, ofertas: estado.ofertas.filter((o) => o.id !== ofertaId) } };
}

/** Multa para rescindir o contrato agora. */
export function custoRescisao(c: Pick<Contrato, 'toneladasSemana' | 'multaPorTonelada' | 'semanasRestantes'>): number {
  return Math.round(c.toneladasSemana * c.multaPorTonelada * Math.min(CONTRATOS.rescisaoSemanasMulta, c.semanasRestantes));
}

/** Encerra o contrato antes do fim pagando a multa de rescisão. A rota continua, no spot. */
export function rescindirContrato(estado: GameState, contratoId: string): Resultado {
  const c = estado.contratos.find((x) => x.id === contratoId);
  if (!c) return { ok: false, erro: 'Contrato não encontrado.' };
  const custo = custoRescisao(c);
  if (estado.caixa - custo < -limiteChequeEspecial(estado))
    return { ok: false, erro: `O caixa e o cheque especial não cobrem a multa de rescisão de R$ ${custo.toLocaleString('pt-BR')}.` };
  return {
    ok: true,
    estado: {
      ...estado,
      caixa: estado.caixa - custo,
      contratos: estado.contratos.filter((x) => x.id !== contratoId),
      lancamentosPendentes: [
        ...estado.lancamentosPendentes,
        { categoria: 'multa-contratual', descricao: `Rescisão do contrato com ${c.cliente}`, valor: -custo, caixa: true, resultado: true, rotaId: c.rotaId },
      ],
    },
  };
}
