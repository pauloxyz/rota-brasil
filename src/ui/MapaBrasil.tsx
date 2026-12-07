import { useId } from 'react';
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
const DESLOCAMENTO_Y: Readonly<Record<string, number>> = { 'sao-paulo': -6, curitiba: 10, florianopolis: 12 };
function posicaoRotulo(id: string, x: number, y: number) {
  const aEsquerda = x > LARGURA * 0.8;
  return {
    x: aEsquerda ? x - 12 : x + 12,
    y: y + 5 + (DESLOCAMENTO_Y[id] ?? 0),
    textAnchor: aEsquerda ? ('end' as const) : ('start' as const),
  };
}

export interface LinhaMapa {
  de: string;
  para: string;
  situacao: 'lucro' | 'prejuizo' | 'parada';
  /** Espessura relativa (1 = normal). */
  peso?: number;
}

interface Props {
  titulo: string;
  /** Cidades em destaque (ex.: opções de filial). */
  destaques?: readonly string[];
  selecionada?: string;
  /** Linhas de rota (origem → destino). */
  linhas?: readonly LinhaMapa[];
  /** Sedes de rivais (losangos vermelhos). */
  rivais?: readonly string[];
}

export function MapaBrasil({ titulo, destaques = [], selecionada, linhas = [], rivais = [] }: Props) {
  const idTerra = useId();
  return (
    <svg className="mapa" viewBox={`0 0 ${LARGURA.toFixed(0)} ${ALTURA.toFixed(0)}`} role="img" aria-label={titulo}>
      <defs>
        <linearGradient id={idTerra} x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0%" stopColor="#2a3747" />
          <stop offset="100%" stopColor="#19212c" />
        </linearGradient>
      </defs>
      <path d={CAMINHO} className="mapa-pais" fill={`url(#${idTerra})`} />
      {linhas.map((l) => {
        const a = CIDADES.find((c) => c.id === l.de);
        const b = CIDADES.find((c) => c.id === l.para);
        if (!a || !b) return null;
        const [x1, y1] = projetar(a.lon, a.lat);
        const [x2, y2] = projetar(b.lon, b.lat);
        return (
          <line
            key={`${l.de}-${l.para}`}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            className={`mapa-rota ${l.situacao}`}
            style={{ strokeWidth: 2 + 4 * Math.min(1, l.peso ?? 0.25) }}
          />
        );
      })}
      {rivais.map((id) => {
        const c = CIDADES.find((x) => x.id === id);
        if (!c) return null;
        const [x, y] = projetar(c.lon, c.lat);
        const d = 11;
        return <path key={`rival-${id}`} className="mapa-rival" d={`M${x},${y - d - 8} l${d},${d} l${-d},${d} l${-d},${-d} Z`} />;
      })}
      {CIDADES.map((c) => {
        const [x, y] = projetar(c.lon, c.lat);
        const destaque = destaques.includes(c.id);
        const sel = c.id === selecionada;
        return (
          <g key={c.id} className={sel ? 'mapa-cidade sel' : destaque ? 'mapa-cidade destaque' : 'mapa-cidade'}>
            {sel && <circle className="halo" cx={x} cy={y} r={9} />}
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
