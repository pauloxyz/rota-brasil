import { CHUVA, DIESEL, FILIAIS, GREVE, SOBREPESO } from './balance';
import { criarPartida } from './criar';
import { chanceAssalto, chanceQuebra, fatorCapacidadeEventos, processarEventosGlobais } from './eventos';
import { abrirFilial, custoSemanalFiliais, fecharFilial } from './filiais';
import { custoRevisao, montarConjuntos, revisar, tetoCondicao } from './frota';
import { Rng } from './rng';
import { atribuirConjunto, conjuntoHipotetico, contextoRota, criarRota, mudarSobrepeso, preverRota, preverRotaExistente } from './rotas';
import { mudarJornada } from './pessoas';
import { avancarSemana } from './turno';
import type { GameState, Resultado } from './tipos';

function ok(r: Resultado): GameState {
  if (!r.ok) throw new Error(r.erro);
  return r.estado;
}
const novo = (semente = 31) => criarPartida({ nomeEmpresa: 'Eventos', opcaoInicial: 'curitiba', semente });
function comRota(semente = 31): GameState {
  const e = ok(criarRota(novo(semente), 'curitiba', 'sao-paulo', 'seca'));
  return ok(atribuirConjunto(e, e.rotas[0]!.id, e.frota[0]!.id));
}
function semanas(e: GameState, n: number) {
  for (let i = 0; i < n; i++) e = avancarSemana(e);
  return e;
}
const todos = (e: GameState) => e.historico.flatMap((h) => h.lancamentos);

describe('diesel', () => {
  it('oscila dentro dos limites e volta para perto do preço-base', () => {
    const e: GameState = { ...novo(), eventos: [] };
    const rng = new Rng(5);
    let soma = 0;
    const precos: number[] = [];
    for (let i = 0; i < 520; i++) {
      processarEventosGlobais(e, rng, () => {});
      e.semana += 1;
      precos.push(e.diesel);
      soma += e.diesel;
    }
    expect(Math.min(...precos)).toBeGreaterThanOrEqual(DIESEL.minimo);
    expect(Math.max(...precos)).toBeLessThanOrEqual(DIESEL.maximo);
    expect(Math.max(...precos) - Math.min(...precos)).toBeGreaterThan(0.3);
    expect(soma / 520).toBeGreaterThan(DIESEL.precoBase * 0.9);
    expect(soma / 520).toBeLessThan(DIESEL.precoBase * 1.2);
  });
});

describe('eventos globais', () => {
  it('greve aparece em horizonte longo e derruba a capacidade', () => {
    const e: GameState = { ...novo(), eventos: [] };
    const rng = new Rng(77);
    let semanasDeGreve = 0;
    for (let i = 0; i < 1040; i++) {
      processarEventosGlobais(e, rng, () => {});
      if (e.eventos.some((ev) => ev.tipo === 'greve')) {
        semanasDeGreve += 1;
        expect(fatorCapacidadeEventos(e, { origemId: 'curitiba', destinoId: 'sao-paulo' })).toBeLessThanOrEqual(GREVE.capacidade);
      }
      e.semana += 1;
    }
    expect(semanasDeGreve).toBeGreaterThan(0);
    expect(semanasDeGreve).toBeLessThan(40);
  });

  it('chuva no Sudeste é mais comum no verão', () => {
    const e: GameState = { ...novo(), eventos: [] };
    const rng = new Rng(3);
    let verao = 0;
    let inverno = 0;
    for (let i = 0; i < 52 * 30; i++) {
      processarEventosGlobais(e, rng, () => {});
      const chuva = e.eventos.some((ev) => ev.tipo === 'chuva' && ev.regiao === 'Sudeste' && ev.ate >= e.semana);
      const mes = Math.floor(((e.semana % 52) * 12) / 52);
      if (chuva && CHUVA.meses.Sudeste.includes(mes)) verao += 1;
      if (chuva && [5, 6, 7].includes(mes)) inverno += 1;
      e.semana += 1;
    }
    expect(verao).toBeGreaterThan(inverno * 2);
  });
});

