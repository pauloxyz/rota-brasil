/**
 * ROTA BRASIL — números de balanceamento.
 * Regra: todo número que afeta a economia ou a dificuldade do jogo mora aqui.
 * Valores monetários em R$, distâncias em km, tempo em semanas.
 */

export const CALENDARIO = {
  semanasPorAno: 52,
  /** Semana do ano em que a campanha começa (0 = primeira semana de janeiro). */
  semanaInicial: 0,
} as const;

export const GEOGRAFIA = {
  /** Fator de tortuosidade: distância rodoviária ≈ distância em linha reta × fator. */
  fatorRodoviario: 1.22,
  /** Pedágio médio por km (eixo-base de um conjunto de 5 eixos) por região. */
  pedagioPorKm: {
    Sudeste: 0.42,
    Sul: 0.36,
    'Centro-Oeste': 0.18,
    Nordeste: 0.12,
    Norte: 0.06,
  },
} as const;

export type DificuldadeId = 'facil' | 'normal' | 'dificil' | 'muito-dificil';

export const DIFICULDADES: Record<
  DificuldadeId,
  { rotulo: string; caixaInicial: number; multiplicadorDemanda: number; agressividadeRival: number; spreadJurosAnual: number }
> = {
  facil: { rotulo: 'Fácil', caixaInicial: 380_000, multiplicadorDemanda: 1.15, agressividadeRival: 0.8, spreadJurosAnual: 0.08 },
  normal: { rotulo: 'Normal', caixaInicial: 300_000, multiplicadorDemanda: 1.0, agressividadeRival: 1.0, spreadJurosAnual: 0.1 },
  dificil: { rotulo: 'Difícil', caixaInicial: 260_000, multiplicadorDemanda: 0.95, agressividadeRival: 1.15, spreadJurosAnual: 0.12 },
  'muito-dificil': { rotulo: 'Muito difícil', caixaInicial: 220_000, multiplicadorDemanda: 0.85, agressividadeRival: 1.3, spreadJurosAnual: 0.14 },
};

/** Filiais iniciais disponíveis na criação da empresa. */
export const OPCOES_INICIAIS = [
  {
    id: 'sao-paulo',
    cidadeId: 'sao-paulo',
    dificuldade: 'facil' as DificuldadeId,
    resumo: 'Maior mercado de fretes do país.',
    explicacao:
      'Carga de todo tipo saindo todo dia, rotas curtas e muitos clientes. O pedágio é o mais caro do Brasil e há rivais por toda parte, mas o caixa extra e a demanda alta perdoam erros.',
  },
  {
    id: 'curitiba',
    cidadeId: 'curitiba',
    dificuldade: 'normal' as DificuldadeId,
    resumo: 'Porta do Sul, perto do porto de Paranaguá.',
    explicacao:
      'Demanda equilibrada entre indústria, porto e frigoríficos de Santa Catarina. Pedágio caro nas BRs paranaenses. Um começo sem atalhos nem armadilhas.',
  },
  {
    id: 'rio-verde',
    cidadeId: 'rio-verde',
    dificuldade: 'dificil' as DificuldadeId,
    resumo: 'Coração da soja no Centro-Oeste.',
    explicacao:
      'Na safra (fevereiro a maio) os fretes longos até os portos pagam muito bem; na entressafra a demanda despenca. Exige caixa guardado e contratos para atravessar o vazio.',
  },
  {
    id: 'recife',
    cidadeId: 'recife',
    dificuldade: 'muito-dificil' as DificuldadeId,
    resumo: 'Longe do eixo Sul–Sudeste.',
    explicacao:
      'Poucos rivais, mas as rotas para os grandes centros passam de 2.000 km, o caminhão fica dias longe da base e cada quebra custa caro. Margens finas e pouco perdão.',
  },
] as const;

export type OpcaoInicialId = (typeof OPCOES_INICIAIS)[number]['id'];

/* ───────────────────────────── FROTA ───────────────────────────── */

export type TipoCarga = 'seca' | 'granel' | 'refrigerada';
export type TipoVeiculo = 'cavalo' | 'carreta' | 'bitrem' | 'rodotrem' | 'bau-refrigerado';
export type TipoImplemento = Exclude<TipoVeiculo, 'cavalo'>;

export interface EspecVeiculo {
  nome: string;
  descricao: string;
  precoNovo: number;
  /** Perda de valor por ano de idade (composta). */
  depreciacaoAnual: number;
  /** Perda de valor por km rodado (linear), com piso em MERCADO_USADO.pisoKm. */
  depreciacaoPorKm: number;
  /** Manutenção preventiva e corretiva média, R$/km. */
  manutencaoPorKm: number;
  /** Desgaste de pneus, R$/km. */
  pneusPorKm: number;
  /** Seguro: fração do valor de mercado por ano. */
  seguroAnual: number;
  /** IPVA: fração do valor de mercado por ano, cobrado de uma vez na semana IPVA.semanaDoAno. */
  ipvaAnual: number;
  /** Só implementos: capacidade em toneladas. */
  capacidadeT: number;
  /** Só implementos: consumo do conjunto carregado (km por litro de diesel). */
  kmPorLitro: number;
  /** Só implementos: cargas que o implemento aceita. */
  cargas: readonly TipoCarga[];
}

