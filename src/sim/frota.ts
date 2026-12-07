import { ARRENDAMENTO, CALENDARIO, DESGASTE, FINANCIAMENTO, MERCADO_USADO, VEICULOS, type TipoImplemento, type TipoVeiculo } from './balance';
import { cotarArrendamento, cotarFinanciamento, folgaArrendamento, motivoCreditoBloqueado } from './financas-calc';
import { alocarMotoristasEm } from './pessoas';
import type { GameState, Lancamento, Resultado, Veiculo } from './tipos';

export const ehCavalo = (v: Veiculo) => v.tipo === 'cavalo';

export function idadeSemanas(v: Veiculo, semana: number): number {
  return Math.max(0, semana - v.fabricadoEm);
}

/** Valor de mercado do veículo usado (antes do deságio de revenda). */
export function valorMercado(v: Veiculo, semana: number): number {
  const e = VEICULOS[v.tipo];
  const anos = idadeSemanas(v, semana) / CALENDARIO.semanasPorAno;
  const porIdade = e.precoNovo * (1 - e.depreciacaoAnual) ** anos;
  const fatorKm = Math.max(MERCADO_USADO.pisoKm, 1 - v.km * e.depreciacaoPorKm);
  return Math.round(porIdade * fatorKm);
}

/** Quanto o revendedor paga pelo veículo. */
export function precoRevenda(v: Veiculo, semana: number): number {
  return Math.round(valorMercado(v, semana) * (1 - MERCADO_USADO.desagioVenda));
}

export interface Conjunto {
  cavalo: Veiculo;
  implemento: Veiculo;
}

/** Conjuntos completos (cavalo + implemento) e veículos parados sem par. */
export function montarConjuntos(frota: readonly Veiculo[]): { conjuntos: Conjunto[]; avulsos: Veiculo[] } {
  const porId = new Map(frota.map((v) => [v.id, v]));
  const conjuntos: Conjunto[] = [];
  const avulsos: Veiculo[] = [];
  for (const v of frota) {
    const par = v.acopladoA ? porId.get(v.acopladoA) : undefined;
    if (!par) avulsos.push(v);
    else if (ehCavalo(v)) conjuntos.push({ cavalo: v, implemento: par });
  }
  return { conjuntos, avulsos };
}

export type ModalidadeCompra =
  | { tipo: 'avista' }
  | { tipo: 'financiamento'; entradaPct: number; prazoSemanas: number }
  | { tipo: 'arrendamento' };

function clonar(estado: GameState): GameState {
  return {
    ...estado,
    frota: estado.frota.map((v) => ({ ...v, aquisicao: { ...v.aquisicao } })),
    rotas: estado.rotas.map((r) => ({ ...r, conjuntos: [...r.conjuntos] })),
    motoristas: estado.motoristas.map((m) => ({ ...m })),
    lancamentosPendentes: [...estado.lancamentosPendentes],
  };
}

/** Tira o cavalo (ou o cavalo do implemento) de qualquer rota, em um estado já clonado. */
export function liberarCavaloEm(e: GameState, veiculoId: string) {
  const v = e.frota.find((x) => x.id === veiculoId);
  const cavaloId = v && !ehCavalo(v) ? v.acopladoA : veiculoId;
  if (!cavaloId) return;
  for (const r of e.rotas) if (r.conjuntos.includes(cavaloId)) r.conjuntos = r.conjuntos.filter((id) => id !== cavaloId);
}

function novoId(estado: GameState, prefixo: string): string {
  const id = `${prefixo}${estado.proximoId}`;
  estado.proximoId += 1;
  return id;
}

function registrar(estado: GameState, l: Lancamento) {
  if (l.caixa) estado.caixa += l.valor;
  estado.lancamentosPendentes.push(l);
}

/** Acopla o veículo recém-chegado ao primeiro par livre compatível. */
function acoplarAutomatico(estado: GameState, v: Veiculo) {
  const par = estado.frota.find((o) => o.id !== v.id && o.acopladoA === null && ehCavalo(o) !== ehCavalo(v));
  if (par) {
    par.acopladoA = v.id;
    v.acopladoA = par.id;
  }
}

export function criarVeiculo(estado: GameState, tipo: TipoVeiculo, fabricadoEm: number, km: number, aquisicao: Veiculo['aquisicao']): Veiculo {
  estado.veiculosAdquiridos += 1;
  const v: Veiculo = { id: novoId(estado, 'v'), numero: estado.veiculosAdquiridos, tipo, fabricadoEm, km, condicao: 1, aquisicao, acopladoA: null };
  estado.frota.push(v);
  acoplarAutomatico(estado, v);
  return v;
}

