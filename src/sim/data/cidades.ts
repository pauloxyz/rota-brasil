/** Cidades reais com coordenadas aproximadas e perfil de carga. Dados geográficos, não de balanceamento. */

export type Regiao = 'Norte' | 'Nordeste' | 'Centro-Oeste' | 'Sudeste' | 'Sul';
export type PerfilCarga = 'graos' | 'refrigerada' | 'industrial' | 'varejo' | 'porto';

export interface Cidade {
  id: string;
  nome: string;
  uf: string;
  regiao: Regiao;
  lat: number;
  lon: number;
  /** Peso econômico relativo (1–10): quanto frete a cidade gera e absorve. */
  peso: number;
  perfil: readonly PerfilCarga[];
}

export const CIDADES: readonly Cidade[] = [
  { id: 'sao-paulo', nome: 'São Paulo', uf: 'SP', regiao: 'Sudeste', lat: -23.55, lon: -46.63, peso: 10, perfil: ['varejo', 'industrial'] },
  { id: 'campinas', nome: 'Campinas', uf: 'SP', regiao: 'Sudeste', lat: -22.91, lon: -47.06, peso: 7, perfil: ['industrial', 'varejo'] },
  { id: 'santos', nome: 'Santos', uf: 'SP', regiao: 'Sudeste', lat: -23.96, lon: -46.33, peso: 8, perfil: ['porto'] },
  { id: 'ribeirao-preto', nome: 'Ribeirão Preto', uf: 'SP', regiao: 'Sudeste', lat: -21.18, lon: -47.81, peso: 5, perfil: ['graos', 'industrial'] },
  { id: 'rio-de-janeiro', nome: 'Rio de Janeiro', uf: 'RJ', regiao: 'Sudeste', lat: -22.91, lon: -43.17, peso: 8, perfil: ['varejo', 'porto'] },
  { id: 'belo-horizonte', nome: 'Belo Horizonte', uf: 'MG', regiao: 'Sudeste', lat: -19.92, lon: -43.94, peso: 7, perfil: ['industrial', 'varejo'] },
  { id: 'uberlandia', nome: 'Uberlândia', uf: 'MG', regiao: 'Sudeste', lat: -18.92, lon: -48.28, peso: 5, perfil: ['graos', 'varejo'] },
  { id: 'vitoria', nome: 'Vitória', uf: 'ES', regiao: 'Sudeste', lat: -20.32, lon: -40.34, peso: 5, perfil: ['porto', 'industrial'] },
  { id: 'curitiba', nome: 'Curitiba', uf: 'PR', regiao: 'Sul', lat: -25.43, lon: -49.27, peso: 7, perfil: ['industrial', 'varejo'] },
  { id: 'paranagua', nome: 'Paranaguá', uf: 'PR', regiao: 'Sul', lat: -25.52, lon: -48.51, peso: 6, perfil: ['porto'] },
  { id: 'londrina', nome: 'Londrina', uf: 'PR', regiao: 'Sul', lat: -23.31, lon: -51.16, peso: 4, perfil: ['graos'] },
  { id: 'cascavel', nome: 'Cascavel', uf: 'PR', regiao: 'Sul', lat: -24.96, lon: -53.46, peso: 4, perfil: ['graos', 'refrigerada'] },
  { id: 'florianopolis', nome: 'Florianópolis', uf: 'SC', regiao: 'Sul', lat: -27.6, lon: -48.55, peso: 4, perfil: ['varejo'] },
  { id: 'joinville', nome: 'Joinville', uf: 'SC', regiao: 'Sul', lat: -26.3, lon: -48.85, peso: 5, perfil: ['industrial'] },
  { id: 'chapeco', nome: 'Chapecó', uf: 'SC', regiao: 'Sul', lat: -27.1, lon: -52.62, peso: 4, perfil: ['refrigerada'] },
  { id: 'porto-alegre', nome: 'Porto Alegre', uf: 'RS', regiao: 'Sul', lat: -30.03, lon: -51.23, peso: 7, perfil: ['varejo', 'industrial'] },
  { id: 'caxias-do-sul', nome: 'Caxias do Sul', uf: 'RS', regiao: 'Sul', lat: -29.17, lon: -51.18, peso: 4, perfil: ['industrial'] },
  { id: 'goiania', nome: 'Goiânia', uf: 'GO', regiao: 'Centro-Oeste', lat: -16.69, lon: -49.26, peso: 6, perfil: ['varejo', 'refrigerada'] },
  { id: 'rio-verde', nome: 'Rio Verde', uf: 'GO', regiao: 'Centro-Oeste', lat: -17.8, lon: -50.93, peso: 5, perfil: ['graos', 'refrigerada'] },
  { id: 'brasilia', nome: 'Brasília', uf: 'DF', regiao: 'Centro-Oeste', lat: -15.79, lon: -47.88, peso: 6, perfil: ['varejo'] },
  { id: 'cuiaba', nome: 'Cuiabá', uf: 'MT', regiao: 'Centro-Oeste', lat: -15.6, lon: -56.1, peso: 5, perfil: ['varejo', 'graos'] },
  { id: 'rondonopolis', nome: 'Rondonópolis', uf: 'MT', regiao: 'Centro-Oeste', lat: -16.47, lon: -54.64, peso: 5, perfil: ['graos'] },
  { id: 'sorriso', nome: 'Sorriso', uf: 'MT', regiao: 'Centro-Oeste', lat: -12.55, lon: -55.71, peso: 5, perfil: ['graos'] },
  { id: 'campo-grande', nome: 'Campo Grande', uf: 'MS', regiao: 'Centro-Oeste', lat: -20.46, lon: -54.62, peso: 4, perfil: ['refrigerada', 'varejo'] },
  { id: 'dourados', nome: 'Dourados', uf: 'MS', regiao: 'Centro-Oeste', lat: -22.22, lon: -54.81, peso: 3, perfil: ['graos'] },
  { id: 'salvador', nome: 'Salvador', uf: 'BA', regiao: 'Nordeste', lat: -12.97, lon: -38.5, peso: 7, perfil: ['varejo', 'porto', 'industrial'] },
  { id: 'luis-eduardo-magalhaes', nome: 'Luís Eduardo Magalhães', uf: 'BA', regiao: 'Nordeste', lat: -12.1, lon: -45.8, peso: 4, perfil: ['graos'] },
  { id: 'recife', nome: 'Recife', uf: 'PE', regiao: 'Nordeste', lat: -8.05, lon: -34.88, peso: 7, perfil: ['varejo', 'porto'] },
  { id: 'petrolina', nome: 'Petrolina', uf: 'PE', regiao: 'Nordeste', lat: -9.39, lon: -40.5, peso: 3, perfil: ['refrigerada'] },
  { id: 'fortaleza', nome: 'Fortaleza', uf: 'CE', regiao: 'Nordeste', lat: -3.73, lon: -38.52, peso: 6, perfil: ['varejo', 'industrial'] },
  { id: 'natal', nome: 'Natal', uf: 'RN', regiao: 'Nordeste', lat: -5.79, lon: -35.21, peso: 4, perfil: ['varejo'] },
  { id: 'sao-luis', nome: 'São Luís', uf: 'MA', regiao: 'Nordeste', lat: -2.53, lon: -44.3, peso: 4, perfil: ['porto', 'graos'] },
  { id: 'palmas', nome: 'Palmas', uf: 'TO', regiao: 'Norte', lat: -10.18, lon: -48.33, peso: 3, perfil: ['graos'] },
  { id: 'belem', nome: 'Belém', uf: 'PA', regiao: 'Norte', lat: -1.46, lon: -48.49, peso: 5, perfil: ['porto', 'varejo'] },
];

