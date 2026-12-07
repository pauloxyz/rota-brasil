import { describe, expect, it } from 'vitest';
import { PLANEJADOR } from './balance';
import { criarPartida } from './criar';
import { comprarVeiculo, montarConjuntos } from './frota';
import { compararTrechos, curvaRota, custoParado, distribuirOciosos, planejarFrota, planejarRotas, trocarTrecho } from './planejador';
import { atribuirConjunto, contextoRota, criarRota } from './rotas';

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

describe('distribuir os conjuntos ociosos', () => {
  function frota(conjuntos: number, caixa = 1_500_000) {
    const e = criarPartida({ nomeEmpresa: 'Frota Ociosa', opcaoInicial: 'curitiba', semente: 7, inicio: { caixa, conjuntos, frotaNova: true } });
    return e;
  }

  it('dá uma rota diferente para cada conjunto ocioso', () => {
    const e = frota(4);
    const plano = planejarFrota(e);
    expect(plano.ociosos).toHaveLength(4);
    expect(plano.alocacoes).toHaveLength(4);
    expect(plano.semRota).toHaveLength(0);
    const chaves = plano.alocacoes.map((a) => `${a.rota.origemId}|${a.rota.destinoId}|${a.rota.carga}`);
    expect(new Set(chaves).size).toBe(4);
    expect(new Set(plano.alocacoes.map((a) => a.conjunto.cavalo.id)).size).toBe(4);
    // Cada conjunto fica com a melhor rota que sobrou, então a soma é positiva e grande.
    expect(plano.acumulado).toBeGreaterThan(0);
  });

  it('aplica o plano: todo conjunto ocioso acaba rodando', () => {
    const e = frota(3);
    const plano = planejarFrota(e);
    const r = distribuirOciosos(e);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.estado.rotas).toHaveLength(plano.alocacoes.length);
    const rodando = new Set(r.estado.rotas.flatMap((x) => x.conjuntos));
    for (const a of plano.alocacoes) expect(rodando.has(a.conjunto.cavalo.id)).toBe(true);
    expect(planejarFrota(r.estado).ociosos).toHaveLength(0);
  });

  it('com caixa curto, ainda põe o caminhão na rua: a garagem custa mais que a rampa', () => {
    const e = frota(6, 50_000);
    const plano = planejarFrota(e);
    expect(plano.ociosos).toHaveLength(6);
    expect(plano.alocacoes).toHaveLength(6);
    expect(plano.semRota).toHaveLength(0);
    // O buraco somado das rampas é uma fração do que custaria deixar os seis parados.
    const horizonte = plano.alocacoes[0]!.rota.curva.horizonteSemanas;
    expect(-plano.buraco).toBeLessThan(plano.custoParados * horizonte);
    expect(plano.acumulado).toBeGreaterThan(-plano.custoParados * horizonte);
  });

  it('deixa de fora o conjunto cuja melhor rota rende menos que a garagem', () => {
    const e = frota(3);
    const parado = custoParado(e, montarConjuntos(e.frota).conjuntos[0]!);
    const plano = planejarFrota(e);
    for (const a of plano.alocacoes) {
      expect(a.rota.curva.acumulado).toBeGreaterThan(-parado * a.rota.curva.horizonteSemanas);
    }
    expect(plano.semRota.length + plano.alocacoes.length).toBe(plano.ociosos.length);
  });

  it('é determinístico e recusa quando não há ocioso', () => {
    const a = planejarFrota(frota(3));
    const b = planejarFrota(frota(3));
    expect(a.alocacoes.map((x) => x.rota.origemId)).toEqual(b.alocacoes.map((x) => x.rota.origemId));
    const cheio = distribuirOciosos(frota(2));
    expect(cheio.ok).toBe(true);
    if (!cheio.ok) return;
    expect(distribuirOciosos(cheio.estado)).toEqual({ ok: false, erro: 'Nenhum conjunto ocioso para distribuir.' });
  });
});

