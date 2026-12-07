import { CREDITO, INSOLVENCIA, IPVA, NIVEIS, RECUPERACAO } from './balance';
import { criarPartida } from './criar';
import {
  limiteChequeEspecial,
  limiteCredito,
  metasDoProximoNivel,
  patrimonio,
  pedirRecuperacao,
  proximasDespesas,
  quitarEmprestimo,
  semanasAteFalencia,
  situacaoRecuperacao,
  tomarEmprestimo,
  verificarSolvencia,
} from './financas';
import { comprarVeiculo } from './frota';
import { atribuirConjunto, criarRota } from './rotas';
import { avancarSemana } from './turno';
import type { GameState, Resultado } from './tipos';

function ok(r: Resultado): GameState {
  if (!r.ok) throw new Error(r.erro);
  return r.estado;
}
const novo = (semente = 41) => criarPartida({ nomeEmpresa: 'Finanças', opcaoInicial: 'curitiba', semente });
function rodando(semente = 41): GameState {
  const e = ok(criarRota(novo(semente), 'curitiba', 'sao-paulo', 'seca'));
  return ok(atribuirConjunto(e, e.rotas[0]!.id, e.frota[0]!.id));
}
function semanas(e: GameState, n: number) {
  for (let i = 0; i < n; i++) e = avancarSemana(e);
  return e;
}
/** Empresa quebrada: caixa muito negativo. */
const quebrada = (e: GameState): GameState => ({ ...e, caixa: -limiteChequeEspecial(e) - 200_000 });

describe('patrimônio e limites', () => {
  it('patrimônio líquido soma caixa e veículos e desconta dívidas', () => {
    const e = novo();
    const p = patrimonio(e);
    expect(p.liquido).toBeCloseTo(p.caixa + p.veiculos - p.financiamentos - p.emprestimos);
    expect(p.veiculos).toBeGreaterThan(0);
  });

  it('limite de crédito cresce com a receita', () => {
    const antes = limiteCredito(novo());
    const depois = limiteCredito(semanas(rodando(), 8));
    expect(depois).toBeGreaterThan(antes);
    expect(limiteChequeEspecial(novo())).toBe(CREDITO.chequeEspecialBase);
  });
});

describe('empréstimo de capital de giro', () => {
  it('entra no caixa sem virar lucro, cobra parcelas e pode ser quitado', () => {
    const e0 = rodando();
    const e1 = ok(tomarEmprestimo(e0, 100_000, 52));
    expect(e1.caixa).toBe(e0.caixa + 100_000);
    expect(e1.lancamentosPendentes.at(-1)).toMatchObject({ categoria: 'emprestimo', resultado: false });
    const e2 = semanas(e1, 3);
    const x = e2.emprestimos[0]!;
    expect(x.saldo).toBeLessThan(100_000);
    expect(x.semanasRestantes).toBe(49);
    const lanc = e2.historico.at(-1)!.lancamentos;
    expect(lanc.some((l) => l.descricao === 'Juros de capital de giro' && l.resultado)).toBe(true);
    expect(lanc.some((l) => l.descricao === 'Amortização de capital de giro' && !l.resultado)).toBe(true);
    const e3 = ok(quitarEmprestimo(e2, x.id));
    expect(e3.emprestimos).toEqual([]);
    expect(e3.caixa).toBe(e2.caixa - Math.round(x.saldo));
  });

  it('recusa valor acima do limite, abaixo do mínimo e prazo inválido', () => {
    const e = novo();
    expect(tomarEmprestimo(e, limiteCredito(e) + 1000, 52).ok).toBe(false);
    expect(tomarEmprestimo(e, CREDITO.valorMinimo - 1, 52).ok).toBe(false);
    expect(tomarEmprestimo(e, 50_000, 7).ok).toBe(false);
  });

  it('nível maior paga juros menores', () => {
    const e = novo();
    const r = ok(tomarEmprestimo(e, 50_000, 52)).emprestimos[0]!;
    const n = ok(tomarEmprestimo({ ...e, nivel: 'nacional' }, 50_000, 52)).emprestimos[0]!;
    expect(n.jurosSemanal).toBeLessThan(r.jurosSemanal);
    expect(NIVEIS.nacional.descontoJurosAnual).toBeGreaterThan(0);
  });
});

