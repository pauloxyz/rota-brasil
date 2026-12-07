import { AGENDA, CALENDARIO, CREDITO, DIFICULDADES, IPVA, VEICULOS, INSOLVENCIA, METAS, NIVEIS, ORDEM_NIVEIS, RECUPERACAO, type MetaNivel, type NivelId } from './balance';
import { cidade, type Regiao } from './data/cidades';
import { emRecuperacao, motivoCreditoBloqueado, parcelaIpva, parcelaPrice, receitaMediaSemanal, receitaRecente, taxaSemanal } from './financas-calc';
import { montarConjuntos, valorMercado } from './frota';
import { noticiar } from './pessoas';
import type { GameState, Lancamento, Resultado } from './tipos';

/* ───────────────────────── Indicadores ───────────────────────── */

/** Resultado (lucro ou prejuízo) somado das últimas `semanas` fechadas. */
export function resultadoRecente(e: Pick<GameState, 'historico'>, semanas: number): number {
  return e.historico.slice(-semanas).reduce((s, h) => s + h.lancamentos.reduce((t, l) => t + (l.resultado ? l.valor : 0), 0), 0);
}

export interface Patrimonio {
  caixa: number;
  veiculos: number;
  financiamentos: number;
  emprestimos: number;
  liquido: number;
}

/** Balanço simplificado: caixa + veículos (sem os arrendados) − dívidas. */
export function patrimonio(e: GameState): Patrimonio {
  let veiculos = 0;
  let financiamentos = 0;
  for (const v of e.frota) {
    if (v.aquisicao.tipo === 'arrendado') continue;
    veiculos += valorMercado(v, e.semana);
    if (v.aquisicao.tipo === 'financiado') financiamentos += v.aquisicao.saldo;
  }
  const emprestimos = e.emprestimos.reduce((s, x) => s + x.saldo, 0);
  return { caixa: e.caixa, veiculos, financiamentos, emprestimos, liquido: e.caixa + veiculos - financiamentos - emprestimos };
}

export function limiteChequeEspecial(e: GameState): number {
  return Math.round(CREDITO.chequeEspecialBase + CREDITO.chequeEspecialSemanasReceita * receitaMediaSemanal(e));
}

export function taxaCapitalGiroAnual(e: GameState): number {
  return CREDITO.taxaCapitalGiroAnual + DIFICULDADES[e.empresa.dificuldade].spreadJurosAnual - NIVEIS[e.nivel].descontoJurosAnual;
}

/** Quanto ainda dá para tomar de capital de giro. */
export function limiteCredito(e: GameState): number {
  if (motivoCreditoBloqueado(e)) return 0;
  const p = patrimonio(e);
  const capitalGiro = e.emprestimos.filter((x) => x.tipo === 'capital-giro').reduce((s, x) => s + x.saldo, 0);
  const bruto = CREDITO.fatorPatrimonio * Math.max(0, p.veiculos - p.financiamentos) + CREDITO.semanasDeReceita * receitaMediaSemanal(e);
  return Math.max(0, Math.floor((bruto - capitalGiro) / 1000) * 1000); // fixo: arredonda para milhares
}

export interface CotacaoEmprestimo {
  valor: number;
  prazoSemanas: number;
  taxaAnual: number;
  jurosSemanal: number;
  parcela: number;
  totalPago: number;
}

export function cotarEmprestimo(e: GameState, valor: number, prazoSemanas: number): CotacaoEmprestimo {
  const taxaAnual = taxaCapitalGiroAnual(e);
  const jurosSemanal = taxaSemanal(taxaAnual);
  const parcela = Math.round(parcelaPrice(valor, jurosSemanal, prazoSemanas));
  return { valor, prazoSemanas, taxaAnual, jurosSemanal, parcela, totalPago: parcela * prazoSemanas };
}

/* ───────────────────────── Ações ───────────────────────── */

function clonar(estado: GameState): GameState {
  return {
    ...estado,
    frota: estado.frota.map((v) => ({ ...v, aquisicao: { ...v.aquisicao } })),
    emprestimos: estado.emprestimos.map((x) => ({ ...x })),
    lancamentosPendentes: [...estado.lancamentosPendentes],
    noticias: [...estado.noticias],
  };
}

function registrar(e: GameState, l: Lancamento) {
  if (l.caixa) e.caixa += l.valor;
  e.lancamentosPendentes.push(l);
}

