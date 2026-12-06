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
