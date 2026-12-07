import { ARRENDAMENTO, FINANCIAMENTO, IPVA, VEICULOS } from './balance';
import { criarPartida } from './criar';
import { cotarArrendamento, cotarFinanciamento, folgaArrendamento } from './financas-calc';
import { acoplar, comprarConjunto, comprarVeiculo, saidaCompra, desacoplar, devolverArrendado, montarConjuntos, precoRevenda, valorMercado, venderVeiculo } from './frota';
import { avancarSemana, resultadoDaSemana } from './turno';
import type { GameState, Resultado } from './tipos';

const novo = () => criarPartida({ nomeEmpresa: 'Frota Teste', opcaoInicial: 'curitiba', semente: 3 });
function ok(r: Resultado): GameState {
  if (!r.ok) throw new Error(r.erro);
  return r.estado;
}
function semanas(e: GameState, n: number): GameState {
  for (let i = 0; i < n; i++) e = avancarSemana(e);
  return e;
}

describe('frota inicial', () => {
  it('começa com um conjunto usado e quitado', () => {
    const e = novo();
    const { conjuntos, avulsos } = montarConjuntos(e.frota);
    expect(conjuntos).toHaveLength(1);
    expect(avulsos).toHaveLength(0);
    expect(conjuntos[0]!.cavalo.aquisicao.tipo).toBe('proprio');
    expect(conjuntos[0]!.cavalo.km).toBeGreaterThan(0);
    expect(conjuntos[0]!.cavalo.condicao).toBeLessThan(1);
  });
});

describe('valor de mercado', () => {
  it('cai com idade e km, e a revenda tem deságio', () => {
    const e = novo();
    const v = e.frota[0]!;
    expect(valorMercado(v, e.semana + 52)).toBeLessThan(valorMercado(v, e.semana));
    expect(valorMercado({ ...v, km: v.km + 200_000 }, e.semana)).toBeLessThan(valorMercado(v, e.semana));
    expect(precoRevenda(v, e.semana)).toBeLessThan(valorMercado(v, e.semana));
  });
});

describe('compra', () => {
  it('à vista debita o preço e acopla ao par livre', () => {
    let e = novo();
    const caixa = e.caixa;
    e = ok(comprarVeiculo(e, 'bitrem', { tipo: 'avista' }));
    expect(e.caixa).toBe(caixa - VEICULOS.bitrem.precoNovo);
    expect(montarConjuntos(e.frota).avulsos.map((v) => v.tipo)).toEqual(['bitrem']);
    e = ok(comprarVeiculo(e, 'cavalo', { tipo: 'arrendamento' }));
    expect(montarConjuntos(e.frota).conjuntos).toHaveLength(2);
  });

  it('recusa compra sem caixa e não altera o estado original', () => {
    const e = novo();
    const r = comprarVeiculo(e, 'cavalo', { tipo: 'avista' });
    expect(r.ok).toBe(false);
    expect(e.frota).toHaveLength(2);
  });

  it('financiamento: paga a entrada e quita no prazo', () => {
    let e = { ...novo(), caixa: 20_000_000 }; // parado por anos sem falir
    const prazo = FINANCIAMENTO.prazoOpcoesSemanas[0]!;
    const c = cotarFinanciamento('cavalo', e.empresa.dificuldade, 0.2, prazo);
    const caixa = e.caixa;
    e = ok(comprarVeiculo(e, 'cavalo', { tipo: 'financiamento', entradaPct: 0.2, prazoSemanas: prazo }));
    expect(e.caixa).toBe(caixa - c.entrada);
    const id = e.frota.at(-1)!.id;
    e = semanas(e, prazo);
    const v = e.frota.find((x) => x.id === id)!;
    expect(v.aquisicao.tipo).toBe('proprio');
    const juros = e.historico.flatMap((h) => h.lancamentos).filter((l) => l.categoria === 'juros').reduce((s, l) => s - l.valor, 0);
    const amort = e.historico.flatMap((h) => h.lancamentos).filter((l) => l.categoria === 'amortizacao').reduce((s, l) => s - l.valor, 0);
    expect(Math.abs(amort - c.financiado)).toBeLessThan(prazo); // arredondamentos semanais
    expect(Math.abs(juros + amort - c.parcela * prazo)).toBeLessThan(prazo * 2);
  });

  it('arrendamento: parcela semanal e devolução automática no fim', () => {
    let e = { ...novo(), caixa: 20_000_000 }; // parado por anos sem falir
    e = ok(comprarVeiculo(e, 'rodotrem', { tipo: 'arrendamento' }));
    const c = cotarArrendamento('rodotrem');
    e = avancarSemana(e);
    const arr = e.historico.at(-1)!.lancamentos.find((l) => l.categoria === 'arrendamento');
    expect(arr?.valor).toBe(-c.parcela);
    e = semanas(e, ARRENDAMENTO.prazoSemanas - 1);
    expect(e.frota.some((v) => v.tipo === 'rodotrem')).toBe(false);
  });

  it('devolução antecipada cobra multa', () => {
    let e = ok(comprarVeiculo(novo(), 'bau-refrigerado', { tipo: 'arrendamento' }));
    const id = e.frota.at(-1)!.id;
    const caixa = e.caixa;
    e = ok(devolverArrendado(e, id));
    expect(e.caixa).toBe(caixa - cotarArrendamento('bau-refrigerado').multaRescisao);
    expect(e.frota.some((v) => v.id === id)).toBe(false);
  });
});