export function comprarVeiculo(estado: GameState, tipo: TipoVeiculo, modalidade: ModalidadeCompra): Resultado {
  const espec = VEICULOS[tipo];
  const e = clonar(estado);
  const nome = espec.nome.toLowerCase();
  const bloqueio = motivoCreditoBloqueado(e);
  if (modalidade.tipo === 'avista') {
    if (e.caixa < espec.precoNovo) return { ok: false, erro: `Caixa insuficiente para comprar ${nome} à vista.` };
    criarVeiculo(e, tipo, e.semana, 0, { tipo: 'proprio' });
    registrar(e, { categoria: 'compra-veiculo', descricao: `Compra à vista: ${nome}`, valor: -espec.precoNovo, caixa: true, resultado: false });
  } else if (bloqueio) {
    return { ok: false, erro: bloqueio };
  } else if (modalidade.tipo === 'financiamento') {
    if (!FINANCIAMENTO.prazoOpcoesSemanas.includes(modalidade.prazoSemanas)) return { ok: false, erro: 'Prazo de financiamento inválido.' };
    if (modalidade.entradaPct < FINANCIAMENTO.entradaMinima || modalidade.entradaPct >= 1) return { ok: false, erro: 'Entrada inválida.' };
    const c = cotarFinanciamento(tipo, e.empresa.dificuldade, modalidade.entradaPct, modalidade.prazoSemanas);
    if (e.caixa < c.entrada) return { ok: false, erro: `Caixa insuficiente para a entrada do ${nome}.` };
    criarVeiculo(e, tipo, e.semana, 0, {
      tipo: 'financiado',
      saldo: c.financiado,
      parcela: c.parcela,
      jurosSemanal: c.jurosSemanal,
      semanasRestantes: c.prazoSemanas,
    });
    registrar(e, { categoria: 'compra-veiculo', descricao: `Entrada do financiamento: ${nome}`, valor: -c.entrada, caixa: true, resultado: false });
  } else {
    const c = cotarArrendamento(tipo);
    if (c.parcela > folgaArrendamento(e)) return { ok: false, erro: 'O arrendador recusou: as parcelas de arrendamento passariam do limite aprovado para a sua receita.' };
    criarVeiculo(e, tipo, e.semana, 0, { tipo: 'arrendado', parcela: c.parcela, semanasRestantes: c.prazoSemanas });
  }
  alocarMotoristasEm(e);
  return { ok: true, estado: e };
}

function removerVeiculo(e: GameState, id: string) {
  liberarCavaloEm(e, id);
  const v = e.frota.find((x) => x.id === id);
  if (v?.acopladoA) {
    const par = e.frota.find((x) => x.id === v.acopladoA);
    if (par) par.acopladoA = null;
  }
  e.frota = e.frota.filter((x) => x.id !== id);
  alocarMotoristasEm(e);
}

/** Vende um veículo próprio ou financiado (quitando o saldo devedor com o valor da venda). */
export function venderVeiculo(estado: GameState, id: string): Resultado {
  const v = estado.frota.find((x) => x.id === id);
  if (!v) return { ok: false, erro: 'Veículo não encontrado.' };
  if (v.aquisicao.tipo === 'arrendado') return { ok: false, erro: 'Veículo arrendado não pode ser vendido; use “Devolver”.' };
  const e = clonar(estado);
  const preco = precoRevenda(v, e.semana);
  const mercado = valorMercado(v, e.semana);
  const saldo = v.aquisicao.tipo === 'financiado' ? Math.round(v.aquisicao.saldo) : 0;
  if (e.caixa + preco - saldo < 0) return { ok: false, erro: 'A venda não cobre o saldo do financiamento e falta caixa para a diferença.' };
  const nome = VEICULOS[v.tipo].nome.toLowerCase();
  registrar(e, { categoria: 'venda-veiculo', descricao: `Venda: ${nome}`, valor: preco, caixa: true, resultado: false });
  registrar(e, { categoria: 'depreciacao', descricao: `Deságio na venda: ${nome}`, valor: preco - mercado, caixa: false, resultado: true });
  if (saldo > 0) registrar(e, { categoria: 'amortizacao', descricao: `Quitação do financiamento: ${nome}`, valor: -saldo, caixa: true, resultado: false });
  removerVeiculo(e, id);
  return { ok: true, estado: e };
}

export function multaDevolucao(v: Veiculo): number {
  if (v.aquisicao.tipo !== 'arrendado') return 0;
  return v.aquisicao.parcela * Math.min(ARRENDAMENTO.multaParcelas, v.aquisicao.semanasRestantes);
}

/** Devolve um veículo arrendado antes do fim do contrato, pagando multa. */
export function devolverArrendado(estado: GameState, id: string): Resultado {
  const v = estado.frota.find((x) => x.id === id);
  if (!v || v.aquisicao.tipo !== 'arrendado') return { ok: false, erro: 'Só veículos arrendados podem ser devolvidos.' };
  const e = clonar(estado);
  const multa = multaDevolucao(v);
  registrar(e, { categoria: 'multa-contratual', descricao: `Multa de devolução antecipada: ${VEICULOS[v.tipo].nome.toLowerCase()}`, valor: -multa, caixa: true, resultado: true });
  removerVeiculo(e, id);
  return { ok: true, estado: e };
}

