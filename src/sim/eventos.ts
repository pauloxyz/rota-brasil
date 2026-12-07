import { ALTA_DIESEL, ASSALTO, CALENDARIO, CHUVA, DIESEL, FISCALIZACAO, GREVE, JORNADAS, PESSOAS, QUEBRA } from './balance';
import { cidade, type Regiao } from './data/cidades';
import type { Conjunto } from './frota';
import type { Rng } from './rng';
import type { EventoAtivo, GameState, Rota } from './tipos';

const REGIOES: readonly Regiao[] = ['Norte', 'Nordeste', 'Centro-Oeste', 'Sudeste', 'Sul'];

/* ───────────────────────── Probabilidades ───────────────────────── */

export function chanceQuebra(c: Conjunto): number {
  return QUEBRA.coeficiente * ((1 - c.cavalo.condicao) ** 2 + QUEBRA.pesoImplemento * (1 - c.implemento.condicao) ** 2);
}

export function chanceAssalto(rota: Pick<Rota, 'origemId' | 'destinoId' | 'carga'>): number {
  const fr = (ASSALTO.fatorRegiao[cidade(rota.origemId).regiao] + ASSALTO.fatorRegiao[cidade(rota.destinoId).regiao]) / 2; // fixo: média das duas pontas
  return ASSALTO.chanceSemanaBase * fr * ASSALTO.fatorCarga[rota.carga];
}

/** Multa esperada se o conjunto for parado na fiscalização. */
export function multaSeFiscalizado(rota: Pick<Rota, 'jornada' | 'sobrepeso'>): number {
  return (JORNADAS[rota.jornada].legal ? 0 : PESSOAS.multaJornada) + (rota.sobrepeso ? FISCALIZACAO.multaPeso : 0);
}

/** Custo semanal esperado dos riscos de um conjunto nesta rota (quebra, assalto, multas). */
export function riscoEsperado(c: Conjunto, rota: Pick<Rota, 'origemId' | 'destinoId' | 'carga' | 'jornada' | 'sobrepeso'>): number {
  const reparoMedio = (QUEBRA.reparoMin + QUEBRA.reparoMax) / 2; // fixo: média de distribuição uniforme
  return chanceQuebra(c) * reparoMedio + chanceAssalto(rota) * ASSALTO.franquia + FISCALIZACAO.chanceSemana * multaSeFiscalizado(rota);
}

/* ───────────────────────── Eventos globais ───────────────────────── */

export function greveAtiva(e: Pick<GameState, 'eventos' | 'semana'>): boolean {
  return e.eventos.some((ev) => ev.tipo === 'greve' && ev.ate >= e.semana);
}

export function regioesComChuva(e: Pick<GameState, 'eventos' | 'semana'>): Set<Regiao> {
  return new Set(e.eventos.filter((ev): ev is Extract<EventoAtivo, { tipo: 'chuva' }> => ev.tipo === 'chuva' && ev.ate >= e.semana).map((ev) => ev.regiao));
}

/** Fator de capacidade da rota nesta semana por greve e chuva. */
export function fatorCapacidadeEventos(e: Pick<GameState, 'eventos' | 'semana'>, rota: Pick<Rota, 'origemId' | 'destinoId'>): number {
  let f = greveAtiva(e) ? GREVE.capacidade : 1;
  const chuva = regioesComChuva(e);
  if (chuva.has(cidade(rota.origemId).regiao) || chuva.has(cidade(rota.destinoId).regiao)) f *= CHUVA.capacidade;
  return f;
}

/** Aproximação de normal padrão (soma de 4 uniformes), determinística pelo RNG. */
function normal(rng: Rng): number {
  let s = 0;
  for (let i = 0; i < 4; i++) s += rng.next(); // fixo: 4 uniformes
  return (s - 2) * Math.sqrt(3); // fixo: centraliza e normaliza a variância
}

/** Sorteia greve, chuva e alta do diesel e atualiza o preço do diesel. Muta um estado já clonado. */
export function processarEventosGlobais(e: GameState, rng: Rng, noticiar: (tipo: 'ruim' | 'alerta' | 'boa' | 'info', texto: string) => void) {
  e.eventos = e.eventos.filter((ev) => ev.ate >= e.semana);

  // Diesel: volta à média + ruído + eventual choque
  let preco = e.diesel + (DIESEL.precoBase - e.diesel) * DIESEL.reversaoSemanal + e.diesel * DIESEL.volatilidadeSemanal * normal(rng);
  if (rng.chance(ALTA_DIESEL.chanceSemana)) {
    const choque = rng.range(ALTA_DIESEL.choqueMin, ALTA_DIESEL.choqueMax);
    preco *= 1 + choque;
    noticiar('ruim', `Alta do diesel: a Petrobras reajustou o preço nas refinarias. O litro sobe ${Math.round(choque * 100)}%.`); // fixo: porcentagem
  }
  e.diesel = Math.round(Math.min(DIESEL.maximo, Math.max(DIESEL.minimo, preco)) * 100) / 100; // fixo: centavos

  if (!greveAtiva(e) && rng.chance(GREVE.chanceSemana)) {
    const duracao = rng.int(GREVE.duracaoMin, GREVE.duracaoMax);
    e.eventos.push({ tipo: 'greve', ate: e.semana + duracao - 1 });
    noticiar('ruim', `Greve dos caminhoneiros! Bloqueios nas rodovias por ${duracao === 1 ? 'uma semana' : `${duracao} semanas`}: a frota quase não roda.`);
  }

  const mes = Math.floor(((e.semana % CALENDARIO.semanasPorAno) * 12) / CALENDARIO.semanasPorAno); // fixo: meses no ano
  const chuvaAgora = regioesComChuva(e);
  for (const regiao of REGIOES) {
    if (chuvaAgora.has(regiao)) continue;
    const chance = CHUVA.meses[regiao].includes(mes) ? CHUVA.chanceNaEstacao : CHUVA.chanceForaEstacao;
    if (rng.chance(chance)) {
      e.eventos.push({ tipo: 'chuva', regiao, ate: e.semana + CHUVA.duracaoSemanas - 1 });
      noticiar('alerta', `Chuva forte e estradas interditadas no ${regiao}: rotas da região rodam com menos viagens nesta semana.`);
    }
  }
}
