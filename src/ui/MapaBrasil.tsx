import { CIDADES, CONTORNO_BRASIL } from '../sim';

const LAT_REF = Math.cos((-15 * Math.PI) / 180);
const MIN_LON = -74.5;
const MAX_LAT = 5.8;
const ESCALA = 10;

export const projetar = (lon: number, lat: number): [number, number] => [
  (lon - MIN_LON) * LAT_REF * ESCALA,
  (MAX_LAT - lat) * ESCALA,
];

const LARGURA = (-34 - MIN_LON) * LAT_REF * ESCALA;
const ALTURA = (MAX_LAT + 34.2) * ESCALA;
const CAMINHO =
  CONTORNO_BRASIL.map(([lon, lat], i) => {
    const [x, y] = projetar(lon, lat);
    return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ') + ' Z';

/** Rótulos à esquerda perto da borda leste; ajustes finos onde cidades vizinhas colidem. */
const DESLOCAMENTO_Y: Readonly<Record<string, number>> = { 'sao-paulo': -6, curitiba: 10 };
function posicaoRotulo(id: string, x: number, y: number) {
  const aEsquerda = x > LARGURA * 0.8;
  return {
    x: aEsquerda ? x - 12 : x + 12,
    y: y + 5 + (DESLOCAMENTO_Y[id] ?? 0),
    textAnchor: aEsquerda ? ('end' as const) : ('start' as const),
  };
}

interface Props {
  titulo: string;
  /** Cidades em destaque (ex.: opções de filial). */
  destaques?: readonly string[];
  selecionada?: string;
}

export function MapaBrasil({ titulo, destaques = [], selecionada }: Props) {
  return (
    <svg className="mapa" viewBox={`0 0 ${LARGURA.toFixed(0)} ${ALTURA.toFixed(0)}`} role="img" aria-label={titulo}>
      <path d={CAMINHO} className="mapa-pais" />
      {CIDADES.map((c) => {
        const [x, y] = projetar(c.lon, c.lat);
        const destaque = destaques.includes(c.id);
        const sel = c.id === selecionada;
        return (
          <g key={c.id} className={sel ? 'mapa-cidade sel' : destaque ? 'mapa-cidade destaque' : 'mapa-cidade'}>
            <circle cx={x} cy={y} r={sel ? 9 : destaque ? 7 : 3.5} />
            {(destaque || sel) && (
              <text {...posicaoRotulo(c.id, x, y)}>
                {c.nome}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