export function tomarEmprestimo(estado: GameState, valor: number, prazoSemanas: number): Resultado {
  const bloqueio = motivoCreditoBloqueado(estado);
  if (bloqueio) return { ok: false, erro: bloqueio };
  if (!CREDITO.prazosSemanas.includes(prazoSemanas)) return { ok: false, erro: 'Prazo inválido.' };
  if (!Number.isFinite(valor) || valor < CREDITO.valorMinimo) return { ok: false, erro: `O valor mínimo é de ${CREDITO.valorMinimo.toLocaleString('pt-BR')} reais.` };
  if (valor > limiteCredito(estado)) return { ok: false, erro: 'Valor acima do limite de crédito.' };
  const e = clonar(estado);
  const c = cotarEmprestimo(e, Math.round(valor), prazoSemanas);
  e.emprestimos.push({
    id: `e${e.proximoId++}`,
    tipo: 'capital-giro',
    tomadoEm: e.semana,
    principal: c.valor,
    saldo: c.valor,
    parcela: c.parcela,
    jurosSemanal: c.jurosSemanal,
    semanasRestantes: prazoSemanas,
    carenciaAte: e.semana,
  });
  registrar(e, { categoria: 'emprestimo', descricao: 'Empréstimo de capital de giro', valor: c.valor, caixa: true, resultado: false });
  return { ok: true, estado: e };
}

export function quitarEmprestimo(estado: GameState, id: string): Resultado {
  const x = estado.emprestimos.find((y) => y.id === id);
  if (!x) return { ok: false, erro: 'Empréstimo não encontrado.' };
  const saldo = Math.round(x.saldo);
  if (estado.caixa < saldo) return { ok: false, erro: 'Caixa insuficiente para quitar.' };
  const e = clonar(estado);
  e.emprestimos = e.emprestimos.filter((y) => y.id !== id);
  registrar(e, { categoria: 'amortizacao', descricao: 'Quitação antecipada de empréstimo', valor: -saldo, caixa: true, resultado: false });
  return { ok: true, estado: e };
}

export function quitarFinanciamento(estado: GameState, veiculoId: string): Resultado {
  const v = estado.frota.find((x) => x.id === veiculoId);
  if (!v || v.aquisicao.tipo !== 'financiado') return { ok: false, erro: 'Veículo sem financiamento.' };
  const saldo = Math.round(v.aquisicao.saldo);
  if (estado.caixa < saldo) return { ok: false, erro: 'Caixa insuficiente para quitar.' };
  const e = clonar(estado);
  const alvo = e.frota.find((x) => x.id === veiculoId)!;
  alvo.aquisicao = { tipo: 'proprio' };
  registrar(e, { categoria: 'amortizacao', descricao: 'Quitação antecipada de financiamento', valor: -saldo, caixa: true, resultado: false });
  return { ok: true, estado: e };
}

/* ───────────────────────── Recuperação judicial ───────────────────────── */

/** Pode pedir recuperação judicial agora? Exige crise e respeita o intervalo de 5 anos. */
export function situacaoRecuperacao(e: GameState): { pode: boolean; motivo: string } {
  if (e.encerrada) return { pode: false, motivo: 'A empresa já faliu.' };
  if (emRecuperacao(e)) return { pode: false, motivo: 'A empresa já está em recuperação judicial e a lei só permite um pedido a cada 5 anos. Se o prazo da crise vencer, é falência.' };
  if (e.recuperacao && e.semana - e.recuperacao.pedidaEm < RECUPERACAO.intervaloMinimoSemanas) {
    const libera = e.recuperacao.pedidaEm + RECUPERACAO.intervaloMinimoSemanas - e.semana;
    return { pode: false, motivo: `A lei só permite novo pedido 5 anos depois do anterior (faltam ${libera} semanas). Se o prazo da crise vencer, é falência.` };
  }
  if (!e.crise) return { pode: false, motivo: 'Só é possível pedir com o caixa além do limite do cheque especial.' };
  return { pode: true, motivo: '' };
}

/** Semanas que restam antes de os credores pedirem falência (só durante a crise). */
export function semanasAteFalencia(e: GameState): number | null {
  return e.crise ? Math.max(0, e.crise.desde + INSOLVENCIA.semanasTolerancia + 1 - e.semana) : null;
}

