import { adicionarEquipeInicial, adicionarFrotaInicial } from './criar';
import { Rng } from './rng';
import { DIESEL } from './balance';
import type { GameState } from './tipos';

/**
 * Versão atual do formato de save. Ao mudar GameState de forma incompatível:
 * 1) incremente SAVE_VERSION; 2) registre em MIGRACOES a função (versão anterior → nova);
 * 3) acrescente um teste com um save antigo real em save.test.ts.
 */
export const SAVE_VERSION = 9; // fixo: versão do formato, não é balanceamento

export interface SaveEnvelope {
  jogo: 'rota-brasil';
  versao: number;
  salvoEm: string;
  estado: unknown;
}

/** MIGRACOES[n] transforma um estado da versão n na versão n + 1. */
export type Migracao = (estado: Record<string, unknown>) => Record<string, unknown>;
export const MIGRACOES: Readonly<Record<number, Migracao>> = {
  /** v1 → v2 (etapa 2): entra a frota, os lançamentos e o histórico; a empresa recebe o conjunto inicial. */
  1: (e) => {
    const estado = { ...e, frota: [], proximoId: 1, veiculosAdquiridos: 0, lancamentosPendentes: [], historico: [] } as unknown as GameState;
    adicionarFrotaInicial(estado);
    return estado as unknown as Record<string, unknown>;
  },
  /** v2 → v3 (etapa 3): entram rotas, contratos e ofertas; veículos ganham número de exibição. */
  2: (e) => {
    const frota = (e.frota as Record<string, unknown>[]).map((v) => ({ ...v, numero: Number(String(v.id).replace(/\D/g, '')) }));
    const veiculosAdquiridos = frota.reduce((m, v) => Math.max(m, v.numero), 0);
    return { ...e, frota, veiculosAdquiridos, rotas: [], contratos: [], ofertas: [] };
  },
  /** v3 → v4 (etapa 4): motoristas (um por cavalo), candidatos, notícias; rotas ganham jornada padrão. */
  3: (e) => { // fixo: número de versão
    const estado = {
      ...e,
      rotas: (e.rotas as Record<string, unknown>[]).map((r) => ({ ...r, jornada: 'padrao' })),
      motoristas: [],
      candidatos: [],
      desligamentos: [],
      noticias: [],
    } as unknown as GameState;
    const rng = new Rng(estado.rng);
    adicionarEquipeInicial(estado, rng);
    estado.rng = rng.state;
    return estado as unknown as Record<string, unknown>;
  },
  /** v4 → v5 (etapa 5): preço do diesel, eventos e excesso de peso por rota. */
  4: (e) => ({ // fixo: número de versão
    ...e,
    diesel: DIESEL.precoBase,
    eventos: [],
    rotas: (e.rotas as Record<string, unknown>[]).map((r) => ({ ...r, sobrepeso: false })),
  }),
  /** v5 → v6 (etapa 6): empréstimos, nível, crise, recuperação judicial e falência. */
  5: (e) => ({ ...e, emprestimos: [], nivel: 'regional', crise: null, recuperacao: null, encerrada: null }), // fixo: número de versão
  /** v6 → v7 (etapa 7): ataques de rivais, defesa por rota e disputa de ofertas. */
  6: (e) => ({ // fixo: número de versão
    ...e,
    ataques: [],
    rotas: (e.rotas as Record<string, unknown>[]).map((r) => ({ ...r, defesaPreco: false, protegidaAte: 0 })),
    ofertas: (e.ofertas as Record<string, unknown>[]).map((o) => ({ ...o, disputadaPor: null, renovacao: false })),
  }),
  /** v7 → v8 (etapa 8): alertas ignorados da consultora. */
  7: (e) => ({ ...e, ignorados: {} }), // fixo: número de versão
  /** v8 → v9: começo personalizado; partidas antigas tiveram o começo padrão. */
  8: (e) => ({ ...e, empresa: { ...(e.empresa as Record<string, unknown>), inicio: null } }), // fixo: número de versão
};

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
    Array.isArray(e.filiais) &&
    Array.isArray(e.frota) &&
    typeof e.proximoId === 'number' &&
    typeof e.veiculosAdquiridos === 'number' &&
    Array.isArray(e.lancamentosPendentes) &&
    Array.isArray(e.historico) &&
    Array.isArray(e.rotas) &&
    Array.isArray(e.contratos) &&
    Array.isArray(e.ofertas) &&
    Array.isArray(e.motoristas) &&
    Array.isArray(e.candidatos) &&
    Array.isArray(e.desligamentos) &&
    Array.isArray(e.noticias) &&
    typeof e.diesel === 'number' &&
    Array.isArray(e.eventos) &&
    Array.isArray(e.emprestimos) &&
    Array.isArray(e.ataques) &&
    typeof e.ignorados === 'object' && e.ignorados !== null &&
    typeof e.nivel === 'string';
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
