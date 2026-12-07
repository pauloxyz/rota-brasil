import { describe, expect, it } from 'vitest';
import { PLANEJADOR } from './balance';
import { criarPartida } from './criar';
import { montarConjuntos } from './frota';
import { curvaRota, custoParado, planejarRotas } from './planejador';
import { contextoRota } from './rotas';

function partida(opcao: 'curitiba' | 'recife' = 'curitiba') {
  const e = criarPartida({ nomeEmpresa: 'Planejadora', opcaoInicial: opcao, semente: 7 });
  return { e, c: montarConjuntos(e.frota).conjuntos[0]! };
}

describe('curva da rota', () => {
  it('vai do prejuízo da rota nova ao lucro da rota madura', () => {
    const { e, c } = partida();
    const curva = curvaRota({
      ...contextoRota(e, 'curitiba', 'joinville'),
      origemId: 'curitiba',
      destinoId: 'joinville',
      carga: 'seca',
      semana: e.semana,
      dificuldade: e.empresa.dificuldade,
      conjuntos: [c],
    });
    expect(curva.porSemana).toHaveLength(PLANEJADOR.horizonteSemanas);
    expect(curva.porSemana[0]).toBeLessThan(curva.porSemana.at(-1)!);
    expect(curva.semanasAteLucro).not.toBeNull();
    expect(curva.porSemana[curva.semanasAteLucro!]).toBeGreaterThan(0);
    // Antes de virar, toda semana é de prejuízo.
    for (let s = 0; s < curva.semanasAteLucro!; s++) expect(curva.porSemana[s]).toBeLessThanOrEqual(0);
    expect(curva.buraco).toBeLessThanOrEqual(0);
    expect(curva.acumulado).toBeCloseTo(
      curva.porSemana.reduce((a, b) => a + b, 0),
      6,
    );
  });

  it('avisa quando a rota não vira dentro do horizonte', () => {
    const { e, c } = partida();
    // Curitiba → Joinville só fica positiva depois de algumas semanas: num horizonte de 1 semana, não vira.
    const curta = curvaRota(
      { ...contextoRota(e, 'curitiba', 'joinville'), origemId: 'curitiba', destinoId: 'joinville', carga: 'seca', semana: e.semana, dificuldade: e.empresa.dificuldade, conjuntos: [c] },
      1,
    );
    expect(curta.semanasAteLucro).toBeNull();
    expect(curta.acumulado).toBeLessThan(0);
  });

  it('respeita o horizonte pedido', () => {
    const { e, c } = partida();
    const curva = curvaRota(
      { ...contextoRota(e, 'curitiba', 'joinville'), origemId: 'curitiba', destinoId: 'joinville', carga: 'seca', semana: e.semana, dificuldade: e.empresa.dificuldade, conjuntos: [c] },
      5,
    );
    expect(curva.porSemana).toHaveLength(5);
    expect(curva.horizonteSemanas).toBe(5);
  });
  it('não condena a rota por uma greve que acaba nesta semana', () => {
    const { e, c } = partida();
    const base = { origemId: 'curitiba', destinoId: 'joinville', carga: 'seca' as const, semana: e.semana, dificuldade: e.empresa.dificuldade, conjuntos: [c] };
    const normal = curvaRota({ ...contextoRota(e, 'curitiba', 'joinville'), ...base });
    const comGreve = { ...e, eventos: [...e.eventos, { tipo: 'greve' as const, ate: e.semana }] };
    const curva = curvaRota({ ...contextoRota(comGreve, 'curitiba', 'joinville'), ...base });
    // A greve derruba a primeira semana, mas não as seguintes: o acumulado quase não muda.
    expect(curva.porSemana[0]!).toBeLessThan(normal.porSemana[0]!);
    expect(curva.porSemana[1]!).toBeCloseTo(normal.porSemana[1]!, 6);
    expect(curva.acumulado).toBeGreaterThan(normal.acumulado * 0.9);
    expect(curva.semanasAteLucro).not.toBeNull();
  });
});

describe('planejador', () => {
  it('ordena pelo acumulado e devolve a contagem de rotas possíveis', () => {
    const { e, c } = partida();
    const plano = planejarRotas(e, c);
    expect(plano.melhores.length).toBe(PLANEJADOR.quantas);
    expect(plano.possiveis).toBeGreaterThan(plano.melhores.length);
    expect(plano.promissoras).toBeGreaterThan(0);
    const acumulados = plano.melhores.map((r) => r.curva.acumulado);
    expect([...acumulados].sort((a, b) => b - a)).toEqual(acumulados);
    expect(acumulados[0]).toBeGreaterThan(0);
  });

  it('a melhor rota compensa, mesmo começando no vermelho', () => {
    for (const cidade of ['curitiba', 'recife'] as const) {
      const { e, c } = partida(cidade);
      const melhor = planejarRotas(e, c).melhores[0]!;
      expect(melhor.curva.acumulado).toBeGreaterThan(0);
      expect(melhor.curva.semanasAteLucro).not.toBeNull();
      // Nenhum começo deve exigir mais de um trimestre para virar.
      expect(melhor.curva.semanasAteLucro!).toBeLessThanOrEqual(13);
      expect(melhor.previsao.madura.lucro).toBeGreaterThan(0);
    }
  });

  it('filtra por carga', () => {
    const { e, c } = partida();
    const plano = planejarRotas(e, c, { carga: 'granel' });
    expect(plano.melhores.every((r) => r.carga === 'granel')).toBe(true);
    expect(planejarRotas(e, c, { carga: 'seca' }).melhores.every((r) => r.carga === 'seca')).toBe(true);
  });

  it('as contagens seguem o filtro de carga', () => {
    const { e, c } = partida();
    const todas = planejarRotas(e, c);
    const so = planejarRotas(e, c, { carga: 'granel' });
    expect(so.possiveis).toBeLessThan(todas.possiveis);
    expect(so.promissoras).toBeLessThanOrEqual(so.possiveis);
    expect(so.melhores.every((r) => r.carga === 'granel')).toBe(true);
  });

  it('não sugere carga que o implemento não leva', () => {
    const { e, c } = partida();
    expect(planejarRotas(e, c, { carga: 'refrigerada' }).melhores).toHaveLength(0);
  });

  it('respeita o número de linhas pedido', () => {
    const { e, c } = partida();
    expect(planejarRotas(e, c, { quantas: 3 }).melhores).toHaveLength(3);
  });
});

describe('custo do conjunto parado', () => {
  it('é a régua de comparação das rotas', () => {
    const { e, c } = partida();
    const parado = custoParado(e, c);
    expect(parado).toBeGreaterThan(0);
    // A melhor rota, mesmo na primeira semana, perde menos do que o conjunto parado.
    const melhor = planejarRotas(e, c).melhores[0]!;
    expect(melhor.previsao.agora.lucro).toBeGreaterThan(-parado);
  });
});
