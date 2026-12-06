import { ARRENDAMENTO, CALENDARIO, DIFICULDADES, FINANCIAMENTO, VEICULOS, type DificuldadeId, type TipoVeiculo } from './balance';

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