describe('cheque especial, crise e falência', () => {
  it('cobra juros sobre caixa negativo', () => {
    const e = semanas({ ...novo(), caixa: -10_000 }, 1);
    expect(e.historico[0]!.lancamentos.some((l) => l.descricao === 'Juros do cheque especial' && l.valor < 0)).toBe(true);
  });

  it('caixa além do limite abre crise, bloqueia crédito e vira falência após o prazo', () => {
    let e = semanas(quebrada(novo()), 1);
    expect(e.crise).toEqual({ desde: 0 });
    expect(semanasAteFalencia(e)).toBe(INSOLVENCIA.semanasTolerancia);
    expect(tomarEmprestimo(e, 50_000, 52).ok).toBe(false);
    expect(comprarVeiculo(e, 'carreta', { tipo: 'arrendamento' }).ok).toBe(false);
    e = semanas(e, INSOLVENCIA.semanasTolerancia - 1);
    expect(e.encerrada).toBeNull();
    expect(semanasAteFalencia(e)).toBe(1);
    e = semanas(e, 1);
    expect(e.encerrada).not.toBeNull();
    const parado = avancarSemana(e);
    expect(parado).toBe(e);
  });

  it('crise termina quando o caixa volta ao limite', () => {
    const e = semanas(quebrada(novo()), 1);
    const r = { ...e, caixa: 0 };
    verificarSolvencia(r);
    expect(r.crise).toBeNull();
  });
});

describe('recuperação judicial', () => {
  it('só pode ser pedida em crise', () => {
    expect(situacaoRecuperacao(novo()).pode).toBe(false);
    expect(pedirRecuperacao(novo()).ok).toBe(false);
  });

  it('consolida dívidas com desconto e carência, e bloqueia crédito durante o plano', () => {
    let e = ok(comprarVeiculo(novo(), 'carreta', { tipo: 'financiamento', entradaPct: 0.2, prazoSemanas: 156 }));
    const financiado = e.frota.find((v) => v.aquisicao.tipo === 'financiado')!;
    const saldoFin = financiado.aquisicao.tipo === 'financiado' ? financiado.aquisicao.saldo : 0;
    e = semanas(quebrada(e), 1);
    const caixaNegativo = -e.caixa;
    const saldoFinAtual = e.frota.reduce((s, v) => s + (v.aquisicao.tipo === 'financiado' ? v.aquisicao.saldo : 0), 0);
    expect(saldoFinAtual).toBeLessThan(saldoFin);
    const r = ok(pedirRecuperacao(e));
    expect(r.caixa).toBe(0);
    expect(r.crise).toBeNull();
    expect(r.frota.every((v) => v.aquisicao.tipo !== 'financiado')).toBe(true);
    expect(r.emprestimos).toHaveLength(1);
    const plano = r.emprestimos[0]!;
    expect(plano.saldo).toBeCloseTo((caixaNegativo + saldoFinAtual) * (1 - RECUPERACAO.descontoDivida), -1);
    expect(r.lancamentosPendentes.some((l) => l.categoria === 'desconto-recuperacao' && l.resultado && !l.caixa)).toBe(true);
    expect(tomarEmprestimo(r, 50_000, 52).ok).toBe(false);

    const depois = semanas({ ...r, caixa: 2_000_000 }, RECUPERACAO.carenciaSemanas - 1); // caixa para não quebrar de novo
    expect(depois.emprestimos[0]!.saldo).toBe(plano.saldo);
    const paga = semanas(depois, 2);
    expect(paga.emprestimos[0]!.saldo).toBeLessThan(plano.saldo);
    expect(paga.historico.at(-1)!.lancamentos.some((l) => l.categoria === 'administrador-judicial')).toBe(true);
  });

  it('segundo pedido em menos de 5 anos não é permitido: falência', () => {
    const e = semanas(quebrada(novo()), 1);
    const r = ok(pedirRecuperacao(e));
    const denovo = semanas({ ...r, caixa: -limiteChequeEspecial(r) - 500_000 }, 1);
    expect(denovo.crise).not.toBeNull();
    const s = situacaoRecuperacao(denovo);
    expect(s.pode).toBe(false);
    expect(s.motivo).toContain('5 anos');
    expect(semanas(denovo, INSOLVENCIA.semanasTolerancia).encerrada).not.toBeNull();
  });

  it('libera novo pedido depois de 5 anos', () => {
    const e = semanas(quebrada(novo()), 1);
    const r = ok(pedirRecuperacao(e));
    const tarde = { ...r, semana: r.semana + RECUPERACAO.intervaloMinimoSemanas, crise: { desde: r.semana + RECUPERACAO.intervaloMinimoSemanas - 1 } };
    expect(situacaoRecuperacao(tarde).pode).toBe(true);
  });
});

