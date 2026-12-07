import { ATAQUE_RIVAL, CONTRATO_INICIAL, HISTORICO } from './balance';
import { RIVAIS } from './data/rivais';
import { aceitarOferta } from './contratos';
import { criarPartida } from './criar';
import { comprarVeiculo, montarConjuntos, venderVeiculo } from './frota';
import { demandaMercado, fatorSazonal, maturidade, origemGera } from './mercado';
import { atribuirConjunto, conjuntoHipotetico, criarRota, excluirRota, panoramaRotas, preverRota, preverRotaExistente, rotaDoCavalo, simularRota, validarNovaRota } from './rotas';
import { serializar } from './save';
import { avancarSemana } from './turno';
import type { GameState, Resultado } from './tipos';

function ok<T>(r: Resultado<T>): T {
  if (!r.ok) throw new Error(r.erro);
  return r.estado;
}
const novo = (filial: 'curitiba' | 'rio-verde' | 'sao-paulo' | 'recife' = 'curitiba') =>
  criarPartida({ nomeEmpresa: 'Rotas Teste', opcaoInicial: filial, semente: 11 });
function semanas(e: GameState, n: number) {
  for (let i = 0; i < n; i++) e = avancarSemana(e);
  return e;
}
function comRota(origem = 'curitiba', destino = 'sao-paulo', carga: 'seca' | 'granel' | 'refrigerada' = 'seca') {
  let e = novo();
  e = ok(criarRota(e, origem, destino, carga));
  const cavalo = montarConjuntos(e.frota).conjuntos[0]!.cavalo.id;
  return ok(atribuirConjunto(e, e.rotas.at(-1)!.id, cavalo));
}

describe('mercado', () => {
  it('safra de soja em março supera a entressafra de outubro', () => {
    expect(fatorSazonal('granel', 10)).toBeGreaterThan(1.3);
    expect(fatorSazonal('granel', 41)).toBeLessThan(0.8);
  });
  it('fim de ano e Páscoa aumentam a carga seca', () => {
    expect(fatorSazonal('seca', 49)).toBeGreaterThan(fatorSazonal('seca', 20));
    expect(fatorSazonal('seca', 11)).toBeGreaterThan(fatorSazonal('seca', 15));
  });
  it('só gera carga onde o perfil permite', () => {
    expect(origemGera('rio-verde', 'granel')).toBe(true);
    expect(origemGera('santos', 'granel')).toBe(false);
    expect(demandaMercado('santos', 'sao-paulo', 'granel', 0, 'normal')).toBe(0);
  });
  it('maturidade cresce de 0 a 1', () => {
    expect(maturidade(0)).toBe(0);
    expect(maturidade(12)).toBeGreaterThan(0.6);
    expect(maturidade(100)).toBeGreaterThan(0.99);
  });
});