export const VEICULOS: Record<TipoVeiculo, EspecVeiculo> = {
  cavalo: {
    nome: 'Cavalo mecânico',
    descricao: 'Trator 6x2 que puxa qualquer implemento. Sem ele, o implemento fica parado.',
    precoNovo: 720_000,
    depreciacaoAnual: 0.12,
    depreciacaoPorKm: 0.0000006,
    manutencaoPorKm: 0.42,
    pneusPorKm: 0.12,
    seguroAnual: 0.035,
    ipvaAnual: 0.015,
    capacidadeT: 0,
    kmPorLitro: 0,
    cargas: [],
  },
  carreta: {
    nome: 'Carreta',
    descricao: 'Graneleira/sider de 3 eixos. Versátil: carga seca e granel.',
    precoNovo: 160_000,
    depreciacaoAnual: 0.08,
    depreciacaoPorKm: 0.0000003,
    manutencaoPorKm: 0.07,
    pneusPorKm: 0.1,
    seguroAnual: 0.02,
    ipvaAnual: 0.01,
    capacidadeT: 32,
    kmPorLitro: 2.45,
    cargas: ['seca', 'granel'],
  },
  bitrem: {
    nome: 'Bitrem',
    descricao: 'Duas caçambas articuladas, 7 eixos. Mais carga por viagem, consumo maior.',
    precoNovo: 290_000,
    depreciacaoAnual: 0.08,
    depreciacaoPorKm: 0.0000003,
    manutencaoPorKm: 0.11,
    pneusPorKm: 0.16,
    seguroAnual: 0.02,
    ipvaAnual: 0.01,
    capacidadeT: 38,
    kmPorLitro: 2.15,
    cargas: ['granel', 'seca'],
  },
  rodotrem: {
    nome: 'Rodotrem',
    descricao: 'Composição de 9 eixos para granel. Imbatível por tonelada, mas só leva granel.',
    precoNovo: 400_000,
    depreciacaoAnual: 0.09,
    depreciacaoPorKm: 0.0000003,
    manutencaoPorKm: 0.15,
    pneusPorKm: 0.22,
    seguroAnual: 0.02,
    ipvaAnual: 0.01,
    capacidadeT: 50,
    kmPorLitro: 1.85,
    cargas: ['granel'],
  },
  'bau-refrigerado': {
    nome: 'Baú refrigerado',
    descricao: 'Baú com equipamento de frio. Única opção para carne, laticínios e frutas; aceita carga seca.',
    precoNovo: 380_000,
    depreciacaoAnual: 0.1,
    depreciacaoPorKm: 0.0000004,
    manutencaoPorKm: 0.19,
    pneusPorKm: 0.1,
    seguroAnual: 0.025,
    ipvaAnual: 0.01,
    capacidadeT: 27,
    kmPorLitro: 2.2,
    cargas: ['refrigerada', 'seca'],
  },
};

export const MERCADO_USADO = {
  /** Valor mínimo por km rodado, como fração do valor por idade. */
  pisoKm: 0.45,
  /** Deságio ao vender para revendedor (fração do valor de mercado). */
  desagioVenda: 0.1,
} as const;

export const FINANCIAMENTO = {
  /** Taxa básica anual (ex.: linha tipo FINAME). Soma-se o spread da dificuldade. */
  taxaBaseAnual: 0.11,
  entradaMinima: 0.2,
  entradaOpcoes: [0.2, 0.3, 0.5] as readonly number[],
  prazoOpcoesSemanas: [104, 156, 208] as readonly number[],
} as const;

export const ARRENDAMENTO = {
  /** Parcela semanal como fração do preço novo (≈ 24,4% ao ano). */
  parcelaSemanalSobrePreco: 0.0047,
  prazoSemanas: 156,
  /** Rescisão antecipada: multa em número de parcelas (limitada às restantes). */
  multaParcelas: 12,
  /** Arrendador cobre o seguro do bem. */
  seguroIncluso: true,
} as const;

export const IPVA = {
  /** Semana do ano (0 = 1ª de janeiro) em que o IPVA anual é cobrado. */
  semanaDoAno: 5,
} as const;

/** Frota com que toda empresa começa: um conjunto usado, quitado. */
export const FROTA_INICIAL: readonly { tipo: TipoVeiculo; idadeSemanas: number; km: number }[] = [
  { tipo: 'cavalo', idadeSemanas: 156, km: 360_000 },
  { tipo: 'carreta', idadeSemanas: 208, km: 380_000 },
];

export const HISTORICO = {
  /** Quantas semanas de resumo ficam guardadas no save. */
  semanasGuardadas: 156,
} as const;

export const DESGASTE = {
  /** Km em que a condição de um veículo cai para 50% sem reformas. condição = 1 − km / (km + ref). */
  referenciaKm: 600_000,
} as const;
