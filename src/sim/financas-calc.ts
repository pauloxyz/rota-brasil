import { ARRENDAMENTO, CALENDARIO, CREDITO, IPVA, DIFICULDADES, FINANCIAMENTO, INSOLVENCIA, VEICULOS, type DificuldadeId, type TipoVeiculo } from './balance';
import type { GameState } from './tipos';

/** Plano de recuperação judicial em vigor? */
export function emRecuperacao(e: Pick<GameState, 'recuperacao' | 'semana'>): boolean {
  return e.recuperacao !== null && e.semana < e.recuperacao.ate;
}

/** Motivo pelo qual bancos e arrendadores recusam crédito novo, ou null. */
export function motivoCreditoBloqueado(e: Pick<GameState, 'recuperacao' | 'semana' | 'crise'>): string | null {
  if (emRecuperacao(e)) return 'Empresa em recuperação judicial: bancos e arrendadores não liberam crédito novo.';
  if (e.crise) return `Caixa além do limite do cheque especial: crédito suspenso até regularizar (prazo de ${INSOLVENCIA.semanasTolerancia} semanas).`;
  return null;
}

/** Converte taxa anual em taxa semanal equivalente (juros compostos). */
export function taxaSemanal(anual: number): number {
  return (1 + anual) ** (1 / CALENDARIO.semanasPorAno) - 1;
}

/** Parcela constante (Tabela Price). */
export function parcelaPrice(principal: number, taxa: number, n: number): number {
  if (taxa === 0) return principal / n;
  return (principal * taxa) / (1 - (1 + taxa) ** -n);
}

export interface CotacaoFinanciamento {
  preco: number;
  entrada: number;
  financiado: number;
  taxaAnual: number;
  jurosSemanal: number;
  parcela: number;
  prazoSemanas: number;
  totalPago: number;
}

export function cotarFinanciamento(tipo: TipoVeiculo, dificuldade: DificuldadeId, entradaPct: number, prazoSemanas: number): CotacaoFinanciamento {
  const preco = VEICULOS[tipo].precoNovo;
  const entrada = Math.round(preco * Math.max(entradaPct, FINANCIAMENTO.entradaMinima));
  const financiado = preco - entrada;
  const taxaAnual = FINANCIAMENTO.taxaBaseAnual + DIFICULDADES[dificuldade].spreadJurosAnual;
  const jurosSemanal = taxaSemanal(taxaAnual);
  const parcela = Math.round(parcelaPrice(financiado, jurosSemanal, prazoSemanas));
  return { preco, entrada, financiado, taxaAnual, jurosSemanal, parcela, prazoSemanas, totalPago: entrada + parcela * prazoSemanas };
}

export interface CotacaoArrendamento {
  parcela: number;
  prazoSemanas: number;
  multaRescisao: number;
  totalPago: number;
}

export function cotarArrendamento(tipo: TipoVeiculo): CotacaoArrendamento {
  const parcela = Math.round(VEICULOS[tipo].precoNovo * ARRENDAMENTO.parcelaSemanalSobrePreco);
  return {
    parcela,
    prazoSemanas: ARRENDAMENTO.prazoSemanas,
    multaRescisao: parcela * ARRENDAMENTO.multaParcelas,
    totalPago: parcela * ARRENDAMENTO.prazoSemanas,
  };
}

const RECEITAS = new Set(['receita-frete', 'receita-contrato']);

/** Receita (fretes e contratos) das últimas semanas fechadas. */
export function receitaRecente(e: Pick<GameState, 'historico'>, semanas: number): number {
  return e.historico.slice(-semanas).reduce((s, h) => s + h.lancamentos.reduce((t, l) => t + (RECEITAS.has(l.categoria) ? l.valor : 0), 0), 0);
}

/** Receita média semanal das últimas semanas fechadas (base dos limites de crédito). */
export function receitaMediaSemanal(e: Pick<GameState, 'historico'>): number {
  const n = Math.min(e.historico.length, CREDITO.janelaReceitaSemanas);
  return n === 0 ? 0 : receitaRecente(e, n) / n;
}

/** Quanto ainda cabe de parcela semanal de arrendamento. */
export function folgaArrendamento(e: Pick<GameState, 'historico' | 'frota'>): number {
  const usado = e.frota.reduce((s, v) => s + (v.aquisicao.tipo === 'arrendado' ? v.aquisicao.parcela : 0), 0);
  return ARRENDAMENTO.limiteBaseSemanal + ARRENDAMENTO.limiteSobreReceita * receitaMediaSemanal(e) - usado;
}

/** Índice da parcela do IPVA cobrada nesta semana (0, 1, 2…), ou −1 se não há parcela. */
export function parcelaIpva(semana: number): number {
  return IPVA.semanasDoAno.indexOf((semana + CALENDARIO.semanaInicial) % CALENDARIO.semanasPorAno);
}