const POR_ID = new Map(CIDADES.map((c) => [c.id, c]));

export const existeCidade = (id: string) => POR_ID.has(id);

export function cidade(id: string): Cidade {
  const c = POR_ID.get(id);
  if (!c) throw new Error(`Cidade desconhecida: ${id}`);
  return c;
}

/** Silhueta estilizada do Brasil (lon, lat), sentido horário a partir do Oiapoque. */
export const CONTORNO_BRASIL: readonly (readonly [number, number])[] = [
  [-51.6, 4.2], [-50.0, 1.8], [-48.5, -0.8], [-46.5, -1.0], [-44.3, -2.5], [-41.5, -2.9], [-38.5, -3.7],
  [-35.2, -5.4], [-34.8, -7.5], [-35.3, -9.6], [-37.0, -11.0], [-38.5, -13.0], [-39.0, -15.5], [-39.2, -17.8],
  [-40.3, -20.3], [-41.0, -22.0], [-42.0, -22.9], [-44.5, -23.3], [-46.3, -24.0], [-48.0, -25.2], [-48.6, -26.5],
  [-48.6, -28.5], [-49.8, -29.5], [-51.0, -31.0], [-52.5, -33.0], [-53.4, -33.7], [-53.5, -32.5], [-55.0, -31.0],
  [-57.6, -30.2], [-56.0, -28.2], [-54.6, -25.6], [-54.3, -24.0], [-55.4, -23.9], [-57.8, -22.1], [-58.1, -20.2],
  [-57.6, -18.0], [-58.4, -16.3], [-60.2, -15.1], [-60.5, -13.8], [-62.2, -13.0], [-65.3, -11.0], [-66.6, -9.9],
  [-69.5, -11.0], [-72.4, -10.0], [-73.9, -7.4], [-72.9, -5.2], [-70.0, -4.3], [-69.9, -1.1], [-69.6, 1.0],
  [-67.0, 2.0], [-66.8, 1.2], [-64.0, 2.0], [-63.4, 3.9], [-60.7, 5.2], [-59.0, 1.4], [-56.0, 2.0], [-54.0, 2.2],
  [-52.0, 2.5],
];
