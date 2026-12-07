import { CALENDARIO, DIFICULDADES, FRETE, MERCADO, PASCOA, SAZONALIDADE, type DificuldadeId, type TipoCarga } from './balance';
import { cidade, type PerfilCarga } from './data/cidades';
import { distanciaKm } from './geo';

export const CARGAS: readonly TipoCarga[] = ['seca', 'granel', 'refrigerada'];

/** A cidade gera esta carga? */
export function origemGera(cidadeId: string, carga: TipoCarga): boolean {
  const perfis = MERCADO.origemGera[carga] as readonly PerfilCarga[];
  return cidade(cidadeId).perfil.some((p) => perfis.includes(p));
}

export function cargasDaOrigem(cidadeId: string): TipoCarga[] {
  return CARGAS.filter((c) => origemGera(cidadeId, c));
}

/** Afinidade (0–1) do destino com a carga: o melhor perfil da cidade. */
export function afinidadeDestino(cidadeId: string, carga: TipoCarga): number {
  const tabela = MERCADO.afinidadeDestino[carga];
  return Math.max(0, ...cidade(cidadeId).perfil.map((p) => tabela[p]));
}

/** Multiplicador sazonal de demanda na semana (inclui Páscoa). */
export function fatorSazonal(carga: TipoCarga, semana: number): number {
  const semanaDoAno = semana % CALENDARIO.semanasPorAno;
  const mes = Math.min(SAZONALIDADE[carga].length - 1, Math.floor((semanaDoAno * SAZONALIDADE[carga].length) / CALENDARIO.semanasPorAno));
  const pascoa = semanaDoAno >= PASCOA.inicioSemana && semanaDoAno <= PASCOA.fimSemana ? PASCOA.extra[carga] : 0;
  return (SAZONALIDADE[carga][mes] ?? 1) + pascoa;
}

/** Demanda total do mercado (t/semana) entre as cidades, antes da fatia do jogador. */
export function demandaMercado(origemId: string, destinoId: string, carga: TipoCarga, semana: number, dificuldade: DificuldadeId): number {
  if (!origemGera(origemId, carga)) return 0;
  const km = distanciaKm(origemId, destinoId);
  const base = (MERCADO.escalaDemanda * cidade(origemId).peso * cidade(destinoId).peso * afinidadeDestino(destinoId, carga)) / (1 + km / MERCADO.decaimentoKm);
  return base * fatorSazonal(carga, semana) * DIFICULDADES[dificuldade].multiplicadorDemanda;
}

/** Frete base por tonelada (sem sazonalidade). */
export function precoBaseTonelada(origemId: string, destinoId: string, carga: TipoCarga): number {
  const f = FRETE[carga];
  return f.fixoPorT + f.porTkm * distanciaKm(origemId, destinoId);
}

/** Frete spot por tonelada na semana: base ajustado pela sazonalidade. */
export function precoSpotTonelada(origemId: string, destinoId: string, carga: TipoCarga, semana: number): number {
  return precoBaseTonelada(origemId, destinoId, carga) * (1 + (fatorSazonal(carga, semana) - 1) * MERCADO.elasticidadePreco);
}

/** Maturidade (0–1) a partir das semanas de operação acumuladas. */
export function maturidade(semanasOperacao: number): number {
  return 1 - Math.exp(-semanasOperacao / MERCADO.constanteMaturidadeSemanas);
}

/** Fatia do mercado capturada pelo jogador numa rota com esta maturidade. */
export function fatiaMercado(mat: number): number {
  return MERCADO.fatiaInicial + (MERCADO.fatiaMaxima - MERCADO.fatiaInicial) * mat;
}
