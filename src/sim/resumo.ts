import { cidade } from './data/cidades';
import type { CategoriaLancamento, GameState, Lancamento, ResumoSemana } from './tipos';

export type GrupoResultado = 'rotas' | 'multas' | 'ocorrencias' | 'pessoas' | 'estrutura' | 'filiais' | 'frota' | 'financeiro';

/** Grupo de cada categoria que entra no resultado. Lançamentos de rota (com rotaId) vão para "rotas", salvo multas e ocorrências. */
const GRUPO: Partial<Record<CategoriaLancamento, GrupoResultado>> = {
  'multa-jornada': 'multas',
  'multa-peso': 'multas',
  'multa-contratual': 'multas',
  quebra: 'ocorrencias',
  assalto: 'ocorrencias',
  motoristas: 'pessoas',
  treinamento: 'pessoas',
  contratacao: 'pessoas',
  rescisao: 'pessoas',
  estrutura: 'estrutura',
  filiais: 'filiais',
  'abertura-filial': 'filiais',
  seguro: 'frota',
  ipva: 'frota',
  depreciacao: 'frota',
  arrendamento: 'frota',
  revisao: 'frota',
  juros: 'financeiro',
  'administrador-judicial': 'financeiro',
  'desconto-recuperacao': 'financeiro',
};

export const ROTULO_GRUPO: Record<GrupoResultado, string> = {
  rotas: 'Rotas (fretes menos custos da viagem)',
  multas: 'Multas',
  ocorrencias: 'Quebras e assaltos',
  pessoas: 'Salários e pessoal',
  estrutura: 'Estrutura por caminhão',
  filiais: 'Sede e filiais',
  frota: 'Frota (seguro, IPVA, depreciação, arrendamento, revisões)',
  financeiro: 'Juros e recuperação judicial',
};

export interface ItemResultado {
  rotulo: string;
  valor: number;
}

export interface ExplicacaoSemana {
  semana: number;
  resultado: number;
  receita: number;
  grupos: { grupo: GrupoResultado; valor: number; itens: ItemResultado[] }[];
  /** Entradas e saídas de caixa que não entram no lucro. */
  foraDoResultado: ItemResultado[];
  caixaInicial: number;
  caixaFinal: number;
}

const RECEITA = new Set<CategoriaLancamento>(['receita-frete', 'receita-contrato']);

function grupoDe(l: Lancamento): GrupoResultado {
  const g = GRUPO[l.categoria];
  if (g === 'multas' || g === 'ocorrencias') return g;
  if (l.rotaId) return 'rotas';
  return g ?? 'rotas';
}

/** Separa o resultado da semana por origem: cada rota, multas, ocorrências, pessoal, estrutura, filiais, frota e financeiro. */
export function explicarSemana(e: Pick<GameState, 'rotas'>, r: ResumoSemana, rotuloCategoria: (c: CategoriaLancamento) => string = (c) => c): ExplicacaoSemana {
  const nomes = new Map(e.rotas.map((x) => [x.id, `${cidade(x.origemId).nome} → ${cidade(x.destinoId).nome}`]));
  const grupos = new Map<GrupoResultado, Map<string, number>>();
  const fora = new Map<string, number>();
  let resultado = 0;
  let receita = 0;
  for (const l of r.lancamentos) {
    if (!l.resultado) {
      if (l.caixa) fora.set(rotuloCategoria(l.categoria), (fora.get(rotuloCategoria(l.categoria)) ?? 0) + l.valor);
      continue;
    }
    resultado += l.valor;
    if (RECEITA.has(l.categoria)) receita += l.valor;
    const g = grupoDe(l);
    const rotulo = g === 'rotas' ? (l.rotaId ? (nomes.get(l.rotaId) ?? 'Rota encerrada') : 'Outras') : rotuloCategoria(l.categoria);
    const m = grupos.get(g) ?? new Map<string, number>();
    m.set(rotulo, (m.get(rotulo) ?? 0) + l.valor);
    grupos.set(g, m);
  }
  const ordem = Object.keys(ROTULO_GRUPO) as GrupoResultado[];
  return {
    semana: r.semana,
    resultado,
    receita,
    grupos: ordem
      .filter((g) => grupos.has(g))
      .map((g) => {
        const itens = [...grupos.get(g)!].map(([rotulo, valor]) => ({ rotulo, valor })).sort((a, b) => b.valor - a.valor);
        return { grupo: g, valor: itens.reduce((s, i) => s + i.valor, 0), itens };
      }),
    foraDoResultado: [...fora].map(([rotulo, valor]) => ({ rotulo, valor })).filter((i) => i.valor !== 0),
    caixaInicial: r.caixaInicial,
    caixaFinal: r.caixaFinal,
  };
}

/** Lucro de contribuição de cada rota numa semana (lançamentos com a rota, sem multas e ocorrências). */
export function contribuicaoPorRota(r: ResumoSemana): Map<string, number> {
  const m = new Map<string, number>();
  for (const l of r.lancamentos) if (l.rotaId && l.resultado) m.set(l.rotaId, (m.get(l.rotaId) ?? 0) + l.valor);
  return m;
}
