/**
 * ROTA BRASIL — números de balanceamento.
 * Regra: todo número que afeta a economia ou a dificuldade do jogo mora aqui.
 * Valores monetários em R$, distâncias em km, tempo em semanas.
 */

export const CALENDARIO = {
  semanasPorAno: 52,
  mesesPorAno: 12,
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
  /** Só implementos: multiplicador do pedágio pelo número de eixos (carreta de 5 eixos = 1). */
  fatorPedagio: number;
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
    fatorPedagio: 0,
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
    fatorPedagio: 1,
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
    fatorPedagio: 1.4,
  },
  rodotrem: {
    nome: 'Rodotrem',
    descricao: 'Composição de 9 eixos para granel. Imbatível por tonelada, mas só leva granel.',
    precoNovo: 380_000,
    depreciacaoAnual: 0.09,
    depreciacaoPorKm: 0.0000003,
    manutencaoPorKm: 0.15,
    pneusPorKm: 0.22,
    seguroAnual: 0.02,
    ipvaAnual: 0.01,
    capacidadeT: 50,
    kmPorLitro: 1.95,
    cargas: ['granel'],
    fatorPedagio: 1.5,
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
    fatorPedagio: 1,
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
  entradaMinima: 0.1,
  entradaOpcoes: [0.1, 0.2, 0.3, 0.5] as readonly number[],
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
  /** Semanas de antecedência do aviso de fim de contrato. */
  avisoFimSemanas: 8,
  /** Análise de crédito do arrendador: soma das parcelas ≤ base + fração da receita média semanal. */
  limiteBaseSemanal: 6000,
  limiteSobreReceita: 0.12,
} as const;

export const IPVA = {
  /** Semanas do ano (0 = 1ª de janeiro) das parcelas do IPVA anual: três parcelas mensais, como na maioria dos estados. */
  semanasDoAno: [5, 9, 13] as readonly number[],
} as const;

/** Calendário de despesas (aba Finanças) e aviso da consultora. */
export const AGENDA = {
  horizonteSemanas: 12,
  /** A consultora avisa do IPVA com esta antecedência. */
  avisoIpvaSemanas: 4,
} as const;

/** Frota com que toda empresa começa: um conjunto usado, quitado. */
export const FROTA_INICIAL: readonly { tipo: TipoVeiculo; idadeSemanas: number; km: number }[] = [
  { tipo: 'cavalo', idadeSemanas: 156, km: 360_000 },
  { tipo: 'carreta', idadeSemanas: 208, km: 380_000 },
];

/** Limites do começo personalizado (tela de criação). */
export const PERSONALIZACAO = {
  caixaMin: 50_000,
  caixaMax: 5_000_000,
  conjuntosMin: 1,
  conjuntosMax: 10,
} as const;

export const HISTORICO = {
  /** Quantas semanas de resumo ficam guardadas no save. */
  semanasGuardadas: 156,
  /** Semanas mais recentes que guardam o detalhe por rota; as mais antigas ficam só com totais por categoria. */
  semanasDetalhadas: 12,
} as const;

export const DESGASTE = {
  /** Condição inicial de um usado: 1 − km / (km + ref). */
  referenciaKm: 600_000,
  /** Perda de condição por km rodado. */
  perdaPorKm: 0.0000011,
  /** Condição mínima (o veículo ainda anda, mas quebra muito). */
  condicaoMinima: 0.15,
  /** Revisão geral: custo como fração do preço novo. */
  custoRevisaoSobrePreco: 0.022,
  /** A revisão não deixa o veículo como novo: o teto cai esta fração por ano de idade. */
  perdaTetoPorAno: 0.03,
} as const;

/* ─────────────────────── OPERAÇÃO E MERCADO ─────────────────────── */

export const DIESEL = {
  /** Preço base do litro de diesel S10 (R$). */
  precoBase: 6.2,
  /** Fração da distância até o preço-base recuperada por semana. */
  reversaoSemanal: 0.06,
  /** Desvio-padrão aproximado da variação semanal (fração do preço). */
  volatilidadeSemanal: 0.012,
  minimo: 4.8,
  maximo: 9.5,
} as const;