describe('simulação de rota', () => {
  const base = { origemId: 'rio-verde', destinoId: 'santos', carga: 'granel' as const, semana: 10, dificuldade: 'normal' as const, maturidade: 1 };

  it('sem conjunto não transporta e contrato vira multa integral', () => {
    const s = simularRota({ ...base, conjuntos: [], contratoT: 100, precoContrato: 200, multaPorT: 60 });
    expect(s.capacidadeT).toBe(0);
    expect(s.multa).toBe(6000);
    expect(s.contribuicao).toBe(-6000);
  });

  it('contrato tem prioridade sobre o spot e a capacidade limita', () => {
    const conj = [conjuntoHipotetico('carreta', 10)];
    const s = simularRota({ ...base, conjuntos: conj, contratoT: 1000, precoContrato: 200, multaPorT: 60 });
    expect(s.contratoT).toBeCloseTo(s.capacidadeT, 6);
    expect(s.spotT).toBe(0);
    expect(s.contratoFaltaT).toBeGreaterThan(0);
  });

  it('rodotrem volta vazio; carreta traz frete de retorno', () => {
    expect(simularRota({ ...base, conjuntos: [conjuntoHipotetico('rodotrem', 10)] }).receitaRetorno).toBe(0);
    expect(simularRota({ ...base, conjuntos: [conjuntoHipotetico('carreta', 10)] }).receitaRetorno).toBeGreaterThan(0);
  });

  it('previsão: madura ≥ agora e o ataque rival derruba o lucro', () => {
    const p = preverRota({ ...base, maturidade: 0, conjuntos: [conjuntoHipotetico('bitrem', 10), conjuntoHipotetico('bitrem', 10)] });
    expect(p.madura.sim.demandaSpotT).toBeGreaterThan(p.agora.sim.demandaSpotT);
    expect(p.ataque.lucro).toBeLessThan(p.agora.lucro);
    expect(p.ataque.sim.demandaSpotT).toBeCloseTo(p.agora.sim.demandaSpotT * (1 - ATAQUE_RIVAL.quedaVolume), 6);
    expect(p.agora.fixos.motoristas).toBeGreaterThan(0);
    expect(p.agora.fixos.depreciacao).toBeGreaterThan(0);
  });

  it('rota madura não transporta menos que a rota nova', () => {
    const p = preverRota({ origemId: 'curitiba', destinoId: 'sao-paulo', carga: 'seca', semana: 20, dificuldade: 'normal', maturidade: 0, conjuntos: [conjuntoHipotetico('carreta', 20)] });
    expect(p.madura.sim.capacidadeT).toBeCloseTo(p.agora.sim.capacidadeT, 6);
    expect(p.madura.sim.spotT).toBeGreaterThanOrEqual(p.agora.sim.spotT);
  });

  it('rota madura e boa dá lucro depois dos custos fixos', () => {
    const p = preverRota({ origemId: 'curitiba', destinoId: 'sao-paulo', carga: 'seca', semana: 20, dificuldade: 'normal', maturidade: 1, conjuntos: [conjuntoHipotetico('carreta', 20)] });
    expect(p.madura.margem).toBeGreaterThan(0.05);
    expect(p.madura.margem).toBeLessThan(0.25);
  });
});

describe('ações de rota', () => {
  it('valida a nova rota', () => {
    const e = novo();
    expect(criarRota(e, 'curitiba', 'curitiba', 'seca').ok).toBe(false);
    expect(criarRota(e, 'santos', 'sao-paulo', 'seca').ok).toBe(false); // perto demais
    expect(criarRota(e, 'recife', 'fortaleza', 'seca').ok).toBe(false); // longe de filial
    expect(criarRota(e, 'curitiba', 'sao-paulo', 'granel').ok).toBe(false); // Curitiba não gera granel
    const e2 = ok(criarRota(e, 'curitiba', 'sao-paulo', 'seca'));
    expect(criarRota(e2, 'curitiba', 'sao-paulo', 'seca').ok).toBe(false); // duplicada
    expect(criarRota(e, 'belem', 'curitiba', 'seca').ok).toBe(true); // destino perto da filial basta
    expect(validarNovaRota(e, 'curitiba', '', 'seca')).toBe('Escolha a origem e o destino.'); // regressão: não lança
  });

  it('não atribui implemento incompatível', () => {
    let e = novo('rio-verde');
    e = { ...e, caixa: 1e7 };
    e = ok(venderVeiculo(e, e.frota[1]!.id)); // vende a carreta
    e = ok(comprarVeiculo(e, 'rodotrem', { tipo: 'avista' }));
    const r = ok(criarRota(e, 'goiania', 'sao-paulo', 'seca'));
    expect(atribuirConjunto(r, r.rotas.at(-1)!.id, r.frota[0]!.id).ok).toBe(false);
  });

  it('vender o veículo tira o conjunto da rota', () => {
    let e = comRota();
    expect(e.rotas[0]!.conjuntos).toHaveLength(1);
    e = ok(venderVeiculo(e, e.frota[1]!.id));
    expect(e.rotas[0]!.conjuntos).toHaveLength(0);
  });

  it('não exclui rota com contrato ativo', () => {
    let e = novo();
    expect(e.ofertas.length).toBeGreaterThan(0);
    e = ok(aceitarOferta(e, e.ofertas[0]!.id));
    expect(excluirRota(e, e.rotas[0]!.id).ok).toBe(false);
  });
});

