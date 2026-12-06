import { VEICULOS, type Veiculo } from '../sim';

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const numero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
const pct = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 });

export const formatarMoeda = (v: number) => moeda.format(Math.round(v) === 0 ? 0 : v);
export const formatarNumero = (v: number) => numero.format(v);
export const formatarDecimal = (v: number) => decimal.format(v);
export const formatarPct = (v: number) => pct.format(v);
export const formatarKm = (v: number) => `${numero.format(v)} km`;

export function formatarIdade(semanas: number): string {
  if (semanas < 52) return semanas === 1 ? '1 semana' : `${semanas} semanas`;
  const anos = Math.floor(semanas / 52);
  return anos === 1 ? '1 ano' : `${anos} anos`;
}

/** Nome curto e estável do veículo: “Carreta 02”. */
export function rotuloVeiculo(v: Pick<Veiculo, 'id' | 'tipo'>): string {
  return `${VEICULOS[v.tipo].nome} ${v.id.replace(/\D/g, '').padStart(2, '0')}`;
}