export const OPERACAO = {
  /** Horas de operação por conjunto por semana (direção + terminais), com um motorista. */
  horasOperacaoSemana: 60,
  velocidadeMediaKmH: 62,
  /** Horas em terminal (carga + descarga) por perna carregada. */
  horasTerminalPorPerna: 6,
  /** Fração da capacidade ocupada na volta, quando o implemento aceita carga seca e a rota está madura. */
  ocupacaoRetorno: 0.4,
  /** Preço do frete de retorno como fração do frete normal no sentido inverso. */
  fatorPrecoRetorno: 0.75,
  /** Rodando vazio o conjunto faz mais km por litro: kmPorLitro × (1 + fator × fração vazia). */
  ganhoConsumoVazio: 0.3,
  /** Rota exige origem ou destino a até esta distância de uma filial. */
  raioFilialKm: 450,
  /** Distância mínima de uma rota. */
  distanciaMinimaKm: 120,
} as const;

/** Frete por tonelada = fixo + porTkm × km (antes de sazonalidade e ruído). */
export const FRETE: Record<TipoCarga, { nome: string; fixoPorT: number; porTkm: number }> = {
  seca: { nome: 'Carga seca', fixoPorT: 32, porTkm: 0.25 },
  granel: { nome: 'Granel (grãos)', fixoPorT: 18, porTkm: 0.235 },
  refrigerada: { nome: 'Refrigerada', fixoPorT: 52, porTkm: 0.37 },
};

export const MERCADO = {
  /** Demanda base (t/semana) = escala × peso(origem) × peso(destino) × afinidade / (1 + km / decaimentoKm). */
  escalaDemanda: 30,
  decaimentoKm: 1500,
  /** Fatia do mercado que o jogador captura: de inicial (rota nova) a máxima (rota madura). */
  fatiaInicial: 0.14,
  fatiaMaxima: 0.32,
  /** Semanas para a maturidade chegar a ~63% (constante de tempo). */
  constanteMaturidadeSemanas: 12,
  /** Sem conjunto rodando, a rota perde esta fração das semanas acumuladas por semana. */
  perdaMaturidadeParada: 0.1,
  /** Ruído semanal da demanda spot: ± esta fração. */
  ruidoDemanda: 0.2,
  /** Ruído semanal do preço spot: ± esta fração. */
  ruidoPreco: 0.06,
  /** Quanto da variação sazonal de demanda passa para o preço. */
  elasticidadePreco: 0.38,
  /** Afinidade (0–1) do destino com cada carga, conforme o perfil da cidade. */
  afinidadeDestino: {
    granel: { porto: 1, industrial: 0.5, graos: 0.15, varejo: 0.1, refrigerada: 0.2 },
    refrigerada: { varejo: 1, porto: 0.7, industrial: 0.3, graos: 0.1, refrigerada: 0.2 },
    seca: { varejo: 1, industrial: 0.8, porto: 0.7, graos: 0.4, refrigerada: 0.4 },
  },
  /** Perfis de origem que geram cada carga. */
  origemGera: {
    granel: ['graos'],
    refrigerada: ['refrigerada'],
    seca: ['varejo', 'industrial', 'porto'],
  },
} as const;

/** Rival atacando uma rota: tira volume do spot e derruba o preço. Contratos não são afetados. */
export const ATAQUE_RIVAL = {
  quedaVolume: 0.35,
  quedaPreco: 0.1,
  /** Respondendo com preço: perde menos volume, mas o preço cai mais. */
  quedaVolumeDefendida: 0.12,
  quedaPrecoDefendida: 0.17,
  /** Chance semanal de ataque numa rota típica, antes dos fatores abaixo. */
  chanceBaseSemana: 0.005,
  /** Alcance dos rivais: a presença cai pela metade a cada ~0,7 × este valor. */
  alcanceKm: 1200,
  duracaoMinSemanas: 8,
  duracaoMaxSemanas: 20,
  /** Chance semanal de o rival desistir quando a resposta é com preço. */
  desistenciaComDefesa: 0.12,
  /** Semanas de trégua depois de um ataque terminar. */
  tregua: 12,
  /** Rota com contrato é menos visada (cliente fidelizado). */
  fatorContrato: 0.5,
  fatorLucrativa: 1.6,
  fatorPrejuizo: 0.6,
  /** Maturidade perdida por semana sob ataque sem resposta (clientes migram). */
  perdaMaturidadeSemResposta: 0.03,
  /** Rivais crescem com o tempo. */
  crescimentoAnualForca: 0.15,
  /** Empresa maior chama mais atenção: + este fator por conjunto, até o teto. */
  atencaoPorConjunto: 0.04,
  atencaoMaxima: 2,
} as const;