/** O que sai do caixa agora ao comprar estes veículos nesta modalidade. */
export function saidaCompra(tipos: readonly TipoVeiculo[], modalidade: ModalidadeCompra, dificuldade: GameState['empresa']['dificuldade']): number {
  return tipos.reduce((s, t) => {
    if (modalidade.tipo === 'avista') return s + VEICULOS[t].precoNovo;
    if (modalidade.tipo === 'financiamento') return s + cotarFinanciamento(t, dificuldade, modalidade.entradaPct, modalidade.prazoSemanas).entrada;
    return s;
  }, 0);
}

/** Compra cavalo + implemento de uma vez (tudo ou nada) e acopla os dois. */
export function comprarConjunto(estado: GameState, implemento: TipoImplemento, modalidade: ModalidadeCompra): Resultado {
  const tipos: TipoVeiculo[] = ['cavalo', implemento];
  const brl = (v: number) => `R$ ${Math.round(v).toLocaleString('pt-BR')}`;
  if (modalidade.tipo === 'arrendamento') {
    const parcelas = tipos.reduce((s, t) => s + cotarArrendamento(t).parcela, 0);
    const folga = Math.max(0, folgaArrendamento(estado));
    if (parcelas > folga) return { ok: false, erro: `O arrendador recusou: as parcelas do conjunto (${brl(parcelas)}/semana) passam do limite livre (${brl(folga)}/semana).` };
  } else {
    const saida = saidaCompra(tipos, modalidade, estado.empresa.dificuldade);
    if (estado.caixa < saida) return { ok: false, erro: `Caixa insuficiente: o conjunto exige ${brl(saida)} agora.` };
  }
  const a = comprarVeiculo(estado, 'cavalo', modalidade);
  if (!a.ok) return a;
  const b = comprarVeiculo(a.estado, implemento, modalidade);
  if (!b.ok) return b;
  const [cav, imp] = b.estado.frota.slice(-2);
  if (cav && imp && cav.acopladoA === null && imp.acopladoA === null) return acoplar(b.estado, cav.id, imp.id);
  return b;
}

export function acoplar(estado: GameState, cavaloId: string, implementoId: string): Resultado {
  const c = estado.frota.find((x) => x.id === cavaloId);
  const i = estado.frota.find((x) => x.id === implementoId);
  if (!c || !i || !ehCavalo(c) || ehCavalo(i)) return { ok: false, erro: 'Escolha um cavalo mecânico e um implemento.' };
  const e = clonar(estado);
  for (const id of [cavaloId, implementoId]) {
    liberarCavaloEm(e, id);
    desacoplarEm(e, id);
  }
  const ce = e.frota.find((x) => x.id === cavaloId)!;
  const ie = e.frota.find((x) => x.id === implementoId)!;
  ce.acopladoA = ie.id;
  ie.acopladoA = ce.id;
  alocarMotoristasEm(e);
  return { ok: true, estado: e };
}

function desacoplarEm(e: GameState, id: string) {
  const v = e.frota.find((x) => x.id === id);
  if (!v?.acopladoA) return;
  const par = e.frota.find((x) => x.id === v.acopladoA);
  if (par) par.acopladoA = null;
  v.acopladoA = null;
}

export function desacoplar(estado: GameState, id: string): Resultado {
  if (!estado.frota.some((x) => x.id === id)) return { ok: false, erro: 'Veículo não encontrado.' };
  const e = clonar(estado);
  liberarCavaloEm(e, id);
  desacoplarEm(e, id);
  alocarMotoristasEm(e);
  return { ok: true, estado: e };
}

export const ehImplemento = (t: TipoVeiculo): t is TipoImplemento => t !== 'cavalo';

/** Melhor condição que uma revisão consegue devolver, pela idade do veículo. */
export function tetoCondicao(v: Veiculo, semana: number): number {
  return Math.max(DESGASTE.condicaoMinima, 1 - (idadeSemanas(v, semana) / CALENDARIO.semanasPorAno) * DESGASTE.perdaTetoPorAno);
}

export function custoRevisao(v: Veiculo): number {
  return Math.round(VEICULOS[v.tipo].precoNovo * DESGASTE.custoRevisaoSobrePreco);
}

/** Revisão geral: devolve a condição ao teto da idade. */
export function revisar(estado: GameState, id: string): Resultado {
  const v = estado.frota.find((x) => x.id === id);
  if (!v) return { ok: false, erro: 'Veículo não encontrado.' };
  const teto = tetoCondicao(v, estado.semana);
  if (v.condicao >= teto - 0.01) return { ok: false, erro: 'O veículo já está com a revisão em dia.' }; // fixo: tolerância de arredondamento
  const custo = custoRevisao(v);
  if (estado.caixa < custo) return { ok: false, erro: 'Caixa insuficiente para a revisão.' };
  const e = clonar(estado);
  e.frota.find((x) => x.id === id)!.condicao = teto;
  registrar(e, { categoria: 'revisao', descricao: `Revisão geral: ${VEICULOS[v.tipo].nome.toLowerCase()}`, valor: -custo, caixa: true, resultado: true });
  return { ok: true, estado: e };
}
