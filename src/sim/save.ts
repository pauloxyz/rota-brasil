import type { GameState } from './tipos';

/**
 * Versão atual do formato de save. Ao mudar GameState de forma incompatível:
 * 1) incremente SAVE_VERSION; 2) registre em MIGRACOES a função (versão anterior → nova);
 * 3) acrescente um teste com um save antigo real em save.test.ts.
 */
export const SAVE_VERSION = 1;

export interface SaveEnvelope {
  jogo: 'rota-brasil';
  versao: number;
  salvoEm: string;
  estado: unknown;
}

/** MIGRACOES[n] transforma um estado da versão n na versão n + 1. */
export type Migracao = (estado: Record<string, unknown>) => Record<string, unknown>;
export const MIGRACOES: Readonly<Record<number, Migracao>> = {};

export class ErroSave extends Error {}

export function serializar(estado: GameState, agora: Date = new Date()): string {
  const env: SaveEnvelope = { jogo: 'rota-brasil', versao: SAVE_VERSION, salvoEm: agora.toISOString(), estado };
  return JSON.stringify(env);
}

export function migrar(
  versao: number,
  estado: Record<string, unknown>,
  migracoes: Readonly<Record<number, Migracao>> = MIGRACOES,
  alvo: number = SAVE_VERSION,
): Record<string, unknown> {
  if (!Number.isInteger(versao) || versao < 1) throw new ErroSave(`Versão de save inválida: ${versao}`);
  if (versao > alvo) throw new ErroSave(`Este save é de uma versão mais nova do jogo (v${versao}).`);
  let atual = estado;
  for (let v = versao; v < alvo; v++) {
    const m = migracoes[v];
    if (!m) throw new ErroSave(`Não há migração da versão ${v} para ${v + 1}.`);
    atual = m(atual);
  }
  return atual;
}

function validarEstado(e: Record<string, unknown>): GameState {
  const ok =
    typeof e.semente === 'number' &&
    typeof e.rng === 'number' &&
    typeof e.semana === 'number' &&
    typeof e.caixa === 'number' &&
    typeof e.empresa === 'object' && e.empresa !== null &&
    Array.isArray(e.filiais);
  if (!ok) throw new ErroSave('Save corrompido: campos obrigatórios ausentes.');
  return e as unknown as GameState;
}

export function desserializar(texto: string): GameState {
  let env: Partial<SaveEnvelope>;
  try {
    env = JSON.parse(texto) as Partial<SaveEnvelope>;
  } catch {
    throw new ErroSave('Save ilegível: não é JSON válido.');
  }
  if (env.jogo !== 'rota-brasil') throw new ErroSave('Este arquivo não é um save do Rota Brasil.');
  if (typeof env.estado !== 'object' || env.estado === null) throw new ErroSave('Save sem estado.');
  return validarEstado(migrar(env.versao as number, env.estado as Record<string, unknown>));
}