/** Rivais disputando ofertas de contrato. */
export const DISPUTA_CONTRATO = {
  /** Chance de uma oferta nova já chegar disputada. */
  chanceDisputa: 0.45,
  /** Chance semanal de o rival fechar uma oferta disputada antes de você. */
  chanceRivalFecha: 0.22,
  /** Chance de o cliente oferecer renovação quando o contrato termina. */
  chanceRenovacao: 0.7,
} as const;

/** Multiplicador mensal de demanda por carga (jan..dez). */
export const SAZONALIDADE: Record<TipoCarga, readonly number[]> = {
  // Safra de soja (fev–mai), safrinha de milho (jun–ago), entressafra no 2º semestre.
  granel: [0.85, 1.4, 1.65, 1.55, 1.3, 1.0, 1.0, 0.9, 0.72, 0.68, 0.72, 0.8],
  // Volta às aulas em fev, fim de ano forte de out a dez, janeiro fraco.
  seca: [0.8, 0.95, 1.0, 1.0, 1.0, 0.95, 0.95, 1.0, 1.05, 1.15, 1.3, 1.35],
  // Fim de ano (carnes, aves natalinas) e verão.
  refrigerada: [1.05, 0.95, 1.0, 1.0, 0.95, 0.9, 0.9, 0.95, 1.0, 1.05, 1.2, 1.35],
};

/** Páscoa: janela de semanas do ano (0 = 1ª de janeiro) com demanda extra. */
export const PASCOA = {
  inicioSemana: 9,
  fimSemana: 13,
  extra: { seca: 0.2, refrigerada: 0.15, granel: 0 } as Record<TipoCarga, number>,
} as const;

/* ───────────── CUSTOS FIXOS (estrutura; a etapa 5 detalha) ───────────── */

export const CUSTOS_FIXOS = {
  /** Estrutura por conjunto/semana: rastreamento, administrativo, pátio, licenças. */
  estruturaPorCavaloSemana: 650,
} as const;

/* ───────────────────────────── PESSOAS ───────────────────────────── */

export type Jornada = 'padrao' | 'estendida' | 'dupla' | 'irregular';

export const JORNADAS: Record<
  Jornada,
  {
    nome: string;
    descricao: string;
    /** Horas de operação do conjunto por semana. */
    horasSemana: number;
    /** Motoristas por conjunto. */
    motoristas: number;
    /** Horas extras pagas por motorista por semana. */
    horasExtrasPorMotorista: number;
    /** Deslocamento da satisfação-alvo dos motoristas. */
    efeitoSatisfacao: number;
    legal: boolean;
  }