describe('níveis', () => {
  it('começa Regional e lista as metas do Estadual', () => {
    const e = novo();
    expect(e.nivel).toBe('regional');
    const m = metasDoProximoNivel(e);
    expect(m.map((i) => i.chave)).toEqual(['conjuntos', 'receita', 'patrimonioLiquido', 'regioes', 'margemMinima']);
    expect(m.find((i) => i.chave === 'regioes')!.ok).toBe(true);
    expect(m.find((i) => i.chave === 'conjuntos')!.ok).toBe(false);
  });

  it('sobe de nível quando todas as metas são batidas', () => {
    const e = semanas(rodando(), 2);
    const rico = { ...e, caixa: 5_000_000 };
    // força metas: muitos conjuntos e receita alta no histórico
    const meta = NIVEIS.estadual.meta!;
    const frota = [...rico.frota];
    for (let i = 0; i < meta.conjuntos; i++) {
      frota.push({ ...rico.frota[0]!, id: `c${i}`, numero: 100 + i, acopladoA: `i${i}` });
      frota.push({ ...rico.frota[1]!, id: `i${i}`, numero: 200 + i, acopladoA: `c${i}` });
    }
    const historico = rico.historico.map((h) => ({
      ...h,
      lancamentos: [...h.lancamentos, { categoria: 'receita-frete' as const, descricao: 'x', valor: meta.receita, caixa: true, resultado: true }],
    }));
    const f = { ...rico, frota, historico };
    verificarSolvencia(f);
    expect(f.nivel).toBe('estadual');
    expect(f.noticias.at(-1)!.tipo).toBe('boa');
  });
});

describe('agenda de despesas e IPVA parcelado', () => {
  it('IPVA sai em três parcelas iguais e aparece antes na agenda', () => {
    let e = criarPartida({ nomeEmpresa: 'Agenda', opcaoInicial: 'curitiba', semente: 2 });
    e = { ...e, caixa: 5_000_000 };
    const primeira = IPVA.semanasDoAno[0]!;
    const agenda = proximasDespesas(e, primeira + 1).filter((x) => x.tipo === 'ipva');
    expect(agenda).toHaveLength(1);
    expect(agenda[0]!.semana).toBe(primeira);
    const cobrancas: number[] = [];
    while (e.semana <= IPVA.semanasDoAno.at(-1)!) {
      e = avancarSemana(e);
      const ipva = e.historico.at(-1)!.lancamentos.filter((l) => l.categoria === 'ipva').reduce((s, l) => s + l.valor, 0);
      if (ipva) cobrancas.push(ipva);
    }
    expect(cobrancas).toHaveLength(IPVA.semanasDoAno.length);
    expect(cobrancas[0]).toBeCloseTo(agenda[0]!.valor, -2);
  });
});
