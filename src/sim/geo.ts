import { GEOGRAFIA } from './balance';
import { cidade, type Cidade } from './data/cidades';

const RAIO_TERRA_KM = 6371; // fixo: constante física

function haversineKm(a: Cidade, b: Cidade): number {
  const rad = Math.PI / 180; // fixo: graus → radianos
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * RAIO_TERRA_KM * Math.asin(Math.sqrt(h));
}

const cacheDistancia = new Map<string, Map<string, number>>();

/** Distância rodoviária estimada em km (arredondada a 10 km). */
export function distanciaKm(origemId: string, destinoId: string): number {
  if (origemId === destinoId) return 0;
  let porDestino = cacheDistancia.get(origemId);
  if (!porDestino) cacheDistancia.set(origemId, (porDestino = new Map()));
  let d = porDestino.get(destinoId);
  if (d === undefined) {
    d = Math.round((haversineKm(cidade(origemId), cidade(destinoId)) * GEOGRAFIA.fatorRodoviario) / 10) * 10; // fixo: arredonda a 10 km
    porDestino.set(destinoId, d);
  }
  return d;
}

/** Pedágio estimado da viagem (só ida), média das tarifas das regiões de origem e destino. */
export function pedagioViagem(origemId: string, destinoId: string): number {
  const o = cidade(origemId);
  const d = cidade(destinoId);
  const tarifa = (GEOGRAFIA.pedagioPorKm[o.regiao] + GEOGRAFIA.pedagioPorKm[d.regiao]) / 2;
  return Math.round(distanciaKm(origemId, destinoId) * tarifa);
}