describe('venda', () => {
  it('vende veículo próprio pelo preço de revenda', () => {
    let e = novo();
    const v = e.frota[1]!;
    const preco = precoRevenda(v, e.semana);
    const caixa = e.caixa;
    e = ok(venderVeiculo(e, v.id));
    expect(e.caixa).toBe(caixa + preco);
    expect(e.frota[0]!.acopladoA).toBeNull();
  });

  it('venda de financiado quita o saldo', () => {
    let e = ok(comprarVeiculo(novo(), 'carreta', { tipo: 'financiamento', entradaPct: 0.5, prazoSemanas: 104 }));
    e = semanas(e, 10);
    const v = e.frota.at(-1)!;
    const saldo = v.aquisicao.tipo === 'financiado' ? Math.round(v.aquisicao.saldo) : 0;
    const caixa = e.caixa;
    e = ok(venderVeiculo(e, v.id));
    expect(e.caixa).toBe(caixa + precoRevenda(v, e.semana) - saldo);
  });

  it('não vende arrendado', () => {
    const e = ok(comprarVeiculo(novo(), 'carreta', { tipo: 'arrendamento' }));
    expect(venderVeiculo(e, e.frota.at(-1)!.id).ok).toBe(false);
  });
});

describe('acoplamento', () => {
  it('troca o implemento de um cavalo', () => {
    let e = ok(comprarVeiculo(novo(), 'carreta', { tipo: 'avista' }));
    const cavalo = e.frota[0]!;
    const nova = e.frota.at(-1)!;
    e = ok(acoplar(e, cavalo.id, nova.id));
    expect(e.frota.find((v) => v.id === cavalo.id)!.acopladoA).toBe(nova.id);
    expect(e.frota[1]!.acopladoA).toBeNull();
    e = ok(desacoplar(e, cavalo.id));
    expect(montarConjuntos(e.frota).conjuntos).toHaveLength(0);
    expect(acoplar(e, nova.id, cavalo.id).ok).toBe(false);
  });
});

