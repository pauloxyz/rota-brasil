import { criarPartida } from './criar';
import { comprarVeiculo } from './frota';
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
  return e;
}

describe('desempenho', () => {
  it('turno com 100 caminhões e histórico cheio < 100 ms', () => {
    let e = estadoGrande();
    expect(e.frota.filter((v) => v.tipo === 'cavalo')).toHaveLength(100);
    for (let i = 0; i < 160; i++) e = avancarSemana(e); // enche o histórico
    const t0 = performance.now();
    const N = 20;
    for (let i = 0; i < N; i++) e = avancarSemana(e);
    const porTurno = (performance.now() - t0) / N;
    expect(porTurno).toBeLessThan(100);
  });
});
