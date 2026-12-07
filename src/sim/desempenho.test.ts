import { criarPartida } from './criar';
import { CIDADES } from './data/cidades';
import { comprarVeiculo, montarConjuntos } from './frota';
import { CARGAS } from './mercado';
import { planejarFrota } from './planejador';
import { atribuirConjunto, criarRota, aceitaCarga, panoramaRotas, retirarConjunto } from './rotas';
import { serializar } from './save';
import { avancarSemana } from './turno';
import type { GameState } from './tipos';

/** Regra fixa: um turno leva menos de 100 ms com 100 caminhões (e 80 rotas, quando existirem). */
export function estadoGrande(): GameState {
  let e = criarPartida({ nomeEmpresa: 'Gigante', opcaoInicial: 'sao-paulo', semente: 99 });
  e = { ...e, caixa: 1e9 };
  const tipos = ['carreta', 'bitrem', 'rodotrem', 'bau-refrigerado'] as const;
  for (let i = 0; i < 99; i++) {
    for (const t of ['cavalo', tipos[i % tipos.length]!] as const) {
      const r = comprarVeiculo(e, t, i % 2 === 0 ? { tipo: 'avista' } : { tipo: 'financiamento', entradaPct: 0.2, prazoSemanas: 208 });
      if (!r.ok) throw new Error(r.erro);
      e = r.estado;
    }
  }
  // 100 motoristas (um por cavalo)
  for (let i = 0; i < 99; i++) {
    e.motoristas.push({ ...e.motoristas[0]!, id: `mx${i}`, cavaloId: null });
  }
  // 80 rotas, com os 100 conjuntos distribuídos entre elas
  e = { ...e, filiais: CIDADES.map((c) => ({ cidadeId: c.id, abertaEm: 0, sede: c.id === 'sao-paulo' })) };
  const rotaIds: string[] = [];
  // Poucas rotas por origem, para misturar cidades de grãos, frigoríficos e varejo.
  for (let salto = 1; salto < CIDADES.length && rotaIds.length < 80; salto += 3) {
    for (let i = 0; i < CIDADES.length; i++) {
      const o = CIDADES[i]!;
      const d = CIDADES[(i + salto) % CIDADES.length]!;
      if (rotaIds.length >= 80) break;
      for (let k = 0; k < CARGAS.length; k++) {
        const carga = CARGAS[(rotaIds.length + k) % CARGAS.length]!;
        const r = criarRota(e, o.id, d.id, carga);
        if (r.ok) {
          e = r.estado;
          rotaIds.push(r.estado.rotas.at(-1)!.id);
          break;
        }
      }
    }
  }
  const conjuntos = montarConjuntos(e.frota).conjuntos;
  conjuntos.forEach((c, i) => {
    for (let k = 0; k < rotaIds.length; k++) {
      const rota = e.rotas.find((r) => r.id === rotaIds[(i + k) % rotaIds.length])!;
      if (!aceitaCarga(c.implemento, rota.carga)) continue;
      const r = atribuirConjunto(e, rota.id, c.cavalo.id);
      if (r.ok) e = r.estado;
      break;
    }
  });
  return e;
}

describe('desempenho', () => {
  it('turno com 100 caminhões, 80 rotas e histórico cheio < 100 ms', () => {
    let e = estadoGrande();
    expect(e.frota.filter((v) => v.tipo === 'cavalo')).toHaveLength(100);
    expect(e.rotas).toHaveLength(80);
    expect(e.motoristas.filter((m) => m.cavaloId)).toHaveLength(100);
    expect(e.rotas.reduce((s, r) => s + r.conjuntos.length, 0)).toBeGreaterThanOrEqual(95);
    for (let i = 0; i < 160; i++) e = avancarSemana(e); // enche o histórico
    const t0 = performance.now();
    const N = 20;
    for (let i = 0; i < N; i++) e = avancarSemana(e);
    const porTurno = (performance.now() - t0) / N;
    expect(porTurno).toBeLessThan(100);
  });

  it('distribuir 20 conjuntos ociosos de uma frota grande < 2 s', () => {
    const grande = estadoGrande();
    // Tira 20 conjuntos das rotas: é o pior caso do planejador de frota (um plano por conjunto).
    let e = grande;
    for (const c of montarConjuntos(e.frota).conjuntos.slice(0, 20)) {
      const r = retirarConjunto(e, c.cavalo.id);
      if (r.ok) e = r.estado;
    }
    expect(planejarFrota(e).ociosos).toHaveLength(20);
    const t0 = performance.now();
    const plano = planejarFrota(e);
    const ms = performance.now() - t0;
    expect(plano.alocacoes.length).toBeGreaterThan(0);
    expect(ms).toBeLessThan(2000);
  });

  it('panorama das 80 rotas, que a lista compacta recalcula a cada desenho, < 15 ms', () => {
    const e = estadoGrande();
    panoramaRotas(e); // primeira chamada aquece os caches do módulo
    const t0 = performance.now();
    const N = 5;
    for (let i = 0; i < N; i++) expect(panoramaRotas(e).linhas).toHaveLength(80);
    expect((performance.now() - t0) / N).toBeLessThan(15);
  });

  it('save da partida grande cabe com folga no localStorage (< 1 MB)', () => {
    let e = estadoGrande();
    for (let i = 0; i < 160; i++) e = avancarSemana(e);
    expect(serializar(e).length).toBeLessThan(1_000_000);
  });
});
