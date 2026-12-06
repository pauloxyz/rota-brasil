import { Rng, seedFromText } from './rng';

describe('Rng', () => {
  it('é determinístico pela semente', () => {
    const a = new Rng(42);
    const b = new Rng(42);
    const sa = Array.from({ length: 50 }, () => a.next());
    const sb = Array.from({ length: 50 }, () => b.next());
    expect(sa).toEqual(sb);
  });

  it('retoma a sequência a partir do estado salvo', () => {
    const a = new Rng(7);
    a.next();
    a.next();
    const retomado = new Rng(a.state);
    expect(retomado.next()).toBe(a.next());
  });

  it('gera valores em [0,1) com média próxima de 0,5', () => {
    const r = new Rng(123);
    let soma = 0;
    for (let i = 0; i < 10_000; i++) {
      const v = r.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      soma += v;
    }
    expect(soma / 10_000).toBeCloseTo(0.5, 1);
  });

  it('int respeita os limites', () => {
    const r = new Rng(9);
    for (let i = 0; i < 1000; i++) {
      const v = r.int(3, 6);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(6);
    }
  });

  it('seedFromText é estável', () => {
    expect(seedFromText('Rota')).toBe(seedFromText('Rota'));
    expect(seedFromText('Rota')).not.toBe(seedFromText('rota'));
  });
});