> = {
  padrao: {
    nome: 'Padrão',
    descricao: '8 h de jornada + até 2 h extras por dia, 11 h de descanso entre jornadas e pausa a cada 5 h 30 ao volante.',
    horasSemana: 60,
    motoristas: 1,
    horasExtrasPorMotorista: 12,
    efeitoSatisfacao: 0,
    legal: true,
  },
  estendida: {
    nome: 'Estendida (acordo coletivo)',
    descricao: 'Até 4 h extras por dia, permitidas por convenção coletiva. Mais horas rodando, motorista mais cansado e insatisfeito.',
    horasSemana: 70,
    motoristas: 1,
    horasExtrasPorMotorista: 22,
    efeitoSatisfacao: -0.12,
    legal: true,
  },
  dupla: {
    nome: 'Dupla de motoristas',
    descricao: 'Dois motoristas revezando no mesmo caminhão: um dirige enquanto o outro descansa. O caminhão quase não para; custa dois salários.',
    horasSemana: 105,
    motoristas: 2,
    horasExtrasPorMotorista: 8,
    efeitoSatisfacao: -0.04,
    legal: true,
  },
  irregular: {
    nome: 'Sem respeitar o descanso (ilegal)',
    descricao: 'Ignora as 11 h de descanso. Rende mais horas, mas a fiscalização multa, o motorista se esgota e pede as contas.',
    horasSemana: 84,
    motoristas: 1,
    horasExtrasPorMotorista: 12,
    efeitoSatisfacao: -0.35,
    legal: false,
  },
};

export const PESSOAS = {
  /** Salário-base mensal de mercado de um motorista carreteiro. */
  salarioBaseMensal: 4200,
  /** Encargos trabalhistas sobre a folha (INSS, FGTS, férias, 13º). */
  encargos: 0.72,
  horasContratuaisSemana: 44,
  adicionalHoraExtra: 0.5,
  custoContratacao: 2500,
  /** Demissão sem justa causa: aviso prévio em semanas de salário + multa sobre o FGTS acumulado. */
  avisoPrevioSemanas: 4,
  fgtsSobreSalario: 0.08,
  multaFgts: 0.4,
  /** Terceirizado cobrindo vaga: custo semanal em relação a um motorista próprio em jornada padrão. */
  fatorCustoTerceirizado: 1.55,
  /** Terceirizado consome mais (sem treinamento, sem cuidado com o caminhão). */
  fatorConsumoTerceirizado: 1.04,
  semanasParaExperienciaMaxima: 104,
  ganhoConsumoExperiencia: 0.04,
  ganhoConsumoPorNivelTreino: 0.02,
  nivelTreinoMaximo: 3,
  custoTreinamento: 3500,
  satisfacaoPorTreinamento: 0.06,
  aumentoSalarial: 0.08,
  /** Satisfação-alvo = base + peso × (salário/mercado − 1) + treino + jornada − longe de casa. */
  satisfacaoBase: 0.7,
  pesoSalarioNaSatisfacao: 1.5,
  pesoTreinoNaSatisfacao: 0.03,
  /** Rotas acima desta distância deixam o motorista dias longe de casa. */
  distanciaLongeDeCasaKm: 1500,
  penalidadeLongeDeCasa: 0.08,
  /** Fração da distância até a satisfação-alvo percorrida por semana. */
  ajusteSatisfacaoSemanal: 0.15,
  /** Chance semanal de pedir demissão = base + fator × (1 − satisfação). */
  rotatividadeBase: 0.002,
  rotatividadePorInsatisfacao: 0.016,
  /** Mercado de trabalho: novos candidatos a cada N semanas. */
  intervaloCandidatosSemanas: 4,
  candidatosPorRodada: 4,
  validadeCandidatoSemanas: 6,
  /** Salário pedido = mercado × (mínimo + peso × experiência). */
  salarioPedidoMinimo: 0.92,
  pesoExperienciaNoSalario: 0.3,
  /** Multa por descumprir a lei do descanso (fiscalização). */
  multaJornada: 12_000,
} as const;

/** Motorista que vem com o primeiro caminhão. */
export const EQUIPE_INICIAL = {
  experiencia: 0.5,
} as const;

export const NOTICIAS = {
  guardadas: 60,
} as const;

/* ───────────────────────────── CONTRATOS ───────────────────────────── */

