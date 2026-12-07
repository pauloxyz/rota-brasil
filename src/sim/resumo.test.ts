import { criarPartida } from './criar';
import { contribuicaoPorRota, explicarSemana } from './resumo';
import { atribuirConjunto, criarRota } from './rotas';
import { avancarSemana } from './turno';
import { tomarEmprestimo } from './financas';
import type { GameState, Resultado } from './tipos';

function ok(r: Resultado): GameState {
  if (!r.ok) throw new Error(r.erro);
  return r.estado;
}

describe('resumo da semana', () => {
  it('separa o resultado por origem e a soma bate com o lucro', () => {
    let e = ok(criarRota(criarPartida({ nomeEmpresa: 'Resumo', opcaoInicial: 'curitiba', semente: 71 }), 'curitiba', 'sao-paulo', 'seca'));
    e = ok(atribuirConjunto(e, e.rotas[0]!.id, e.frota[0]!.id));
    e = ok(tomarEmprestimo(e, 50_000, 52));
    e = avancarSemana(e);
    const h = e.historico.at(-1)!;
    const x = explicarSemana(e, h);
    const lucro = h.lancamentos.reduce((s, l) => s + (l.resultado ? l.valor : 0), 0);
    expect(x.resultado).toBe(lucro);
    expect(x.grupos.reduce((s, g) => s + g.valor, 0)).toBe(lucro);
    const rotas = x.grupos.find((g) => g.grupo === 'rotas')!;
    expect(rotas.itens[0]!.rotulo).toBe('Curitiba → São Paulo');
    expect(rotas.valor).toBe(contribuicaoPorRota(h).get(e.rotas[0]!.id));
    expect(x.grupos.map((g) => g.grupo)).toContain('estrutura');
    expect(x.foraDoResultado.some((i) => i.rotulo === 'emprestimo' && i.valor === 50_000)).toBe(true);
    expect(x.receita).toBeGreaterThan(0);
  });
});
