import type { DificuldadeId, OpcaoInicialId, TipoVeiculo } from './balance';

export interface Filial {
  cidadeId: string;
  /** Semana em que a filial foi aberta. */
  abertaEm: number;
  sede: boolean;
}

export interface Empresa {
  nome: string;
  opcaoInicial: OpcaoInicialId;
  dificuldade: DificuldadeId;
}

export type Aquisicao =
  | { tipo: 'proprio' }
  | { tipo: 'financiado'; saldo: number; parcela: number; jurosSemanal: number; semanasRestantes: number }
  | { tipo: 'arrendado'; parcela: number; semanasRestantes: number };

export interface Veiculo {
  id: string;
  tipo: TipoVeiculo;
  /** Semana (do jogo) equivalente à fabricação; pode ser negativa para veículos usados. */
  fabricadoEm: number;
  km: number;
  /** 1 = novo; cai com o uso. */
  condicao: number;
  aquisicao: Aquisicao;
  /** Id do veículo acoplado (cavalo ↔ implemento), se houver. */
  acopladoA: string | null;
}

export type CategoriaLancamento =
  | 'receita-frete'
  | 'venda-veiculo'
  | 'compra-veiculo'
  | 'juros'
  | 'amortizacao'
  | 'arrendamento'
  | 'multa-contratual'
  | 'seguro'
  | 'ipva'
  | 'depreciacao';

export interface Lancamento {
  categoria: CategoriaLancamento;
  descricao: string;
  /** Positivo = entrada; negativo = saída/despesa. */
  valor: number;
  /** Mexe no caixa? (depreciação não mexe) */
  caixa: boolean;
  /** Entra no resultado (lucro/prejuízo)? (amortização e compra de ativo não entram) */
  resultado: boolean;
}

export interface ResumoSemana {
  semana: number;
  lancamentos: Lancamento[];
  caixaInicial: number;
  caixaFinal: number;
}

/** Estado completo da partida. Tudo aqui é serializável em JSON. */
export interface GameState {
  semente: number;
  /** Estado do gerador pseudoaleatório (uint32). */
  rng: number;
  /** Semana atual, começando em 0. */
  semana: number;
  empresa: Empresa;
  caixa: number;
  filiais: Filial[];
  frota: Veiculo[];
  /** Contador para ids determinísticos. */
  proximoId: number;
  /** Lançamentos da semana corrente, feitos fora do turno (compras, vendas). */
  lancamentosPendentes: Lancamento[];
  /** Resumos das semanas fechadas, do mais antigo ao mais recente. */
  historico: ResumoSemana[];
}

export interface ConfigNovaPartida {
  nomeEmpresa: string;
  opcaoInicial: OpcaoInicialId;
  semente: number;
}

export type Resultado<T = GameState> = { ok: true; estado: T } | { ok: false; erro: string };