export const CONTRATOS = {
  /** A cada quantas semanas chegam novas ofertas. */
  intervaloOfertasSemanas: 4,
  ofertasPorRodada: 3,
  /** Semanas que uma oferta fica disponível. */
  validadeOfertaSemanas: 4,
  toneladasMin: 40,
  toneladasMax: 220,
  /** Volume máximo da oferta: capacidade semanal da frota atual na rota × este fator (ofertas crescem com a empresa). */
  fatorTamanhoFrota: 1.3,
  /** Preço do contrato como fração do frete base (sem sazonalidade). */
  descontoMin: 0.9,
  descontoMax: 1.0,
  duracoesSemanas: [26, 39, 52] as readonly number[],
  /** Multa por tonelada não entregue, como fração do preço por tonelada. */
  multaSobrePreco: 0.3,
  /** Rescisão: paga a multa do volume cheio por este número de semanas (limitado às restantes). */
  rescisaoSemanasMulta: 6,
  /** Distâncias aceitas para gerar ofertas. */
  distanciaMinKm: 250,
  distanciaMaxKm: 2600,
} as const;

/** Contrato de partida: toda empresa nova recebe uma oferta na sede, do tamanho de um conjunto. */
export const CONTRATO_INICIAL = {
  distanciaMinKm: 350,
  distanciaMaxKm: 900,
  /** Fração da capacidade semanal de um conjunto padrão na rota. */
  ocupacao: 0.8,
  /** Preço sobre o frete base (sem o desconto dos contratos comuns). */
  precoSobreBase: 1.0,
  duracaoSemanas: 26,
  validadeSemanas: 8,
  /** Mistura na semente para não mudar o sorteio do resto da partida. */
  sal: 0x5eed,
} as const;

/* ───────────────────────────── EVENTOS ───────────────────────────── */

export const QUEBRA = {
  /** Chance semanal = coeficiente × [(1 − condição do cavalo)² + peso × (1 − condição do implemento)²]. */
  coeficiente: 0.22,
  pesoImplemento: 0.5,
  reparoMin: 3000,
  reparoMax: 14_000,
  /** Fração da semana em que o conjunto ainda roda depois de quebrar. */
  disponibilidade: 0.55,
} as const;

export const ASSALTO = {
  chanceSemanaBase: 0.0025,
  fatorRegiao: { Sudeste: 1.6, Nordeste: 1.2, Norte: 1.2, 'Centro-Oeste': 0.8, Sul: 0.6 },
  fatorCarga: { seca: 1.3, refrigerada: 1.0, granel: 0.4 },
  /** Franquia do seguro de carga paga pela transportadora. */
  franquia: 25_000,
  disponibilidade: 0.7,
} as const;

export const FISCALIZACAO = {
  /** Chance semanal de um conjunto ser parado em balança/posto da PRF. */
  chanceSemana: 0.07,
  multaPeso: 6500,
} as const;

export const SOBREPESO = {
  /** Carga extra por viagem quando a rota opera acima do limite legal. */
  cargaExtra: 0.1,
  /** Manutenção, pneus e desgaste a mais. */
  desgasteExtra: 0.25,
} as const;

export const GREVE = {
  chanceSemana: 0.004,
  duracaoMin: 1,
  duracaoMax: 2,
  /** Capacidade que sobra durante a greve. */
  capacidade: 0.15,
} as const;

/** Meses de chuva forte por região (0 = janeiro). */
export const CHUVA = {
  meses: {
    Sudeste: [0, 1, 2, 10, 11],
    'Centro-Oeste': [0, 1, 2, 10, 11],
    Norte: [0, 1, 2, 3, 4, 11],
    Nordeste: [3, 4, 5, 6],
    Sul: [0, 5, 6, 9],
  } as Record<'Sudeste' | 'Centro-Oeste' | 'Norte' | 'Nordeste' | 'Sul', readonly number[]>,
  chanceNaEstacao: 0.06,
  chanceForaEstacao: 0.008,
  duracaoSemanas: 1,
  /** Capacidade das rotas que tocam a região. */
  capacidade: 0.65,
} as const;

export const ALTA_DIESEL = {
  chanceSemana: 0.012,
  choqueMin: 0.07,
  choqueMax: 0.14,
} as const;

/* ───────────────────────────── FILIAIS ───────────────────────────── */

