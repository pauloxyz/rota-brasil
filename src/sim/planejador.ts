import { PLANEJADOR, type TipoCarga } from './balance';
import type { Conjunto } from './frota';
import { maturidade } from './mercado';
import { distanciaKm } from './geo';
import { cenario, contextoRota, custosFixosConjuntos, equipesDe, type ParametrosRota } from './rotas';
import { rotasNovasPossiveis, type RotaSugerida } from './sugestoes';
import type { GameState } from './tipos';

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

type BaseCurva = Omit<ParametrosRota, 'fatorDemanda' | 'fatorPreco' | 'maturidade'> & { semanasOperacao?: number };

/**
 * Curva de lucro de uma rota, semana a semana de operação, a partir da semana de calendário dada.
 * Greve e chuva valem só para a semana atual: projetar um evento passageiro por meio ano
 * condenaria rotas boas, então da segunda semana em diante a capacidade volta ao normal.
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
  opcoes: { carga?: TipoCarga; quantas?: number } = {},
): Plano {
  const filtradas = opcoes.carga
    ? rotasNovasPossiveis(e, c).filter((r) => r.carga === opcoes.carga)
    : rotasNovasPossiveis(e, c);
  const candidatas = [...filtradas].sort((a, b) => b.nota - a.nota).slice(0, PLANEJADOR.candidatos);
  const avaliadas = candidatas
    .map((r) => ({
      ...r,
      curva: curvaRota({
        ...contextoRota(e, r.origemId, r.destinoId),
        equipes: equipesDe(e, [c], 'padrao'),
        origemId: r.origemId,
        destinoId: r.destinoId,
        carga: r.carga,
        semana: e.semana,
        dificuldade: e.empresa.dificuldade,
        conjuntos: [c],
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
