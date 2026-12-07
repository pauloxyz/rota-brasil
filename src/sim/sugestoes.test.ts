import { criarPartida } from './criar';
import { montarConjuntos } from './frota';
import { rotasNovasPossiveis } from './sugestoes';
import { pertoDeFilial } from './rotas';

describe('rotas novas possíveis', () => {
  it('lista só rotas perto das filiais, sem rota repetida', () => {
    const e = criarPartida({ nomeEmpresa: 'Sugestões', opcaoInicial: 'curitiba', semente: 5 });
    const c = montarConjuntos(e.frota).conjuntos[0]!;
    const todas = rotasNovasPossiveis(e, c);
    expect(todas.length).toBeGreaterThan(0);
    for (const x of todas) expect(pertoDeFilial(e, x.origemId)).toBe(true);
    expect(new Set(todas.map((x) => `${x.origemId}|${x.destinoId}|${x.carga}`)).size).toBe(todas.length);
  });
});
