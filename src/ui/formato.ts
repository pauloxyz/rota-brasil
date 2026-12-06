const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const numero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });

export const formatarMoeda = (v: number) => moeda.format(v);
export const formatarNumero = (v: number) => numero.format(v);
export const formatarKm = (v: number) => `${numero.format(v)} km`;
