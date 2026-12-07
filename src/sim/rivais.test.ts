import { ATAQUE_RIVAL, DISPUTA_CONTRATO } from './balance';
import { aceitarOferta } from './contratos';
import { criarPartida } from './criar';
import { RIVAIS } from './data/rivais';
import { chanceAtaque, mudarDefesa, presenca, processarRivais, rivalMaisForte } from './rivais';
import { Rng } from './rng';
import { atribuirConjunto, conjuntoHipotetico, criarRota, excluirRota, simularRota } from './rotas';
import { avancarSemana } from './turno';
import type { GameState, Resultado } from './tipos';

function ok(r: Resultado): GameState {
  if (!r.ok) throw new Error(r.erro);
  return r.estado;
}
const novo = (semente = 51) => ({ ...criarPartida({ nomeEmpresa: 'Rivais', opcaoInicial: 'curitiba', semente }), caixa: 5_000_000 });
function comRota(semente = 51): GameState {
  const e = ok(criarRota(novo(semente), 'curitiba', 'sao-paulo', 'seca'));
  return ok(atribuirConjunto(e, e.rotas[0]!.id, e.frota[0]!.id));
}
function semanas(e: GameState, n: number) {
  for (let i = 0; i < n; i++) e = avancarSemana(e);
  return e;
}
const atacado = (e: GameState, semanasAtaque = 10): GameState => ({
  ...e,
  ataques: [{ rivalId: 'transvale', rotaId: e.rotas[0]!.id, inicio: e.semana, ate: e.semana + semanasAtaque - 1 }],
});

describe('presença e chance de ataque', () => {
  it('rival é mais forte perto da sede', () => {
    const t = RIVAIS.find((r) => r.id === 'transvale')!;
    expect(presenca(t, 'campinas', 0)).toBeGreaterThan(presenca(t, 'belem', 0));
    expect(rivalMaisForte('porto-alegre', 'caxias-do-sul', 0).id).toBe('rodosul');
    expect(rivalMaisForte('recife', 'natal', 0).id).toBe('atlantico');
  });

  it('rota parada, em trégua ou já atacada não é atacada; contrato reduz a chance', () => {
    const e = semanas(comRota(), 3);
    const rota = e.rotas[0]!;
    const base = chanceAtaque(e, rota);
    expect(base).toBeGreaterThan(0);
    expect(chanceAtaque(e, { ...rota, conjuntos: [] })).toBe(0);
    expect(chanceAtaque(e, { ...rota, protegidaAte: e.semana + 1 })).toBe(0);
    expect(chanceAtaque(atacado(e), rota)).toBe(0);
    const comContrato = { ...e, contratos: [{ ...e.ofertas[0]!, rotaId: rota.id, inicioEm: 0, semanasRestantes: 10 }] };
    expect(chanceAtaque(comContrato, rota)).toBeCloseTo(base * ATAQUE_RIVAL.fatorContrato);
  });
});

describe('efeito do ataque', () => {
  const p = { origemId: 'curitiba', destinoId: 'sao-paulo', carga: 'seca' as const, semana: 10, dificuldade: 'normal' as const, maturidade: 0.8, conjuntos: [conjuntoHipotetico('carreta', 0)] };
  it('tira volume e preço do spot; responder com preço segura volume e derruba mais o preço', () => {
    const normal = simularRota(p);
    const sem = simularRota({ ...p, rivalAtaca: true });
    const com = simularRota({ ...p, rivalAtaca: true, defesaPreco: true });
    expect(sem.demandaSpotT).toBeCloseTo(normal.demandaSpotT * (1 - ATAQUE_RIVAL.quedaVolume));
    expect(com.demandaSpotT).toBeCloseTo(normal.demandaSpotT * (1 - ATAQUE_RIVAL.quedaVolumeDefendida));
    expect(com.receitaSpot / com.spotT).toBeLessThan(sem.receitaSpot / sem.spotT);
  });

  it('sem resposta a rota perde maturidade; com resposta continua ganhando', () => {
    const e = semanas(comRota(), 10);
    const antes = e.rotas[0]!.semanasOperacao;
    const sem = avancarSemana(atacado(e));
    expect(sem.rotas[0]!.semanasOperacao).toBeLessThan(antes);
    const com = avancarSemana(atacado(ok(mudarDefesa(e, e.rotas[0]!.id, true)), 10));
    expect(com.rotas[0]!.semanasOperacao).toBe(antes + 1);
  });
});