describe('turno', () => {
  it('não altera o estado recebido e é determinístico', () => {
    const e = novo();
    const copia = JSON.stringify(e);
    const a = semanas(e, 60);
    expect(JSON.stringify(e)).toBe(copia);
    expect(JSON.stringify(semanas(novo(), 60))).toBe(JSON.stringify(a));
  });

  it('cobra seguro toda semana e IPVA em parcelas no começo do ano', () => {
    const e = semanas(novo(), 52);
    const lanc = e.historico.flatMap((h) => h.lancamentos);
    expect(lanc.filter((l) => l.categoria === 'seguro')).toHaveLength(52);
    expect(lanc.filter((l) => l.categoria === 'ipva')).toHaveLength(IPVA.semanasDoAno.length);
    expect(resultadoDaSemana(e.historico[0]!.lancamentos)).toBeLessThan(0);
  });

  it('o caixa do resumo fecha com os lançamentos', () => {
    let e = ok(comprarVeiculo(novo(), 'carreta', { tipo: 'financiamento', entradaPct: 0.3, prazoSemanas: 156 }));
    e = avancarSemana(e);
    const h = e.historico.at(-1)!;
    const delta = h.lancamentos.reduce((s, l) => s + (l.caixa ? l.valor : 0), 0);
    expect(h.caixaInicial + delta).toBeCloseTo(h.caixaFinal, 6);
  });
});

describe('limite de arrendamento', () => {
  it('o arrendador recusa quando as parcelas passam da base mais a fração da receita', () => {
    let e = novo();
    let aprovados = 0;
    for (let i = 0; i < 20; i++) {
      const r = comprarVeiculo(e, 'cavalo', { tipo: 'arrendamento' });
      if (!r.ok) {
        expect(r.erro).toMatch(/arrendador recusou/);
        break;
      }
      e = r.estado;
      aprovados++;
    }
    const parcela = cotarArrendamento('cavalo').parcela;
    expect(aprovados).toBe(Math.floor(ARRENDAMENTO.limiteBaseSemanal / parcela));
    expect(folgaArrendamento(e)).toBeLessThan(parcela);
  });

  it('o limite cresce com a receita média', () => {
    const e = novo();
    const comReceita = { ...e, historico: [{ semana: 0, caixaInicial: 0, caixaFinal: 0, lancamentos: [{ categoria: 'receita-frete' as const, descricao: '', valor: 100_000, caixa: true, resultado: true }] }] };
    expect(folgaArrendamento(comReceita) - folgaArrendamento(e)).toBeCloseTo(100_000 * ARRENDAMENTO.limiteSobreReceita);
  });
});

describe('compra de conjunto', () => {
  it('compra cavalo e implemento acoplados numa operação', () => {
    const antes = novo();
    const e = ok(comprarConjunto(antes, 'bitrem', { tipo: 'financiamento', entradaPct: 0.2, prazoSemanas: 208 }));
    expect(e.frota).toHaveLength(antes.frota.length + 2);
    const [cav, imp] = e.frota.slice(-2);
    expect(cav!.acopladoA).toBe(imp!.id);
    expect(antes.caixa - e.caixa).toBeCloseTo(saidaCompra(['cavalo', 'bitrem'], { tipo: 'financiamento', entradaPct: 0.2, prazoSemanas: 208 }, antes.empresa.dificuldade));
  });

  it('tudo ou nada: sem limite para o par inteiro, não arrenda nenhum', () => {
    // Usa parte do limite para que só o cavalo caiba
    const e = { ...novo(), frota: [...novo().frota, { ...novo().frota[0]!, id: 'x', acopladoA: null, aquisicao: { tipo: 'arrendado' as const, parcela: 2000, semanasRestantes: 50 } }] };
    const parcelas = cotarArrendamento('cavalo').parcela + cotarArrendamento('rodotrem').parcela;
    expect(cotarArrendamento('cavalo').parcela).toBeLessThanOrEqual(folgaArrendamento(e));
    expect(parcelas).toBeGreaterThan(folgaArrendamento(e));
    const r = comprarConjunto(e, 'rodotrem', { tipo: 'arrendamento' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erro).toMatch(/parcelas do conjunto/);
    const pobre = comprarConjunto({ ...e, caixa: 1000 }, 'carreta', { tipo: 'avista' });
    expect(pobre.ok).toBe(false);
  });
});