describe('trocar de trecho', () => {
  /** Abre uma rota qualquer com o conjunto inicial. */
  function comRota(origem: string, destino: string) {
    const { e, c } = partida();
    const criada = criarRota(e, origem, destino, 'seca');
    if (!criada.ok) throw new Error(criada.erro);
    const posta = atribuirConjunto(criada.estado, criada.estado.rotas.at(-1)!.id, c.cavalo.id);
    if (!posta.ok) throw new Error(posta.erro);
    return { e: posta.estado, rota: posta.estado.rotas.at(-1)! };
  }

  it('a rota aberta entra com a maturidade que já tem', () => {
    const { e, rota } = comRota('curitiba', 'joinville');
    const nova = compararTrechos(e, rota)!;
    const madura = compararTrechos({ ...e, rotas: e.rotas.map((r) => ({ ...r, semanasOperacao: 60 })) }, { ...rota, semanasOperacao: 60 })!;
    expect(madura.atual.acumulado).toBeGreaterThan(nova.atual.acumulado);
    // Madura, a rota passa a ganhar da alternativa que começa do zero.
    expect(madura.ganho).toBeLessThan(nova.ganho);
  });

  it('aponta a troca quando o trecho aberto é ruim', () => {
    const { e, rota } = comRota('curitiba', 'belem');
    const alt = compararTrechos(e, rota)!;
    expect(alt.melhores.length).toBeGreaterThan(0);
    expect(alt.ganho).toBeGreaterThan(0);
    expect(alt.melhores[0]!.curva.acumulado).toBeGreaterThan(alt.atual.acumulado);
  });

  it('troca leva os conjuntos para a rota nova e fecha a antiga', () => {
    const { e, rota } = comRota('curitiba', 'belem');
    const alvo = compararTrechos(e, rota)!.melhores[0]!;
    const r = trocarTrecho(e, rota.id, alvo.origemId, alvo.destinoId, alvo.carga);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.estado.rotas).toHaveLength(1);
    expect(r.estado.rotas[0]!.origemId).toBe(alvo.origemId);
    expect(r.estado.rotas[0]!.destinoId).toBe(alvo.destinoId);
    expect(r.estado.rotas[0]!.conjuntos).toEqual(rota.conjuntos);
    expect(r.estado.rotas[0]!.semanasOperacao).toBe(0);
  });

  it('não compara rota sem conjunto nem rota com contrato', () => {
    const { e, rota } = comRota('curitiba', 'joinville');
    const parada = { ...e, rotas: e.rotas.map((r) => ({ ...r, conjuntos: [] })) };
    expect(compararTrechos(parada, { ...rota, conjuntos: [] })).toBeNull();
    const contrato = {
      id: 'c1', rotaId: rota.id, cliente: 'Cliente', toneladasSemana: 10, precoTonelada: 100,
      multaPorTonelada: 30, semanasRestantes: 10, renovavel: false,
    };
    expect(compararTrechos({ ...e, contratos: [contrato as never] }, rota)).toBeNull();
  });
});

describe('trocar de trecho: casos de borda', () => {
  function comRota(origem: string, destino: string, carga: 'seca' | 'granel' = 'seca') {
    const { e, c } = partida();
    const criada = criarRota(e, origem, destino, carga);
    if (!criada.ok) throw new Error(criada.erro);
    const posta = atribuirConjunto(criada.estado, criada.estado.rotas.at(-1)!.id, c.cavalo.id);
    if (!posta.ok) throw new Error(posta.erro);
    return { e: posta.estado, rota: posta.estado.rotas.at(-1)! };
  }

  it('o ataque de um rival pesa só pelas semanas que ainda faltam dele', () => {
    const { e, rota } = comRota('curitiba', 'joinville');
    const semAtaque = compararTrechos(e, rota)!;
    const curto = { ...e, ataques: [{ rivalId: 'tln', rotaId: rota.id, inicio: e.semana, ate: e.semana }] };
    const longo = { ...e, ataques: [{ rivalId: 'tln', rotaId: rota.id, inicio: e.semana, ate: e.semana + 25 }] };
    const a = compararTrechos(curto, rota)!.atual.acumulado;
    const b = compararTrechos(longo, rota)!.atual.acumulado;
    expect(a).toBeLessThan(semAtaque.atual.acumulado);
    expect(b).toBeLessThan(a);
    // Um ataque de uma semana custa uma fração do que custaria o horizonte inteiro.
    expect(semAtaque.atual.acumulado - a).toBeLessThan((semAtaque.atual.acumulado - b) / 5);
  });

  it('só oferece trecho que todos os conjuntos da rota levam, e recusa a troca impossível', () => {
    let { e, rota } = comRota('londrina', 'santos', 'granel');
    // Um segundo conjunto, de rodotrem, que só leva granel.
    for (const t of ['cavalo', 'rodotrem'] as const) {
      const r = comprarVeiculo({ ...e, caixa: 5_000_000 }, t, { tipo: 'avista' });
      if (!r.ok) throw new Error(r.erro);
      e = r.estado;
    }
    const rodotrem = montarConjuntos(e.frota).conjuntos.find((c) => c.implemento.tipo === 'rodotrem')!;
    const posta = atribuirConjunto(e, rota.id, rodotrem.cavalo.id);
    if (!posta.ok) throw new Error(posta.erro);
    e = posta.estado;
    rota = e.rotas.find((r) => r.id === rota.id)!;

    const alt = compararTrechos(e, rota)!;
    expect(alt.melhores.length).toBeGreaterThan(0);
    for (const m of alt.melhores) expect(m.carga).toBe('granel');

    // E a troca para uma carga que o rodotrem não leva é recusada sem mexer no estado.
    const r = trocarTrecho(e, rota.id, 'curitiba', 'joinville', 'seca');
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.erro).toMatch(/não leva esta carga/);
    expect(e.rotas).toHaveLength(1);
  });
});