describe('ciclo dos ataques', () => {
  it('ataque termina no prazo, dá trégua e avisa', () => {
    let e = atacado(semanas(comRota(), 2), 3);
    e = semanas(e, 3);
    expect(e.ataques).toHaveLength(1);
    e = avancarSemana(e);
    expect(e.ataques).toHaveLength(0);
    expect(e.rotas[0]!.protegidaAte).toBe(e.semana - 1 + ATAQUE_RIVAL.tregua);
    expect(e.noticias.some((n) => n.texto.includes('recuou'))).toBe(true);
  });

  it('com resposta no preço o rival tende a desistir antes', () => {
    let desistencias = 0;
    for (let s = 1; s <= 20; s++) {
      const base = comRota(s);
      const e = semanas(atacado(ok(mudarDefesa(base, base.rotas[0]!.id, true)), 20), 10);
      if (e.noticias.some((n) => n.texto.includes('desistiu'))) desistencias++;
    }
    expect(desistencias).toBeGreaterThan(6); // sem resposta o rival nunca desiste antes do prazo
  });

  it('fechar a rota encerra o ataque', () => {
    const e = atacado(comRota());
    const r = ok(excluirRota({ ...e, rotas: e.rotas.map((x) => ({ ...x, conjuntos: [] })) }, e.rotas[0]!.id));
    expect(r.ataques).toEqual([]);
  });

  it('rotas lucrativas acabam sendo atacadas ao longo de dois anos', () => {
    let atacadas = 0;
    for (let s = 1; s <= 10; s++) if (semanas(comRota(s), 104).noticias.some((n) => n.texto.includes('entrou em'))) atacadas++;
    expect(atacadas).toBeGreaterThan(3);
  });
});

describe('disputa de contratos', () => {
  it('parte das ofertas chega disputada e o rival fecha algumas antes', () => {
    let e = novo(3);
    let disputadas = 0;
    let total = 0;
    let fechadas = 0;
    for (let i = 0; i < 40; i++) {
      for (const o of e.ofertas) if (o.id) total++;
      disputadas += e.ofertas.filter((o) => o.disputadaPor).length;
      const antes = e.noticias.length;
      e = avancarSemana(e);
      fechadas += e.noticias.slice(antes).filter((n) => n.texto.includes('fechou antes')).length;
    }
    expect(disputadas / total).toBeGreaterThan(DISPUTA_CONTRATO.chanceDisputa / 2);
    expect(fechadas).toBeGreaterThan(0);
  });

  it('oferta disputada pode ser aceita normalmente', () => {
    const e = novo(3);
    const o = { ...e.ofertas[0]!, disputadaPor: 'rodosul' };
    const r = ok(aceitarOferta({ ...e, ofertas: [o] }, o.id));
    expect(r.contratos[0]).not.toHaveProperty('disputadaPor');
  });

  it('contrato que termina pode virar oferta de renovação', () => {
    let renovou = 0;
    for (let s = 1; s <= 10; s++) {
      let e = novo(s);
      e = ok(aceitarOferta(e, e.ofertas[0]!.id));
      e = { ...e, contratos: e.contratos.map((c) => ({ ...c, semanasRestantes: 1 })) };
      e = avancarSemana(e);
      if (e.ofertas.some((o) => o.renovacao)) renovou++;
    }
    expect(renovou).toBeGreaterThan(3);
  });

  it('é determinístico', () => {
    const a = new Rng(9);
    const b = new Rng(9);
    const e1 = atacado(comRota());
    const e2 = atacado(comRota());
    processarRivais(e1, a);
    processarRivais(e2, b);
    expect(e1).toEqual(e2);
  });
});