describe('turno com rotas', () => {
  it('gera receita por rota, roda km e amadurece', () => {
    let e = comRota();
    const km0 = e.frota[0]!.km;
    e = avancarSemana(e);
    const l = e.historico.at(-1)!.lancamentos;
    const receita = l.find((x) => x.categoria === 'receita-frete');
    expect(receita?.rotaId).toBe(e.rotas[0]!.id);
    expect(receita!.valor).toBeGreaterThan(0);
    expect(l.find((x) => x.categoria === 'diesel')!.valor).toBeLessThan(0);
    expect(e.frota[0]!.km).toBeGreaterThan(km0);
    expect(e.rotas[0]!.semanasOperacao).toBe(1);
    expect(e.rotas[0]!.ultima!.receita).toBeGreaterThan(0);
  });

  it('rota parada perde maturidade', () => {
    let e = semanas(comRota(), 10);
    const antes = e.rotas[0]!.semanasOperacao;
    e = { ...e, rotas: e.rotas.map((r) => ({ ...r, conjuntos: [] })) };
    e = avancarSemana(e);
    expect(e.rotas[0]!.semanasOperacao).toBeLessThan(antes);
  });

  it('a previsão acompanha o resultado médio do turno', () => {
    let e = comRota();
    e = semanas(e, 30); // amadurece
    const previsto = preverRotaExistente(e, e.rotas[0]!).agora.sim.receita;
    let soma = 0;
    for (let i = 0; i < 8; i++) {
      e = avancarSemana(e);
      soma += e.rotas[0]!.ultima!.receita;
    }
    expect(soma / 8 / previsto).toBeGreaterThan(0.85);
    expect(soma / 8 / previsto).toBeLessThan(1.15);
  });

  it('contrato: entrega, multa sem caminhão e termina no prazo', () => {
    let e = novo();
    const oferta = e.ofertas[0]!;
    e = ok(aceitarOferta(e, oferta.id));
    e = avancarSemana(e); // sem conjunto na rota
    expect(e.historico.at(-1)!.lancamentos.some((l) => l.categoria === 'multa-contratual')).toBe(true);
    e = semanas(e, oferta.duracaoSemanas);
    expect(e.contratos).toHaveLength(0);
  });

  it('ofertas são dimensionadas pela frota: empresa de 1 caminhão não recebe contrato gigante', () => {
    let e = novo();
    for (let i = 0; i < 40; i++) e = avancarSemana(e);
    const todas = e.ofertas;
    expect(todas.length).toBeGreaterThan(0);
    for (const o of todas) expect(o.toneladasSemana).toBeLessThanOrEqual(130);
  });

  it('novas ofertas chegam periodicamente e expiram', () => {
    let e = novo();
    const primeiras = e.ofertas.map((o) => o.id);
    e = semanas(e, CONTRATO_INICIAL.validadeSemanas + 1);
    expect(e.ofertas.some((o) => primeiras.includes(o.id))).toBe(false);
    expect(e.ofertas.length).toBeGreaterThan(0);
  });

  it('histórico antigo é compactado (sem detalhe por rota)', () => {
    const e = semanas(comRota(), HISTORICO.semanasDetalhadas + 5);
    expect(e.historico[0]!.lancamentos.some((l) => l.rotaId)).toBe(false);
    expect(e.historico.at(-1)!.lancamentos.some((l) => l.rotaId)).toBe(true);
  });

  it('é determinístico pela semente', () => {
    expect(serializar(semanas(comRota(), 40), new Date(0))).toBe(serializar(semanas(comRota(), 40), new Date(0)));
  });
});

describe('contrato de partida', () => {
  it('toda empresa nova recebe uma oferta na sede que cabe em um conjunto', () => {
    for (const opcao of ['curitiba', 'sao-paulo'] as const) {
      const e = criarPartida({ nomeEmpresa: 'Partida', opcaoInicial: opcao, semente: 9 });
      const o = e.ofertas[0]!;
      expect(o.origemId).toBe(e.filiais[0]!.cidadeId);
      expect(o.duracaoSemanas).toBe(CONTRATO_INICIAL.duracaoSemanas);
      expect(o.expiraEm).toBe(CONTRATO_INICIAL.validadeSemanas);
      const r = ok(aceitarOferta(e, o.id));
      const rota = r.rotas.find((x) => x.id === r.contratos[0]!.rotaId)!;
      const c = montarConjuntos(r.frota).conjuntos[0]!;
      const comConjunto = ok(atribuirConjunto(r, rota.id, c.cavalo.id));
      const depois = avancarSemana(comConjunto);
      expect(depois.rotas.find((x) => x.id === rota.id)!.ultima!.contratoFaltaT).toBe(0);
    }
  });
});

