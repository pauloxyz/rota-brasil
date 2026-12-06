import { DIFICULDADES, OPCOES_INICIAIS } from './balance';
import type { ConfigNovaPartida, GameState } from './tipos';

export const NOME_EMPRESA_MAX = 40; // fixo: limite de interface, não afeta o jogo

export function validarNomeEmpresa(nome: string): string | null {
  const limpo = nome.trim();
  if (limpo.length < 2) return 'O nome precisa ter pelo menos 2 letras.';
  if (limpo.length > NOME_EMPRESA_MAX) return `O nome pode ter no máximo ${NOME_EMPRESA_MAX} caracteres.`;
  return null;
}

export function criarPartida(config: ConfigNovaPartida): GameState {
  const erro = validarNomeEmpresa(config.nomeEmpresa);
  if (erro) throw new Error(erro);
  const opcao = OPCOES_INICIAIS.find((o) => o.id === config.opcaoInicial);
  if (!opcao) throw new Error(`Filial inicial desconhecida: ${config.opcaoInicial}`);
  const dif = DIFICULDADES[opcao.dificuldade];
  const semente = config.semente >>> 0;
  return {
    semente,
    rng: semente,
    semana: 0,
    empresa: { nome: config.nomeEmpresa.trim(), opcaoInicial: opcao.id, dificuldade: opcao.dificuldade },
    caixa: dif.caixaInicial,
    filiais: [{ cidadeId: opcao.cidadeId, abertaEm: 0, sede: true }],
  };
}
