import { DESGASTE, DIFICULDADES, FROTA_INICIAL, OPCOES_INICIAIS } from './balance';
import { gerarOfertas } from './contratos';
import { criarVeiculo } from './frota';
import { Rng } from './rng';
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
  const estado: GameState = {
    semente,
    rng: semente,
    semana: 0,
    empresa: { nome: config.nomeEmpresa.trim(), opcaoInicial: opcao.id, dificuldade: opcao.dificuldade },
    caixa: dif.caixaInicial,
    filiais: [{ cidadeId: opcao.cidadeId, abertaEm: 0, sede: true }],
    frota: [],
    proximoId: 1,
    veiculosAdquiridos: 0,
    lancamentosPendentes: [],
    historico: [],
    rotas: [],
    contratos: [],
    ofertas: [],
  };
  adicionarFrotaInicial(estado);
  const rng = new Rng(estado.rng);
  gerarOfertas(estado, rng);
  estado.rng = rng.state;
  return estado;
}

/** Entrega o conjunto usado e quitado com que toda empresa começa. Usado também pela migração v1 → v2. */
export function adicionarFrotaInicial(estado: GameState) {
  for (const f of FROTA_INICIAL) {
    const v = criarVeiculo(estado, f.tipo, estado.semana - f.idadeSemanas, f.km, { tipo: 'proprio' });
    v.condicao = 1 - f.km / (f.km + DESGASTE.referenciaKm);
  }
}