describe('panorama das rotas', () => {
  it('uma linha por rota aberta, com conjuntos, maturidade e previsão da semana', () => {
    const e = semanas(comRota(), 10);
    const p = panoramaRotas(e);
    expect(p.linhas).toHaveLength(1);
    const l = p.linhas[0]!;
    expect(l.rota.id).toBe(e.rotas[0]!.id);
    expect(l.conjuntos).toBe(1);
    expect(l.parada).toBe(false);
    expect(l.distanciaKm).toBeGreaterThan(0);
    expect(l.maturidade).toBeCloseTo(maturidade(e.rotas[0]!.semanasOperacao));
    expect(l.receita).toBeGreaterThan(0);
    expect(l.margem).toBeCloseTo(l.lucro / l.receita);
  });

  it('a soma da carteira é a soma das linhas, e a margem usa a receita total', () => {
    let e = comRota();
    e = { ...e, caixa: e.caixa + 2_000_000 }; // caixa de teste: o foco é a soma, não o financiamento
    for (const tipo of ['cavalo', 'carreta'] as const) e = ok(comprarVeiculo(e, tipo, { tipo: 'avista' }));
    e = ok(criarRota(e, 'curitiba', 'joinville', 'seca'));
    const novoConjunto = montarConjuntos(e.frota).conjuntos.find((c) => !rotaDoCavalo(e).has(c.cavalo.id))!;
    e = ok(atribuirConjunto(e, e.rotas.at(-1)!.id, novoConjunto.cavalo.id));
    e = semanas(e, 3);
    const p = panoramaRotas(e);
    expect(p.linhas).toHaveLength(2);
    expect(p.linhas.every((l) => l.receita > 0)).toBe(true);
    expect(p.receita).toBeCloseTo(p.linhas.reduce((t, l) => t + l.receita, 0));
    expect(p.lucro).toBeCloseTo(p.linhas.reduce((t, l) => t + l.lucro, 0));
    expect(p.margem).toBeCloseTo(p.lucro / p.receita);
  });

  it('rota sem conjunto entra como parada, sem receita, e não conta como prejuízo da operação', () => {
    const e = ok(criarRota(novo(), 'curitiba', 'sao-paulo', 'seca'));
    const l = panoramaRotas(e).linhas[0]!;
    expect(l.parada).toBe(true);
    expect(l.conjuntos).toBe(0);
    expect(l.receita).toBe(0);
    expect(l.margem).toBe(0);
  });

  it('marca contrato e ataque de rival na linha', () => {
    let e = novo();
    const oferta = e.ofertas[0]!;
    e = ok(aceitarOferta(e, oferta.id));
    const rota = e.rotas.at(-1)!;
    e = ok(atribuirConjunto(e, rota.id, montarConjuntos(e.frota).conjuntos[0]!.cavalo.id));
    e = { ...e, ataques: [{ rotaId: rota.id, rivalId: RIVAIS[0]!.id, inicio: e.semana, ate: e.semana + 5 }] };
    const l = panoramaRotas(e).linhas.find((x) => x.rota.id === rota.id)!;
    expect(l.comContrato).toBe(true);
    expect(l.atacada).toBe(true);
  });

  it('conta as rotas no prejuízo e soma só o que elas perdem', () => {
    const e = semanas(comRota('curitiba', 'belem', 'seca'), 1);
    const p = panoramaRotas(e);
    const perdendo = p.linhas.filter((l) => l.lucro < 0);
    expect(p.rotasNoPrejuizo).toBe(perdendo.length);
    expect(p.prejuizo).toBeCloseTo(perdendo.reduce((t, l) => t + l.lucro, 0));
  });
});