export function pedirRecuperacao(estado: GameState): Resultado {
  const s = situacaoRecuperacao(estado);
  if (!s.pode) return { ok: false, erro: s.motivo };
  const e = clonar(estado);
  let divida = Math.max(0, -e.caixa);
  for (const v of e.frota) {
    if (v.aquisicao.tipo !== 'financiado') continue;
    divida += v.aquisicao.saldo;
    v.aquisicao = { tipo: 'proprio' };
  }
  divida += e.emprestimos.reduce((t, x) => t + x.saldo, 0);
  const desconto = Math.round(divida * RECUPERACAO.descontoDivida);
  const saldo = Math.round(divida - desconto);
  const jurosSemanal = taxaSemanal(RECUPERACAO.taxaAnual);
  if (e.caixa < 0) registrar(e, { categoria: 'emprestimo', descricao: 'Cheque especial incorporado ao plano de recuperação', valor: -e.caixa, caixa: true, resultado: false });
  e.emprestimos = [
    {
      id: `e${e.proximoId++}`,
      tipo: 'recuperacao',
      tomadoEm: e.semana,
      principal: saldo,
      saldo,
      parcela: Math.round(parcelaPrice(saldo, jurosSemanal, RECUPERACAO.prazoSemanas)),
      jurosSemanal,
      semanasRestantes: RECUPERACAO.prazoSemanas,
      carenciaAte: e.semana + RECUPERACAO.carenciaSemanas,
    },
  ];
  registrar(e, { categoria: 'desconto-recuperacao', descricao: 'Desconto dos credores no plano de recuperação', valor: desconto, caixa: false, resultado: true });
  e.recuperacao = { pedidaEm: e.semana, ate: e.semana + RECUPERACAO.duracaoSemanas };
  e.crise = null;
  noticiar(
    e,
    'alerta',
    `Recuperação judicial aprovada: dívidas de ${Math.round(divida).toLocaleString('pt-BR')} reais viram um plano único com ${Math.round(RECUPERACAO.descontoDivida * 100)}% de desconto e ${RECUPERACAO.carenciaSemanas} semanas de carência.`, // fixo: porcentagem
  );
  return { ok: true, estado: e };
}

/* ───────────────────────── Níveis ───────────────────────── */

export interface ItemMeta {
  chave: keyof MetaNivel;
  rotulo: string;
  atual: number;
  alvo: number;
  ok: boolean;
}

export function proximoNivel(n: NivelId): NivelId | null {
  return ORDEM_NIVEIS[ORDEM_NIVEIS.indexOf(n) + 1] ?? null;
}

export function regioesComUnidade(e: Pick<GameState, 'filiais'>): Set<Regiao> {
  return new Set(e.filiais.map((f) => cidade(f.cidadeId).regiao));
}

/** Progresso nas metas do próximo nível (vazio se já é Nacional). */
export function metasDoProximoNivel(e: GameState): ItemMeta[] {
  const prox = proximoNivel(e.nivel);
  const meta = prox ? NIVEIS[prox].meta : null;
  if (!meta) return [];
  const receita = receitaRecente(e, METAS.janelaSemanas);
  const margem = receita > 0 ? resultadoRecente(e, METAS.janelaSemanas) / receita : 0;
  const itens: Omit<ItemMeta, 'ok'>[] = [
    { chave: 'conjuntos', rotulo: 'Conjuntos montados', atual: montarConjuntos(e.frota).conjuntos.length, alvo: meta.conjuntos },
    { chave: 'receita', rotulo: `Receita das últimas ${METAS.janelaSemanas} semanas`, atual: receita, alvo: meta.receita },
    { chave: 'patrimonioLiquido', rotulo: 'Patrimônio líquido', atual: patrimonio(e).liquido, alvo: meta.patrimonioLiquido },
    { chave: 'regioes', rotulo: 'Regiões com unidade', atual: regioesComUnidade(e).size, alvo: meta.regioes },
    { chave: 'margemMinima', rotulo: `Margem das últimas ${METAS.janelaSemanas} semanas`, atual: margem, alvo: meta.margemMinima },
  ];
  const bloqueada = emRecuperacao(e) || e.crise !== null;
  return itens.map((i) => ({ ...i, ok: !bloqueada && i.atual >= i.alvo }));
}

/* ───────────────────────── Turno ───────────────────────── */

type Somar = (base: Omit<Lancamento, 'valor'>, valor: number) => void;

/** Parcelas de empréstimos, juros do cheque especial e honorários da recuperação. */
export function processarFinancas(e: GameState, somar: Somar) {
  for (const x of e.emprestimos) {
    if (e.semana < x.carenciaAte) continue;
    const juros = x.saldo * x.jurosSemanal;
    const amort = Math.min(x.saldo, x.parcela - juros);
    const rotulo = x.tipo === 'recuperacao' ? 'do plano de recuperação' : 'de capital de giro';
    somar({ categoria: 'juros', descricao: `Juros ${rotulo}`, caixa: true, resultado: true }, -juros);
    somar({ categoria: 'amortizacao', descricao: `Amortização ${rotulo}`, caixa: true, resultado: false }, -amort);
    x.saldo -= amort;
    x.semanasRestantes -= 1;
  }
  const quitados = e.emprestimos.filter((x) => x.semanasRestantes <= 0 || x.saldo < 1);
  if (quitados.length > 0) {
    noticiar(e, 'boa', quitados.length === 1 ? 'Um empréstimo foi quitado.' : `${quitados.length} empréstimos foram quitados.`);
    e.emprestimos = e.emprestimos.filter((x) => !quitados.includes(x));
  }
  if (e.caixa < 0) {
    const taxa = (1 + CREDITO.chequeEspecialTaxaMensal) ** (CALENDARIO.mesesPorAno / CALENDARIO.semanasPorAno) - 1;
    somar({ categoria: 'juros', descricao: 'Juros do cheque especial', caixa: true, resultado: true }, e.caixa * taxa);
  }
  if (emRecuperacao(e)) somar({ categoria: 'administrador-judicial', descricao: 'Administrador judicial e custas', caixa: true, resultado: true }, -RECUPERACAO.administradorSemana);
}

