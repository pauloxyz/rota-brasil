import { PLANEJADOR, VEICULOS, type TipoCarga } from './balance';
import { montarConjuntos, type Conjunto } from './frota';
import { CARGAS, maturidade } from './mercado';
import { distanciaKm } from './geo';
import { aceitaCarga, atribuirConjunto, cenario, conjuntosDaRota, contextoRota, criarRota, custosFixosConjuntos, equipesDe, excluirRota, rotaDoCavalo, type ParametrosRota } from './rotas';
import { rotasNovasPossiveis, type RotaSugerida } from './sugestoes';
import type { GameState, Resultado, Rota } from './tipos';

/**
 * Como a rota se comporta ao longo das primeiras semanas de operação: a carga cresce com a
 * maturidade e a sazonalidade muda com o calendário. É o que responde "vale a pena abrir?",
 * que o lucro de uma semana só não responde.
 */
export interface CurvaRota {
  /** Lucro previsto em cada semana de operação, da primeira ao fim do horizonte. */
  porSemana: readonly number[];
  /** Primeira semana de operação com lucro; null se não fica positiva dentro do horizonte. */
  semanasAteLucro: number | null;
  /** Soma dos lucros no horizonte, já descontado o prejuízo das primeiras semanas. */
  acumulado: number;
  /** Pior resultado acumulado no caminho: o caixa que a rota consome antes de se pagar. */
  buraco: number;
  /** Semanas somadas (o horizonte). */
  horizonteSemanas: number;
}

type BaseCurva = Omit<ParametrosRota, 'fatorDemanda' | 'fatorPreco' | 'maturidade'> & {
  semanasOperacao?: number;
  /** Por quantas semanas o ataque de rival ainda vale; sem isso, vale o horizonte inteiro. */
  semanasAtaque?: number;
};

/**
 * Curva de lucro de uma rota, semana a semana de operação, a partir da semana de calendário dada.
 * Greve e chuva valem só para a semana atual: projetar um evento passageiro por meio ano
 * condenaria rotas boas, então da segunda semana em diante a capacidade volta ao normal. O ataque
 * de um rival vale pelas semanas que ele ainda tem (`semanasAtaque`), pelo mesmo motivo.
 */
export function curvaRota(base: BaseCurva, horizonte: number = PLANEJADOR.horizonteSemanas): CurvaRota {
  const inicio = base.semanasOperacao ?? 0;
  const porSemana: number[] = [];
  let acumulado = 0;
  let buraco = 0;
  let semanasAteLucro: number | null = null;
  for (let s = 0; s < horizonte; s++) {
    const c = cenario({
      ...base,
      fatorCapacidade: s === 0 ? base.fatorCapacidade : 1,
      rivalAtaca: !!base.rivalAtaca && s < (base.semanasAtaque ?? horizonte),
      semana: base.semana + s,
      maturidade: maturidade(inicio + s),
    });
    porSemana.push(c.lucro);
    acumulado += c.lucro;
    buraco = Math.min(buraco, acumulado);
    if (semanasAteLucro === null && c.lucro > 0) semanasAteLucro = s;
  }
  return { porSemana, semanasAteLucro, acumulado, buraco, horizonteSemanas: horizonte };
}

/**
 * O que o conjunto custa por semana sem rodar: salário, estrutura, seguro e depreciação pela idade.
 * É a régua que importa — o lucro de uma rota já desconta esses custos, então uma rota que perde
 * menos que isso ainda é melhor do que deixar o caminhão na garagem.
 */
export function custoParado(e: GameState, c: Conjunto): number {
  return custosFixosConjuntos({ conjuntos: [c], semana: e.semana, jornada: 'padrao', equipes: equipesDe(e, [c], 'padrao') }, []).total;
}

export interface RotaPlanejada extends RotaSugerida {
  curva: CurvaRota;
}

export interface Plano {
  /** Rotas que este conjunto poderia abrir a partir das filiais, já com o filtro de carga. */
  possiveis: number;
  /** Dessas, quantas dão lucro quando a rota amadurece. */
  promissoras: number;
  /** As melhores, pelo resultado acumulado no horizonte. */
  melhores: readonly RotaPlanejada[];
}

/**
 * As melhores rotas novas para o conjunto, ordenadas pelo resultado acumulado no horizonte.
 * A nota barata (lucro agora + lucro maduro) só pré-seleciona os candidatos; quem ordena o
 * que aparece na tela é a curva inteira.
 */