export const FILIAIS = {
  custoAbertura: 150_000,
  /** Aluguel do CD, equipe comercial e de pátio. */
  custoSemanal: 4500,
  /** Estrutura administrativa da sede (escritório, contabilidade, sistemas). */
  custoSemanalSede: 1200,
  custoEncerramento: 40_000,
  /** Ocupação extra do frete de retorno quando há filial no destino (equipe comercial local). */
  bonusRetornoComFilial: 0.25,
} as const;

/* ───────────────────────────── CRÉDITO ───────────────────────────── */

export const CREDITO = {
  /** Capital de giro: taxa anual antes do spread da dificuldade e do desconto do nível. */
  taxaCapitalGiroAnual: 0.19,
  prazosSemanas: [26, 52, 104] as readonly number[],
  valorMinimo: 20_000,
  /** Limite: fração do patrimônio em veículos (valor menos dívida) mais semanas de receita média. */
  fatorPatrimonio: 0.4,
  semanasDeReceita: 4,
  /** Semanas usadas na receita média que embasa os limites. */
  janelaReceitaSemanas: 12,
  /** Cheque especial: aceita caixa negativo até o limite, com juros altos. */
  chequeEspecialBase: 30_000,
  chequeEspecialSemanasReceita: 1.5,
  chequeEspecialTaxaMensal: 0.08,
} as const;

/** Semanas que a empresa aguenta além do limite do cheque especial antes de os credores pedirem falência. */
export const INSOLVENCIA = { semanasTolerancia: 4 } as const;

export const RECUPERACAO = {
  /** Só um pedido a cada 5 anos; fora disso, falência. */
  intervaloMinimoSemanas: 260,
  /** Sem pagar dívidas nas primeiras semanas do plano. */
  carenciaSemanas: 12,
  /** Desconto que os credores aceitam sobre a dívida total. */
  descontoDivida: 0.3,
  prazoSemanas: 208,
  taxaAnual: 0.12,
  /** Honorários do administrador judicial enquanto o plano vigora. */
  administradorSemana: 3500,
  /** Duração do plano: crédito novo bloqueado e clientes desconfiados. */
  duracaoSemanas: 104,
  /** Ofertas de contrato a menos enquanto o plano vigora. */
  ofertasMenos: 2,
} as const;

/* ───────────────────────────── NÍVEIS ───────────────────────────── */

export type NivelId = 'regional' | 'estadual' | 'nacional';

export interface MetaNivel {
  conjuntos: number;
  /** Receita somada das últimas `janelaSemanas`. */
  receita: number;
  patrimonioLiquido: number;
  /** Regiões do país com unidade (sede ou filial). */
  regioes: number;
  margemMinima: number;
}

export const NIVEIS: Record<NivelId, { rotulo: string; descricao: string; meta: MetaNivel | null; descontoJurosAnual: number }> = {
  regional: { rotulo: 'Regional', descricao: 'Transportadora de uma região, conhecida pelos clientes da sede.', meta: null, descontoJurosAnual: 0 },
  estadual: {
    rotulo: 'Estadual',
    descricao: 'Referência no estado: bancos cobram menos e clientes maiores aparecem.',
    meta: { conjuntos: 6, receita: 1_100_000, patrimonioLiquido: 1_000_000, regioes: 1, margemMinima: 0.03 },
    descontoJurosAnual: 0.02,
  },
  nacional: {
    rotulo: 'Nacional',
    descricao: 'Transportadora de alcance nacional. Objetivo do jogo alcançado.',
    meta: { conjuntos: 25, receita: 6_000_000, patrimonioLiquido: 2_500_000, regioes: 3, margemMinima: 0.04 },
    descontoJurosAnual: 0.04,
  },
};

export const ORDEM_NIVEIS: readonly NivelId[] = ['regional', 'estadual', 'nacional'];
export const METAS = { janelaSemanas: 12 } as const;

/* ───────────────────────────── CONSULTORA ───────────────────────────── */