/** Depois de fechado o caixa da semana: crise, falência e subida de nível. `semana` é a que acabou de fechar. */
export function verificarSolvencia(e: GameState) {
  const limite = limiteChequeEspecial(e);
  if (e.caixa < -limite) {
    if (!e.crise) {
      e.crise = { desde: e.semana };
      noticiar(
        e,
        'ruim',
        `O caixa passou do limite do cheque especial. Você tem ${INSOLVENCIA.semanasTolerancia} semanas para regularizar (venda ativos, corte custos) ou peça recuperação judicial.`,
      );
    } else if (e.semana + 1 - e.crise.desde > INSOLVENCIA.semanasTolerancia) {
      e.encerrada = { semana: e.semana + 1, motivo: `O caixa ficou ${INSOLVENCIA.semanasTolerancia} semanas além do limite do cheque especial e os credores pediram a falência.` };
      noticiar(e, 'ruim', 'Falência decretada.');
    }
  } else if (e.crise) {
    e.crise = null;
    noticiar(e, 'boa', 'Caixa de volta dentro do limite: crise superada e crédito liberado.');
  }
  if (e.recuperacao && e.semana + 1 === e.recuperacao.ate) noticiar(e, 'boa', 'O plano de recuperação judicial terminou: crédito novo liberado.');

  const prox = proximoNivel(e.nivel);
  if (prox && !e.encerrada) {
    const itens = metasDoProximoNivel(e);
    if (itens.length > 0 && itens.every((i) => i.ok)) {
      e.nivel = prox;
      noticiar(e, 'boa', `${e.empresa.nome} agora é uma transportadora ${NIVEIS[prox].rotulo.toLowerCase()}! ${NIVEIS[prox].descricao}`);
    }
  }
}


/* ───────────────────────── Agenda ───────────────────────── */

export interface DespesaPrevista {
  semana: number;
  tipo: 'ipva' | 'contrato' | 'arrendamento' | 'emprestimo';
  descricao: string;
  /** Saída de caixa prevista (negativa); 0 quando é só um aviso. */
  valor: number;
}

/** O que vem pela frente: parcelas de IPVA, fim de contratos e de arrendamentos, fim de carência de empréstimos. */
export function proximasDespesas(e: GameState, horizonte: number = AGENDA.horizonteSemanas): DespesaPrevista[] {
  const fim = e.semana + horizonte;
  const r: DespesaPrevista[] = [];
  const n = IPVA.semanasDoAno.length;
  for (let w = e.semana; w < fim; w++) {
    const k = parcelaIpva(w);
    if (k < 0) continue;
    const valor = e.frota.reduce((s, v) => s + (valorMercado(v, w) * VEICULOS[v.tipo].ipvaAnual) / n, 0);
    if (valor > 0) r.push({ semana: w, tipo: 'ipva', descricao: `IPVA da frota, parcela ${k + 1} de ${n}`, valor: -valor });
  }
  for (const c of e.contratos) {
    const w = e.semana + c.semanasRestantes - 1;
    if (w < fim) r.push({ semana: w, tipo: 'contrato', descricao: `Última semana do contrato com ${c.cliente}: sai uma receita de R$ ${Math.round(c.toneladasSemana * c.precoTonelada).toLocaleString('pt-BR')} por semana`, valor: 0 });
  }
  for (const v of e.frota) {
    if (v.aquisicao.tipo !== 'arrendado') continue;
    const w = e.semana + v.aquisicao.semanasRestantes - 1;
    if (w < fim) r.push({ semana: w, tipo: 'arrendamento', descricao: `Fim do arrendamento: ${VEICULOS[v.tipo].nome.toLowerCase()} volta ao arrendador`, valor: 0 });
  }
  for (const x of e.emprestimos) {
    if (x.carenciaAte > e.semana && x.carenciaAte < fim)
      r.push({ semana: x.carenciaAte, tipo: 'emprestimo', descricao: `Fim da carência: começam as parcelas de R$ ${Math.round(x.parcela).toLocaleString('pt-BR')} por semana`, valor: -x.parcela });
  }
  return r.sort((a, b) => a.semana - b.semana);
}
