import type { DificuldadeId, Jornada, NivelId, OpcaoInicialId, TipoCarga, TipoVeiculo } from './balance';
import type { Regiao } from './data/cidades';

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
  /** Valores escolhidos no começo personalizado; null no começo padrão da filial. */
  inicio: InicioPersonalizado | null;
}

export interface InicioPersonalizado {
  caixa: number;
  /** Conjuntos (cavalo + carreta) quitados, cada um com um motorista. */
  conjuntos: number;
  /** true: frota 0 km; false: usada, como no começo padrão. */
  frotaNova: boolean;
}

export type Aquisicao =
  | { tipo: 'proprio' }
  | { tipo: 'financiado'; saldo: number; parcela: number; jurosSemanal: number; semanasRestantes: number }
  | { tipo: 'arrendado'; parcela: number; semanasRestantes: number };

export interface Veiculo {
  id: string;
  /** Número de exibição (“Carreta 03”), sequencial só entre veículos. */
  numero: number;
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
  | 'receita-contrato'
  | 'diesel'
  | 'pedagio'
  | 'manutencao'
  | 'pneus'
  | 'motoristas'
  | 'horas-extras'
  | 'terceirizados'
  | 'treinamento'
  | 'contratacao'
  | 'rescisao'
  | 'multa-jornada'
  | 'estrutura'
  | 'filiais'
  | 'abertura-filial'
  | 'revisao'
  | 'quebra'
  | 'assalto'
  | 'multa-peso'
  | 'venda-veiculo'
  | 'compra-veiculo'
  | 'juros'
  | 'amortizacao'
  | 'arrendamento'
  | 'multa-contratual'
  | 'seguro'
  | 'ipva'
  | 'depreciacao'
  | 'emprestimo'
  | 'administrador-judicial'
  | 'desconto-recuperacao';

export interface Lancamento {
  categoria: CategoriaLancamento;
  descricao: string;
  /** Positivo = entrada; negativo = saída/despesa. */
  valor: number;
  /** Mexe no caixa? (depreciação não mexe) */
  caixa: boolean;
  /** Entra no resultado (lucro/prejuízo)? (amortização e compra de ativo não entram) */
  resultado: boolean;
  /** Rota de origem do lançamento, quando houver. */
  rotaId?: string;
}

export interface ResumoRota {
  semana: number;
  capacidadeT: number;
  demandaSpotT: number;
  spotT: number;
  contratoT: number;
  contratoFaltaT: number;
  receita: number;
  custosVariaveis: number;
  /** Receita − custos variáveis − multas (antes dos custos fixos dos conjuntos). */
  contribuicao: number;
}

export interface Rota {
  id: string;
  origemId: string;
  destinoId: string;
  carga: TipoCarga;
  criadaEm: number;
  /** Semanas de operação acumuladas (decaem quando a rota fica parada). Define a maturidade. */
  semanasOperacao: number;
  /** Ids dos cavalos mecânicos atribuídos. */
  conjuntos: string[];
  /** Regime de jornada dos motoristas nesta rota. */
  jornada: Jornada;
  /** Carrega acima do limite legal de peso. */
  sobrepeso: boolean;
  /** Política diante de ataque de rival: responder baixando o preço. */
  defesaPreco: boolean;
  /** Rivais não atacam a rota antes desta semana (trégua depois de um ataque). */
  protegidaAte: number;
  ultima: ResumoRota | null;
}

export interface OfertaContrato {
  id: string;
  cliente: string;
  origemId: string;
  destinoId: string;
  carga: TipoCarga;
  toneladasSemana: number;
  precoTonelada: number;
  duracaoSemanas: number;
  multaPorTonelada: number;
  /** Última semana em que a oferta pode ser aceita. */
  expiraEm: number;
  /** Rival que disputa a oferta (pode fechar antes de você), ou null. */
  disputadaPor: string | null;
  /** Renovação de um contrato que terminou. */
  renovacao: boolean;
}

export interface Contrato extends Omit<OfertaContrato, 'expiraEm' | 'disputadaPor' | 'renovacao'> {
  rotaId: string;
  inicioEm: number;
  semanasRestantes: number;
}

export interface ResumoSemana {
  semana: number;
  lancamentos: Lancamento[];
  caixaInicial: number;
  caixaFinal: number;
}

export interface Motorista {
  id: string;
  nome: string;
  contratadoEm: number;
  /** Salário-base mensal (sem encargos). */
  salarioMensal: number;
  /** Experiência ao ser contratado (0–1); a atual cresce com as semanas de casa. */
  experienciaInicial: number;
  nivelTreino: number;
  /** 0–1. */
  satisfacao: number;
  /** Cavalo mecânico que dirige, se houver. */
  cavaloId: string | null;
}

export interface Candidato {
  id: string;
  nome: string;
  experiencia: number;
  salarioPedido: number;
  expiraEm: number;
}

export type EventoAtivo =
  | { tipo: 'greve'; ate: number }
  | { tipo: 'chuva'; regiao: Regiao; ate: number };

export interface Noticia {
  semana: number;
  tipo: 'info' | 'alerta' | 'ruim' | 'boa';
  texto: string;
}

/** Estado completo da partida. Tudo aqui é serializável em JSON. */
export interface Emprestimo {
  id: string;
  tipo: 'capital-giro' | 'recuperacao';
  tomadoEm: number;
  principal: number;
  saldo: number;
  parcela: number;
  jurosSemanal: number;
  semanasRestantes: number;
  /** Sem parcelas até esta semana (exclusive). */
  carenciaAte: number;
}

export interface Recuperacao {
  pedidaEm: number;
  /** Plano vigora até esta semana (exclusive). */
  ate: number;
}

export interface Ataque {
  rivalId: string;
  rotaId: string;
  inicio: number;
  /** Última semana do ataque, inclusive. */
  ate: number;
}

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
  /** Quantos veículos a empresa já teve (numeração de exibição). */
  veiculosAdquiridos: number;
  /** Lançamentos da semana corrente, feitos fora do turno (compras, vendas). */
  lancamentosPendentes: Lancamento[];
  /** Resumos das semanas fechadas, do mais antigo ao mais recente. */
  historico: ResumoSemana[];
  rotas: Rota[];
  contratos: Contrato[];
  ofertas: OfertaContrato[];
  motoristas: Motorista[];
  candidatos: Candidato[];
  /** Semanas em que houve pedido de demissão (últimas 52), para medir a rotatividade. */
  desligamentos: number[];
  /** Notícias recentes, da mais antiga para a mais nova. */
  noticias: Noticia[];
  /** Preço atual do litro de diesel. */
  diesel: number;
  /** Eventos em curso (greve, chuva); cada um vale até a semana `ate`, inclusive. */
  eventos: EventoAtivo[];
  emprestimos: Emprestimo[];
  /** Alertas da consultora ignorados: chave → semana até a qual ficam escondidos. */
  ignorados: Record<string, number>;
  /** Ataques de rivais em curso. */
  ataques: Ataque[];
  nivel: NivelId;
  /** Caixa além do limite do cheque especial desde esta semana; null se em dia. */
  crise: { desde: number } | null;
  /** Último pedido de recuperação judicial (fica guardado após o plano). */
  recuperacao: Recuperacao | null;
  /** Fim de jogo por falência. */
  encerrada: { semana: number; motivo: string } | null;
}

export interface ConfigNovaPartida {
  nomeEmpresa: string;
  opcaoInicial: OpcaoInicialId;
  semente: number;
  inicio?: InicioPersonalizado | null;
}

export type Resultado<T = GameState> = { ok: true; estado: T } | { ok: false; erro: string };
