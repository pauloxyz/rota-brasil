import { SUGESTOES } from './balance';
import { criarPartida } from './criar';
import { montarConjuntos } from './frota';
import { melhoresRotasNovas, rotasNovasPossiveis } from './sugestoes';
import { pertoDeFilial } from './rotas';

describe('melhores rotas novas', () => {
  it('lista as rotas possíveis das filiais, ordenadas pela nota, sem rota repetida', () => {
    const e = criarPartida({ nomeEmpresa: 'Sugestões', opcaoInicial: 'curitiba', semente: 5 });
    const c = montarConjuntos(e.frota).conjuntos[0]!;
    const todas = rotasNovasPossiveis(e, c);
    const top = melhoresRotasNovas(e, c);
    expect(top).toHaveLength(SUGESTOES.quantas);
    expect(top[0]!.nota).toBe(Math.max(...todas.map((x) => x.nota)));
    for (let i = 1; i < top.length; i++) expect(top[i - 1]!.nota).toBeGreaterThanOrEqual(top[i]!.nota);
    for (const x of todas) expect(pertoDeFilial(e, x.origemId)).toBe(true);
    expect(new Set(todas.map((x) => `${x.origemId}|${x.destinoId}|${x.carga}`)).size).toBe(todas.length);
  });
});