export const CONSULTORA = {
  /** Ganho semanal mínimo para uma sugestão valer o aviso. */
  ganhoMinimoSemanal: 300,
  /** Risco semanal de quebra a partir do qual a revisão é sugerida. */
  chanceQuebraAlerta: 0.03,
  /** Alerta de caixa quando ele acaba em menos semanas que isto, no ritmo das últimas 4. */
  semanasCaixaAlerta: 10,
  janelaQueimaSemanas: 4,
  /** Fração da capacidade sem carga que já é "ociosidade alta". */
  ociosidadeAlta: 0.3,
  /** Abaixo desta maturidade a rota ainda é "nova". */
  maturidadeNova: 0.4,
  /** Por quantas semanas um alerta ignorado fica escondido. */
  ignorarSemanas: 8,
  /** Acima de quantas semanas de custo fixo o caixa parado vira alerta. */
  semanasCaixaOcioso: 20,
  /** Quantos alertas aparecem no painel. */
  noPainel: 3,
} as const;

/** Implemento mais indicado para cada carga (ofertas, previsões e robôs). */
export const IMPLEMENTO_PADRAO: Record<TipoCarga, TipoImplemento> = { seca: 'carreta', granel: 'bitrem', refrigerada: 'bau-refrigerado' };

/** Pré-seleção de rotas novas: nota = peso × lucro agora + (1 − peso) × lucro com a rota madura. */
export const SUGESTOES = {
  pesoAgora: 0.3,
} as const;

/** Planejador de rotas: a curva de maturação que a tela mostra. */
export const PLANEJADOR = {
  /** Semanas de operação somadas no resultado acumulado. */
  horizonteSemanas: 26,
  /** Rotas pré-selecionadas pela nota que ganham a curva completa (as outras sairiam do topo de qualquer jeito). */
  candidatos: 22,
  /** Linhas na tabela. */
  quantas: 8,
  /** Alternativas mostradas ao comparar trechos de uma rota aberta. */
  alternativas: 4,
} as const;

/* ───────────────────────────── ROBÔS DE BALANCEAMENTO ───────────────────────────── */

/** Parâmetros dos jogadores automáticos usados nos testes de balanceamento. Não afetam o jogo. */
export const ROBOS = {
  sensato: {
    /** Caixa mínimo a manter, em semanas de custos fixos. */
    reservaSemanas: 6,
    /** Lucro semanal previsto (rota madura) mínimo para comprar um conjunto novo. */
    lucroMinimoCompra: 1500,
    /** Lucro semanal previsto mínimo para abrir rota com conjunto ocioso. */
    lucroMinimoRota: 0,
    entradaFinanciamento: 0.2,
    prazoFinanciamento: 208,
    /** Sem caixa para a entrada, arrenda se a previsão cobrir a parcela com folga. */
    folgaArrendamento: 2500,
    /** Abre filial em região nova a partir deste número de conjuntos. */
    conjuntosPorFilial: 6,
    /** Fecha rota que dá prejuízo só depois de rodar este tempo. */
    idadeMinimaParaFechar: 20,
    /** Máximo de compras por semana. */
    comprasPorSemana: 2,
  },
  imprudente: {
    entradaFinanciamento: 0.2,
    prazoFinanciamento: 104,
    comprasPorSemana: 1,
    /** Só compra com este caixa livre além da entrada (o único freio que respeita). */
    caixaMinimoCompra: 140_000,
    /** Pega capital de giro sempre que o caixa cai abaixo disto. */
    caixaParaEmprestimo: 150_000,
    filiaisMaximas: 3,
    /** Aceita contratos até este múltiplo do número de conjuntos (promete mais do que entrega). */
    contratosPorConjunto: 1,
  },
  /** Metas do teste de balanceamento (medianas entre as sementes). */
  alvos: {
    /** Semana em que o sensato chega a Nacional: “por volta do ano 3”. */
    nacionalSensato: [104, 182],
    /** Fração mínima de campanhas do sensato que chegam a Nacional. */
    fracaoNacionalSensato: 0.5,
    /** Semana da falência do imprudente. */
    falenciaImprudente: [65, 124],
    /** Margem da campanha do sensato. */
    margemSensato: [0.05, 0.08],
  },
  /** Semanas simuladas por campanha e sementes usadas. */
  semanas: 182,
  sementes: [1, 2, 3, 4, 5, 6, 7, 8],
} as const;
