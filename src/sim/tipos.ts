import type { DificuldadeId, OpcaoInicialId } from './balance';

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
}

export interface ConfigNovaPartida {
  nomeEmpresa: string;
  opcaoInicial: OpcaoInicialId;
  semente: number;
}