export function planejarRotas(
  e: GameState,
  c: Conjunto,
  opcoes: { carga?: TipoCarga; cargas?: readonly TipoCarga[]; quantas?: number; conjuntos?: readonly Conjunto[] } = {},
): Plano {
  // O filtro de carga entra antes da pré-seleção pela nota: senão as 22 candidatas podem
  // ser todas de uma carga que não serve, e a lista volta vazia.
  const cargas = opcoes.cargas ?? (opcoes.carga ? [opcoes.carga] : null);
  const todas = rotasNovasPossiveis(e, c);
  const filtradas = cargas ? todas.filter((r) => cargas.includes(r.carga)) : todas;
  const candidatas = [...filtradas].sort((a, b) => b.nota - a.nota).slice(0, PLANEJADOR.candidatos);
  const avaliadas = candidatas
    .map((r) => ({
      ...r,
      curva: curvaRota({
        ...contextoRota(e, r.origemId, r.destinoId),
        equipes: equipesDe(e, opcoes.conjuntos ?? [c], 'padrao'),
        origemId: r.origemId,
        destinoId: r.destinoId,
        carga: r.carga,
        semana: e.semana,
        dificuldade: e.empresa.dificuldade,
        conjuntos: opcoes.conjuntos ?? [c],
      }),
    }))
    .sort((a, b) => b.curva.acumulado - a.curva.acumulado);
  const melhores = semIdaEVolta(e, avaliadas).slice(0, opcoes.quantas ?? PLANEJADOR.quantas);
  return {
    possiveis: filtradas.length,
    promissoras: filtradas.filter((r) => r.previsao.madura.lucro > 0).length,
    melhores,
  };
}

/**
 * Ida e volta da mesma dupla de cidades rendem o mesmo quando a carga disponível passa da
 * capacidade do caminhão, e duas linhas iguais só gastam a tabela. Fica a de melhor
 * resultado; no empate, a que sai mais perto de uma filial.
 */
function semIdaEVolta(e: GameState, rotas: readonly RotaPlanejada[]): RotaPlanejada[] {
  const porDupla = new Map<string, RotaPlanejada>();
  for (const r of rotas) {
    const chave = [r.origemId, r.destinoId].sort().join('|') + r.carga;
    const atual = porDupla.get(chave);
    if (!atual) {
      porDupla.set(chave, r);
      continue;
    }
    const melhor =
      r.curva.acumulado > atual.curva.acumulado || (r.curva.acumulado === atual.curva.acumulado && distanciaDaFilial(e, r.origemId) < distanciaDaFilial(e, atual.origemId))
        ? r
        : atual;
    porDupla.set(chave, melhor);
  }
  return [...porDupla.values()].sort((a, b) => b.curva.acumulado - a.curva.acumulado);
}

function distanciaDaFilial(e: GameState, cidadeId: string): number {
  return Math.min(...e.filiais.map((f) => distanciaKm(f.cidadeId, cidadeId)));
}

/* ─────────────────────── Distribuir os conjuntos ociosos ─────────────────────── */

export interface AlocacaoFrota {
  conjunto: Conjunto;
  rota: RotaPlanejada;
}

export interface PlanoFrota {
  /** Conjuntos completos que não estão em nenhuma rota. */
  ociosos: readonly Conjunto[];
  /** Conjunto → rota nova, uma rota diferente para cada um. */
  alocacoes: readonly AlocacaoFrota[];
  /** Ociosos que ficaram de fora: nenhuma rota livre que renda mais do que a garagem. */
  semRota: readonly Conjunto[];
  /** Soma dos resultados acumulados no horizonte. */
  acumulado: number;
  /** Caixa que as rampas somadas consomem no pior ponto. */
  buraco: number;
  /** O que os conjuntos ociosos custam por semana parados, que é a alternativa ao plano. */
  custoParados: number;
}

const chaveRota = (r: Pick<RotaPlanejada, 'origemId' | 'destinoId' | 'carga'>) => `${r.origemId}|${r.destinoId}|${r.carga}`;

/**
 * Uma rota nova para cada conjunto ocioso, da melhor para a pior, sem repetir rota e sem passar do
 * caixa disponível (guardada a reserva). É o "distribua os ociosos" que, conjunto por conjunto,
 * ninguém faz à mão quando a frota cresce.
 */
export function planejarFrota(e: GameState): PlanoFrota {
  const { conjuntos } = montarConjuntos(e.frota);
  const emRota = rotaDoCavalo(e);
  const ociosos = conjuntos.filter((c) => !emRota.has(c.cavalo.id));
  const tomadas = new Set<string>();
  const alocacoes: AlocacaoFrota[] = [];
  const semRota: Conjunto[] = [];
  let buraco = 0;
  let acumulado = 0;
  let custoParados = 0;
  for (const conjunto of ociosos) {
    const parado = custoParado(e, conjunto);
    custoParados += parado;
    const candidatas = planejarRotas(e, conjunto, { quantas: PLANEJADOR.candidatos }).melhores;
    // A alternativa não é zero, é a garagem: parado, o conjunto já perde `parado` por semana.
    // Guardar caixa deixando o caminhão parado custa mais do que a rampa de qualquer rota decente.
    const escolhida = candidatas.find((r) => !tomadas.has(chaveRota(r)) && r.curva.acumulado > -parado * r.curva.horizonteSemanas);
    if (!escolhida) {
      semRota.push(conjunto);
      continue;
    }
    tomadas.add(chaveRota(escolhida));
    alocacoes.push({ conjunto, rota: escolhida });
    buraco += escolhida.curva.buraco;
    acumulado += escolhida.curva.acumulado;
  }
  return { ociosos, alocacoes, semRota, acumulado, buraco, custoParados };
}

