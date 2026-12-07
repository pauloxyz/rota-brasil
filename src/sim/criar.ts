import { DESGASTE, DIESEL, DIFICULDADES, EQUIPE_INICIAL, FROTA_INICIAL, OPCOES_INICIAIS, PERSONALIZACAO, PESSOAS } from './balance';
import { gerarCandidatos, nomeAleatorio, noticiar } from './pessoas';
import { gerarOfertaInicial, gerarOfertas } from './contratos';
import { criarVeiculo } from './frota';
import { Rng } from './rng';
import type { ConfigNovaPartida, GameState, InicioPersonalizado } from './tipos';

export const NOME_EMPRESA_MAX = 40; // fixo: limite de interface, não afeta o jogo

export function validarNomeEmpresa(nome: string): string | null {
  const limpo = nome.trim();
  if (limpo.length < 2) return 'O nome precisa ter pelo menos 2 letras.';
  if (limpo.length > NOME_EMPRESA_MAX) return `O nome pode ter no máximo ${NOME_EMPRESA_MAX} caracteres.`;
  return null;
}

/** Erros de cada campo do começo personalizado (vazio se tudo certo). */
export function validarInicio(i: InicioPersonalizado): { caixa?: string; conjuntos?: string } {
  const erros: { caixa?: string; conjuntos?: string } = {};
  const P = PERSONALIZACAO;
  if (!Number.isFinite(i.caixa) || i.caixa < P.caixaMin || i.caixa > P.caixaMax) {
    erros.caixa = `O caixa inicial precisa ficar entre ${reais(P.caixaMin)} e ${reais(P.caixaMax)}.`;
  }
  if (!Number.isInteger(i.conjuntos) || i.conjuntos < P.conjuntosMin || i.conjuntos > P.conjuntosMax) {
    erros.conjuntos = `Escolha de ${P.conjuntosMin} a ${P.conjuntosMax} conjuntos.`;
  }
  return erros;
}

function reais(v: number): string {
  return `R$ ${v.toLocaleString('pt-BR')}`;
}

export function criarPartida(config: ConfigNovaPartida): GameState {
  const erro = validarNomeEmpresa(config.nomeEmpresa);
  if (erro) throw new Error(erro);
  const opcao = OPCOES_INICIAIS.find((o) => o.id === config.opcaoInicial);
  if (!opcao) throw new Error(`Filial inicial desconhecida: ${config.opcaoInicial}`);
  const dif = DIFICULDADES[opcao.dificuldade];
  const inicio = config.inicio ?? null;
  if (inicio) {
    const erros = validarInicio(inicio);
    const primeiro = erros.caixa ?? erros.conjuntos;
    if (primeiro) throw new Error(primeiro);
  }
  const semente = config.semente >>> 0;
  const estado: GameState = {
    semente,
    rng: semente,
    semana: 0,
    empresa: { nome: config.nomeEmpresa.trim(), opcaoInicial: opcao.id, dificuldade: opcao.dificuldade, inicio: inicio ? { ...inicio } : null },
    caixa: inicio ? inicio.caixa : dif.caixaInicial,
    filiais: [{ cidadeId: opcao.cidadeId, abertaEm: 0, sede: true }],
    frota: [],
    proximoId: 1,
    veiculosAdquiridos: 0,
    lancamentosPendentes: [],
    historico: [],
    rotas: [],
    contratos: [],
    ofertas: [],
    motoristas: [],
    candidatos: [],
    desligamentos: [],
    noticias: [],
    diesel: DIESEL.precoBase,
    eventos: [],
    emprestimos: [],
    ataques: [],
    ignorados: {},
    nivel: 'regional',
    crise: null,
    recuperacao: null,
    encerrada: null,
  };
  adicionarFrotaInicial(estado, inicio?.conjuntos ?? 1, inicio?.frotaNova ?? false);
  const rng = new Rng(estado.rng);
  adicionarEquipeInicial(estado, rng);
  gerarOfertas(estado, rng);
  gerarCandidatos(estado, rng);
  estado.rng = rng.state;
  const n = estado.motoristas.length;
  noticiar(
    estado,
    'info',
    n > 1
      ? `${estado.empresa.nome} abre as portas com ${n} caminhões e ${n} motoristas.`
      : `${estado.empresa.nome} abre as portas com um caminhão e ${estado.motoristas[0]?.nome ?? 'um motorista'} ao volante.`,
  );
  const inicial = gerarOfertaInicial(estado);
  if (inicial) {
    estado.ofertas.unshift(inicial);
    estado.proximoId += 1;
    noticiar(estado, 'boa', `${inicial.cliente} quer um parceiro de confiança na região e oferece um contrato de partida de ${inicial.duracaoSemanas} semanas, do tamanho de um caminhão. Veja em Rotas.`);
  }
  return estado;
}

/** Um motorista experiente para cada cavalo existente. Usado também pela migração v3 → v4. */
export function adicionarEquipeInicial(estado: GameState, rng: Rng) {
  for (const v of estado.frota) {
    if (v.tipo !== 'cavalo') continue;
    estado.motoristas.push({
      id: `m${estado.proximoId}`,
      nome: nomeAleatorio(rng),
      contratadoEm: estado.semana,
      salarioMensal: PESSOAS.salarioBaseMensal,
      experienciaInicial: EQUIPE_INICIAL.experiencia,
      nivelTreino: 0,
      satisfacao: PESSOAS.satisfacaoBase,
      cavaloId: v.id,
    });
    estado.proximoId += 1;
  }
}

/** Entrega os conjuntos quitados com que a empresa começa (um usado no padrão). Usado também pela migração v1 → v2. */
export function adicionarFrotaInicial(estado: GameState, conjuntos = 1, nova = false) {
  for (let i = 0; i < conjuntos; i++) {
    for (const f of FROTA_INICIAL) {
      if (nova) {
        criarVeiculo(estado, f.tipo, estado.semana, 0, { tipo: 'proprio' });
      } else {
        const v = criarVeiculo(estado, f.tipo, estado.semana - f.idadeSemanas, f.km, { tipo: 'proprio' });
        v.condicao = 1 - f.km / (f.km + DESGASTE.referenciaKm);
      }
    }
  }
}
