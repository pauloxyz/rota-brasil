import { FILIAIS } from './balance';
import { cidade } from './data/cidades';
import type { GameState, Resultado } from './tipos';

export function abrirFilial(estado: GameState, cidadeId: string): Resultado {
  if (estado.filiais.some((f) => f.cidadeId === cidadeId)) return { ok: false, erro: 'Já existe filial nesta cidade.' };
  if (estado.caixa < FILIAIS.custoAbertura) return { ok: false, erro: 'Caixa insuficiente para abrir a filial.' };
  const e: GameState = { ...estado, filiais: [...estado.filiais, { cidadeId, abertaEm: estado.semana, sede: false }], lancamentosPendentes: [...estado.lancamentosPendentes] };
  e.caixa -= FILIAIS.custoAbertura;
  e.lancamentosPendentes.push({ categoria: 'abertura-filial', descricao: `Abertura da filial de ${cidade(cidadeId).nome}`, valor: -FILIAIS.custoAbertura, caixa: true, resultado: true });
  return { ok: true, estado: e };
}

export function fecharFilial(estado: GameState, cidadeId: string): Resultado {
  const f = estado.filiais.find((x) => x.cidadeId === cidadeId);
  if (!f) return { ok: false, erro: 'Filial não encontrada.' };
  if (f.sede) return { ok: false, erro: 'A sede não pode ser fechada.' };
  const e: GameState = { ...estado, filiais: estado.filiais.filter((x) => x.cidadeId !== cidadeId), lancamentosPendentes: [...estado.lancamentosPendentes] };
  e.caixa -= FILIAIS.custoEncerramento;
  e.lancamentosPendentes.push({ categoria: 'filiais', descricao: `Encerramento da filial de ${cidade(cidadeId).nome}`, valor: -FILIAIS.custoEncerramento, caixa: true, resultado: true });
  return { ok: true, estado: e };
}

/** Custo semanal de estrutura das filiais e da sede. */
export function custoSemanalFiliais(e: Pick<GameState, 'filiais'>): number {
  return e.filiais.reduce((s, f) => s + (f.sede ? FILIAIS.custoSemanalSede : FILIAIS.custoSemanal), 0);
}