/** Abre as rotas do plano da frota e põe cada conjunto ocioso na sua. */
export function distribuirOciosos(estado: GameState): Resultado {
  const plano = planejarFrota(estado);
  if (plano.ociosos.length === 0) return { ok: false, erro: 'Nenhum conjunto ocioso para distribuir.' };
  if (plano.alocacoes.length === 0) return { ok: false, erro: 'Nenhuma rota nova livre rende mais do que deixar estes conjuntos parados.' };
  let e = estado;
  for (const a of plano.alocacoes) {
    const criada = criarRota(e, a.rota.origemId, a.rota.destinoId, a.rota.carga);
    if (!criada.ok) return criada;
    const posta = atribuirConjunto(criada.estado, criada.estado.rotas.at(-1)!.id, a.conjunto.cavalo.id);
    if (!posta.ok) return posta;
    e = posta.estado;
  }
  return { ok: true, estado: e };
}

/* ─────────────────────── Trocar de trecho ─────────────────────── */

export interface Alternativa {
  /** A rota aberta daqui para a frente, com a maturidade que ela já tem. */
  atual: CurvaRota;
  /** As melhores rotas novas para os mesmos conjuntos, começando do zero. */
  melhores: readonly RotaPlanejada[];
  /** Quanto a melhor alternativa rende a mais no horizonte (negativo: ficar é melhor). */
  ganho: number;
}

/**
 * Compara a rota aberta com as melhores rotas novas para os mesmos conjuntos, no mesmo horizonte.
 * A rota aberta entra com a maturidade que já conquistou e as novas pagam a rampa desde o começo,
 * que é exatamente o que torna a conta difícil de fazer de cabeça.
 */
export function compararTrechos(e: GameState, rota: Rota, opcoes: { quantas?: number } = {}): Alternativa | null {
  const conjuntos = conjuntosDaRota(e, rota);
  if (conjuntos.length === 0) return null;
  if (e.contratos.some((c) => c.rotaId === rota.id)) return null;
  const ataque = e.ataques.find((a) => a.rotaId === rota.id);
  const atual = curvaRota({
    ...contextoRota(e, rota.origemId, rota.destinoId),
    equipes: equipesDe(e, conjuntos, rota.jornada),
    jornada: rota.jornada,
    sobrepeso: rota.sobrepeso,
    rivalAtaca: !!ataque,
    semanasAtaque: ataque ? Math.max(0, ataque.ate - e.semana + 1) : 0,
    defesaPreco: rota.defesaPreco,
    origemId: rota.origemId,
    destinoId: rota.destinoId,
    carga: rota.carga,
    semana: e.semana,
    dificuldade: e.empresa.dificuldade,
    conjuntos,
    semanasOperacao: rota.semanasOperacao,
  });
  // A rota nova tem de servir a todos os conjuntos da rota, não só ao primeiro.
  const cargas = CARGAS.filter((carga) => conjuntos.every((c) => aceitaCarga(c.implemento, carga)));
  const melhores = planejarRotas(e, conjuntos[0]!, { quantas: opcoes.quantas ?? PLANEJADOR.alternativas, cargas, conjuntos }).melhores;
  return { atual, melhores, ganho: melhores.length === 0 ? 0 : melhores[0]!.curva.acumulado - atual.acumulado };
}

/** Fecha a rota e abre outra no lugar, com os mesmos conjuntos. */
export function trocarTrecho(estado: GameState, rotaId: string, origemId: string, destinoId: string, carga: TipoCarga): Resultado {
  const rota = estado.rotas.find((r) => r.id === rotaId);
  if (!rota) return { ok: false, erro: 'Rota não encontrada.' };
  const porCavalo = new Map(montarConjuntos(estado.frota).conjuntos.map((c) => [c.cavalo.id, c]));
  const cavalos = rota.conjuntos.filter((id) => porCavalo.has(id));
  const incapaz = cavalos.map((id) => porCavalo.get(id)!).find((c) => !aceitaCarga(c.implemento, carga));
  if (incapaz) return { ok: false, erro: `${VEICULOS[incapaz.implemento.tipo].nome} não leva esta carga: retire o conjunto antes de trocar de trecho.` };
  const fechada = excluirRota(estado, rotaId);
  if (!fechada.ok) return fechada;
  const criada = criarRota(fechada.estado, origemId, destinoId, carga);
  if (!criada.ok) return criada;
  let e = criada.estado;
  const nova = e.rotas.at(-1)!.id;
  for (const cavaloId of cavalos) {
    const posta = atribuirConjunto(e, nova, cavaloId);
    if (!posta.ok) return posta;
    e = posta.estado;
  }
  return { ok: true, estado: e };
}