describe('desgaste, quebra e revisão', () => {
  it('rodar gasta a condição e aumenta a chance de quebra', () => {
    let e = comRota();
    const antes = chanceQuebra(montarConjuntos(e.frota).conjuntos[0]!);
    e = semanas(e, 20);
    const depois = chanceQuebra(montarConjuntos(e.frota).conjuntos[0]!);
    expect(depois).toBeGreaterThan(antes);
  });

  it('revisão devolve a condição ao teto da idade, cobra e não repete', () => {
    let e = novo();
    const v = e.frota[0]!;
    const caixa = e.caixa;
    e = ok(revisar(e, v.id));
    expect(e.frota[0]!.condicao).toBeCloseTo(tetoCondicao(v, e.semana), 6);
    expect(e.frota[0]!.condicao).toBeLessThan(1);
    expect(e.caixa).toBe(caixa - custoRevisao(v));
    expect(revisar(e, v.id).ok).toBe(false);
  });

  it('caminhão gasto quebra e gera notícia', () => {
    let e = comRota(9);
    e = { ...e, frota: e.frota.map((v) => ({ ...v, condicao: 0.2 })) };
    e = semanas(e, 40); // ~21% por semana: em 40 semanas, quebrar é praticamente certo
    expect(todos(e).some((l) => l.categoria === 'quebra')).toBe(true);
    expect(e.noticias.some((n) => n.texto.includes('quebr'))).toBe(true);
  });
});

describe('assalto, sobrepeso e fiscalização', () => {
  it('assalto é mais provável no Sudeste e com carga seca', () => {
    expect(chanceAssalto({ origemId: 'sao-paulo', destinoId: 'rio-de-janeiro', carga: 'seca' })).toBeGreaterThan(
      chanceAssalto({ origemId: 'porto-alegre', destinoId: 'chapeco', carga: 'refrigerada' }),
    );
  });

  it('sobrepeso leva mais carga, mas a previsão cobra o risco de multa', () => {
    const base = { origemId: 'curitiba', destinoId: 'sao-paulo', carga: 'seca' as const, semana: 20, dificuldade: 'normal' as const, maturidade: 1, conjuntos: [conjuntoHipotetico('carreta', 20)] };
    const normal = preverRota(base).madura;
    const pesado = preverRota({ ...base, sobrepeso: true }).madura;
    expect(pesado.sim.capacidadeT / normal.sim.capacidadeT).toBeCloseTo(1 + SOBREPESO.cargaExtra, 6);
    expect(pesado.riscos).toBeGreaterThan(normal.riscos);
  });

  it('jornada irregular e sobrepeso geram multas ao longo do ano', () => {
    let e = comRota(12);
    e = ok(mudarSobrepeso(e, e.rotas[0]!.id, true));
    e = ok(mudarJornada(e, e.rotas[0]!.id, 'irregular'));
    e = semanas(e, 52);
    expect(todos(e).some((l) => l.categoria === 'multa-peso')).toBe(true);
    expect(todos(e).some((l) => l.categoria === 'multa-jornada')).toBe(true);
  });

  it('previsão de rota irregular mostra risco maior que a padrão', () => {
    const e = comRota();
    const rota = e.rotas[0]!;
    const padrao = preverRotaExistente(e, rota).agora.riscos;
    const irregular = preverRotaExistente(e, { ...rota, jornada: 'irregular' }, undefined, 'irregular').agora.riscos;
    expect(irregular).toBeGreaterThan(padrao);
  });
});

describe('filiais', () => {
  it('abrir cobra, aumenta o custo semanal e libera rotas novas', () => {
    let e = novo();
    expect(criarRota(e, 'recife', 'fortaleza', 'seca').ok).toBe(false);
    const caixa = e.caixa;
    const custo0 = custoSemanalFiliais(e);
    e = ok(abrirFilial(e, 'recife'));
    expect(e.caixa).toBe(caixa - FILIAIS.custoAbertura);
    expect(custoSemanalFiliais(e)).toBe(custo0 + FILIAIS.custoSemanal);
    expect(criarRota(e, 'recife', 'fortaleza', 'seca').ok).toBe(true);
    expect(abrirFilial(e, 'recife').ok).toBe(false);
  });

  it('filial no destino melhora o frete de retorno', () => {
    let e = { ...novo(), caixa: 1e6 };
    const sem = contextoRota(e, 'curitiba', 'belo-horizonte').bonusRetorno;
    e = ok(abrirFilial(e, 'belo-horizonte'));
    expect(contextoRota(e, 'curitiba', 'belo-horizonte').bonusRetorno).toBeGreaterThan(sem);
  });

  it('a sede não fecha; filial fecha com custo', () => {
    let e = { ...novo(), caixa: 1e6 };
    expect(fecharFilial(e, 'curitiba').ok).toBe(false);
    e = ok(abrirFilial(e, 'recife'));
    const caixa = e.caixa;
    e = ok(fecharFilial(e, 'recife'));
    expect(e.caixa).toBe(caixa - FILIAIS.custoEncerramento);
    expect(e.filiais).toHaveLength(1);
  });

  it('o turno cobra sede e filiais', () => {
    const e = avancarSemana(novo());
    expect(e.historico[0]!.lancamentos.find((l) => l.categoria === 'filiais')!.valor).toBe(-FILIAIS.custoSemanalSede);
  });
});
