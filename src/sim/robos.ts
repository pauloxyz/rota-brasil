/**
 * Jogadores automáticos para os testes de balanceamento. Usam só a API pública da simulação,
 * como um jogador usaria a interface. Não fazem parte do jogo.
 */
import { CREDITO, FILIAIS, IMPLEMENTO_PADRAO, OPERACAO, ROBOS, VEICULOS, type NivelId, type OpcaoInicialId, type TipoCarga, type TipoImplemento } from './balance';
import { diagnosticar, executarAcao } from './consultora';
import { aceitarOferta } from './contratos';
import { criarPartida } from './criar';
import { CIDADES, cidade } from './data/cidades';
import { abrirFilial } from './filiais';
import { limiteCredito, patrimonio, pedirRecuperacao, situacaoRecuperacao, tomarEmprestimo } from './financas';
import { acoplar, comprarVeiculo, montarConjuntos, type Conjunto } from './frota';
import { distanciaKm } from './geo';
import { cargasDaOrigem, precoSpotTonelada } from './mercado';
import { contratar, mudarJornada, vagasDescobertas } from './pessoas';
import { Rng } from './rng';
import {
  aceitaCarga,
  atribuirConjunto,
  conjuntoHipotetico,
  conjuntosDaRota,
  contextoRota,
  criarRota,
  mudarSobrepeso,
  pertoDeFilial,
  preverRota,
  preverRotaExistente,
  validarNovaRota,
  viagensMaximas,
} from './rotas';
import { avancarSemana } from './turno';
import type { GameState, Resultado } from './tipos';

export type PerfilRobo = 'sensato' | 'imprudente' | 'passivo';

const aplicar = (e: GameState, r: Resultado) => (r.ok ? r.estado : e);

/* ───────────────────────── Oportunidades de rota ───────────────────────── */

interface Oportunidade {
  rotaId: string | null;
  origemId: string;
  destinoId: string;
  carga: TipoCarga;
  agora: number;
  madura: number;
  receita: number;
}

const nota = (o: Oportunidade) => 0.3 * o.agora + 0.7 * o.madura; // fixo: peso do curto e do longo prazo

/** Ganho semanal de colocar o conjunto em cada rota existente ou nova (previsão sem ruído). */
function oportunidades(e: GameState, c: Conjunto, soExistentes = false, soCargaPrincipal = false): Oportunidade[] {
  const r: Oportunidade[] = [];
  for (const rota of e.rotas) {
    if (!aceitaCarga(c.implemento, rota.carga)) continue;
    const atuais = conjuntosDaRota(e, rota);
    const antes = preverRotaExistente(e, rota, atuais);
    const depois = preverRotaExistente(e, rota, [...atuais, c]);
    r.push({
      rotaId: rota.id,
      origemId: rota.origemId,
      destinoId: rota.destinoId,
      carga: rota.carga,
      agora: depois.agora.lucro - antes.agora.lucro,
      madura: depois.madura.lucro - antes.madura.lucro,
      receita: depois.agora.sim.receita - antes.agora.sim.receita,
    });
  }
  if (soExistentes) return r;
  for (const o of CIDADES) {
    if (!pertoDeFilial(e, o.id)) continue;
    for (const carga of cargasDaOrigem(o.id)) {
      if (!aceitaCarga(c.implemento, carga)) continue;
      if (soCargaPrincipal && carga === 'seca' && c.implemento.tipo !== IMPLEMENTO_PADRAO.seca) continue;
      for (const d of CIDADES) {
        if (validarNovaRota(e, o.id, d.id, carga)) continue;
        const p = preverRota({ ...contextoRota(e, o.id, d.id), origemId: o.id, destinoId: d.id, carga, semana: e.semana, dificuldade: e.empresa.dificuldade, maturidade: 0, conjuntos: [c] });
        r.push({ rotaId: null, origemId: o.id, destinoId: d.id, carga, agora: p.agora.lucro, madura: p.madura.lucro, receita: p.agora.sim.receita });
      }
    }
  }
  return r;
}

function colocar(e: GameState, c: Conjunto, o: Oportunidade): GameState {
  let rotaId = o.rotaId;
  if (!rotaId) {
    const r = criarRota(e, o.origemId, o.destinoId, o.carga);
    if (!r.ok) return e;
    e = r.estado;
    rotaId = e.rotas.at(-1)!.id;
  }
  return aplicar(e, atribuirConjunto(e, rotaId, c.cavalo.id));
}

const ociosos = (e: GameState) => {
  const em = new Set(e.rotas.flatMap((r) => r.conjuntos));
  return montarConjuntos(e.frota).conjuntos.filter((c) => !em.has(c.cavalo.id));
};

function comprarConjunto(e: GameState, impl: TipoImplemento, entradaPct: number, prazoSemanas: number, arrendar = false): GameState {
  const fin = arrendar ? { tipo: 'arrendamento' as const } : { tipo: 'financiamento' as const, entradaPct, prazoSemanas };
  const a = comprarVeiculo(e, 'cavalo', fin);
  if (!a.ok) return e;
  const b = comprarVeiculo(a.estado, impl, fin);
  if (!b.ok) return e;
  const [cav, imp] = b.estado.frota.slice(-2);
  return aplicar(b.estado, acoplar(b.estado, cav!.id, imp!.id));
}

/** Custo fixo semanal aproximado da empresa (para a reserva de caixa). */
function custoFixoSemanal(e: GameState): number {
  const conj = montarConjuntos(e.frota).conjuntos.length;
  const fixoConjunto = 4500; // fixo: ordem de grandeza de salário + seguro + estrutura + depreciação por conjunto
  return conj * fixoConjunto + e.filiais.length * FILIAIS.custoSemanal;
}

function entradaDe(impl: TipoImplemento, pct: number) {
  return (VEICULOS.cavalo.precoNovo + VEICULOS[impl].precoNovo) * pct;
}

/* ───────────────────────── Sensato ───────────────────────── */

function sensato(e: GameState): GameState {
  const p = ROBOS.sensato;
  if (e.crise && situacaoRecuperacao(e).pode) e = aplicar(e, pedirRecuperacao(e));

  // Conselhos da consultora (exceto fechar rota nova)
  for (const d of diagnosticar(e)) {
    const a = d.acao;
    if (!a || a.tipo === 'ir') continue;
    if (a.tipo === 'fechar-rota' || a.tipo === 'retirar') {
      const rotaId = a.tipo === 'fechar-rota' ? a.rotaId : e.rotas.find((r) => r.conjuntos.includes(a.cavaloId))?.id;
      const rota = e.rotas.find((r) => r.id === rotaId);
      if (!rota || e.semana - rota.criadaEm < p.idadeMinimaParaFechar) continue;
    }
    e = aplicar(e, executarAcao(e, a));
  }

  // Contratos que cabem
  for (const o of [...e.ofertas]) {
    const impl = IMPLEMENTO_PADRAO[o.carga];
    const km = distanciaKm(o.origemId, o.destinoId);
    const necessarios = Math.ceil(o.toneladasSemana / (viagensMaximas(km, 0) * VEICULOS[impl].capacidadeT));
    const livres = ociosos(e).filter((c) => aceitaCarga(c.implemento, o.carga)).length;
    const compraveis = Math.floor(Math.max(0, e.caixa - p.reservaSemanas * custoFixoSemanal(e)) / entradaDe(impl, p.entradaFinanciamento));
    const bomPreco = o.precoTonelada >= precoSpotTonelada(o.origemId, o.destinoId, o.carga, e.semana) * 0.95; // fixo: aceita até 5% abaixo do spot
    if (bomPreco && livres + compraveis >= necessarios && pertoDeFilial(e, o.origemId)) e = aplicar(e, aceitarOferta(e, o.id));
  }

  // Ocupa conjuntos ociosos
  for (const c of ociosos(e)) {
    const melhor = oportunidades(e, c).sort((a, b) => nota(b) - nota(a))[0];
    if (melhor && melhor.madura > p.lucroMinimoRota) e = colocar(e, c, melhor);
  }

  // Compra quando há boa oportunidade e caixa
  for (let i = 0; i < p.comprasPorSemana; i++) {
    if (e.crise || e.recuperacao && e.semana < e.recuperacao.ate) break;
    if (e.caixa < p.reservaSemanas * custoFixoSemanal(e)) break;
    let melhor: { impl: TipoImplemento; o: Oportunidade } | null = null;
    for (const impl of ['carreta', 'bitrem', 'rodotrem', 'bau-refrigerado'] as const) {
      const o = oportunidades(e, conjuntoHipotetico(impl, e.semana), false, true).sort((a, b) => nota(b) - nota(a))[0];
      if (o && (!melhor || nota(o) > nota(melhor.o))) melhor = { impl, o };
    }
    if (!melhor || melhor.o.madura < p.lucroMinimoCompra) break;
    const reserva = p.reservaSemanas * custoFixoSemanal(e);
    const financia = e.caixa - entradaDe(melhor.impl, p.entradaFinanciamento) >= reserva;
    const arrenda = !financia && e.caixa >= reserva && melhor.o.madura >= p.lucroMinimoCompra + p.folgaArrendamento;
    if (!financia && !arrenda) break;
    const antes = e.frota.length;
    e = comprarConjunto(e, melhor.impl, p.entradaFinanciamento, p.prazoFinanciamento, arrenda);
    if (e.frota.length === antes) break;
    const c = ociosos(e).find((x) => x.cavalo.id === e.frota.at(-2)!.id);
    if (c) e = colocar(e, c, melhor.o);
  }

  // Motoristas próprios nas vagas
  while (vagasDescobertas(e) > 0 && e.candidatos.length > 0) {
    const melhor = [...e.candidatos].sort((a, b) => b.experiencia - a.experiencia)[0]!;
    const r = contratar(e, melhor.id);
    if (!r.ok) break;
    e = r.estado;
  }

  // Filial em região nova quando a frota cresce
  const conj = montarConjuntos(e.frota).conjuntos.length;
  if (conj >= p.conjuntosPorFilial * e.filiais.length && e.caixa > FILIAIS.custoAbertura + p.reservaSemanas * custoFixoSemanal(e)) {
    const regioes = new Set(e.filiais.map((f) => cidade(f.cidadeId).regiao));
    let melhor: { id: string; v: number } | null = null;
    const hip = conjuntoHipotetico('carreta', e.semana);
    for (const c of CIDADES) {
      if (regioes.has(c.regiao) || c.peso < 5) continue; // fixo: só cidades com mercado relevante
      const teste = { ...e, filiais: [...e.filiais, { cidadeId: c.id, abertaEm: e.semana, sede: false }] };
      const melhorDaCidade = Math.max(
        ...CIDADES.filter((d) => d.id !== c.id && distanciaKm(c.id, d.id) >= OPERACAO.distanciaMinimaKm).flatMap((d) =>
          cargasDaOrigem(c.id).map((carga) => {
            const h = carga === 'seca' ? hip : conjuntoHipotetico(IMPLEMENTO_PADRAO[carga], e.semana);
            return preverRota({ ...contextoRota(teste, c.id, d.id), origemId: c.id, destinoId: d.id, carga, semana: e.semana, dificuldade: e.empresa.dificuldade, maturidade: 1, conjuntos: [h] }).madura.lucro;
          }),
        ),
      );
      if (!melhor || melhorDaCidade > melhor.v) melhor = { id: c.id, v: melhorDaCidade };
    }
    if (melhor) e = aplicar(e, abrirFilial(e, melhor.id));
  }
  return e;
}

/* ───────────────────────── Imprudente ───────────────────────── */

function imprudente(e: GameState, rng: Rng): GameState {
  const p = ROBOS.imprudente;
  if (e.crise && situacaoRecuperacao(e).pode) e = aplicar(e, pedirRecuperacao(e));
  // Crédito sempre que o caixa aperta
  if (e.caixa < p.caixaParaEmprestimo) {
    const lim = limiteCredito(e);
    if (lim >= CREDITO.valorMinimo) e = aplicar(e, tomarEmprestimo(e, lim, CREDITO.prazosSemanas[0]!));
  }
  // Aceita contrato a qualquer preço, além do que a frota entrega
  for (const o of [...e.ofertas]) {
    if (e.contratos.length >= p.contratosPorConjunto * Math.max(1, montarConjuntos(e.frota).conjuntos.length)) break;
    e = aplicar(e, aceitarOferta(e, o.id));
  }
  // Compra sempre que dá para pagar a entrada
  for (let i = 0; i < p.comprasPorSemana; i++) {
    const impl = rng.pick(['carreta', 'bitrem', 'rodotrem', 'bau-refrigerado'] as const);
    if (e.caixa < entradaDe(impl, p.entradaFinanciamento) + p.caixaMinimoCompra) break;
    e = comprarConjunto(e, impl, p.entradaFinanciamento, p.prazoFinanciamento);
  }
  // Ocupa pela maior receita, não pelo lucro
  for (const c of ociosos(e)) {
    const melhor = oportunidades(e, c).sort((a, b) => b.receita - a.receita)[0];
    if (melhor) e = colocar(e, c, melhor);
  }
  // Contrata o candidato mais barato
  while (vagasDescobertas(e) > 0 && e.candidatos.length > 0) {
    const barato = [...e.candidatos].sort((a, b) => a.salarioPedido - b.salarioPedido)[0]!;
    const r = contratar(e, barato.id);
    if (!r.ok) break;
    e = r.estado;
  }
  // Jornada sem descanso e excesso de peso em tudo
  for (const r of e.rotas) {
    if (r.jornada !== 'irregular') e = aplicar(e, mudarJornada(e, r.id, 'irregular'));
    if (!r.sobrepeso) e = aplicar(e, mudarSobrepeso(e, r.id, true));
  }
  // Filiais por vaidade
  if (e.filiais.length < p.filiaisMaximas && e.caixa > FILIAIS.custoAbertura * 2) {
    const livres = CIDADES.filter((c) => !e.filiais.some((f) => f.cidadeId === c.id));
    e = aplicar(e, abrirFilial(e, rng.pick(livres).id));
  }
  return e;
}

/* ───────────────────────── Passivo ───────────────────────── */

function passivo(e: GameState): GameState {
  if (e.semana !== 0) return e;
  for (const c of ociosos(e)) {
    const melhor = oportunidades(e, c).sort((a, b) => nota(b) - nota(a))[0];
    if (melhor) e = colocar(e, c, melhor);
  }
  return e;
}

/* ───────────────────────── Campanha ───────────────────────── */

export function jogarSemana(e: GameState, perfil: PerfilRobo, rng: Rng): GameState {
  if (e.encerrada) return e;
  const decidido = perfil === 'sensato' ? sensato(e) : perfil === 'imprudente' ? imprudente(e, rng) : passivo(e);
  return avancarSemana(decidido);
}

export interface PontoSerie {
  semana: number;
  caixa: number;
  patrimonio: number;
  conjuntos: number;
  nivel: NivelId;
}

export interface ResultadoCampanha {
  perfil: PerfilRobo;
  semente: number;
  opcao: OpcaoInicialId;
  semanas: number;
  falencia: number | null;
  recuperacao: number | null;
  /** Semana em que chegou a cada nível. */
  chegou: Partial<Record<NivelId, number>>;
  receita: number;
  resultado: number;
  margem: number;
  /** Margem de cada ano completo (52 semanas). */
  margemPorAno: number[];
  final: PontoSerie;
  serie: PontoSerie[];
}

function ponto(e: GameState): PontoSerie {
  return { semana: e.semana, caixa: e.caixa, patrimonio: patrimonio(e).liquido, conjuntos: montarConjuntos(e.frota).conjuntos.length, nivel: e.nivel };
}

export function jogarCampanha(perfil: PerfilRobo, semente: number, opcao: OpcaoInicialId = 'curitiba', semanas: number = ROBOS.semanas): ResultadoCampanha {
  let e = criarPartida({ nomeEmpresa: `Robô ${perfil}`, opcaoInicial: opcao, semente });
  const rng = new Rng(semente * 7919 + perfil.length); // fixo: semente própria do robô
  const chegou: Partial<Record<NivelId, number>> = {};
  const serie: PontoSerie[] = [ponto(e)];
  let receita = 0;
  let resultado = 0;
  const porAno: { receita: number; resultado: number }[] = [];
  let recuperacao: number | null = null;
  for (let s = 0; s < semanas && !e.encerrada; s++) {
    e = jogarSemana(e, perfil, rng);
    const h = e.historico.at(-1);
    if (h) {
      const rec = h.lancamentos.reduce((t, l) => t + (l.categoria === 'receita-frete' || l.categoria === 'receita-contrato' ? l.valor : 0), 0);
      const res = h.lancamentos.reduce((t, l) => t + (l.resultado && l.categoria !== 'desconto-recuperacao' ? l.valor : 0), 0);
      receita += rec;
      resultado += res;
      const ano = Math.floor(h.semana / 52); // fixo: semanas por ano
      porAno[ano] ??= { receita: 0, resultado: 0 };
      porAno[ano].receita += rec;
      porAno[ano].resultado += res;
    }
    if (e.recuperacao && recuperacao === null) recuperacao = e.recuperacao.pedidaEm;
    if (!(e.nivel in chegou) && e.nivel !== 'regional') chegou[e.nivel] = e.semana;
    if (e.semana % 13 === 0) serie.push(ponto(e)); // fixo: um ponto por trimestre
  }
  const anosCompletos = porAno.slice(0, Math.floor(e.semana / 52)); // fixo: semanas por ano
  return {
    perfil,
    semente,
    opcao,
    semanas: e.semana,
    falencia: e.encerrada ? e.encerrada.semana : null,
    recuperacao,
    chegou,
    receita,
    resultado,
    margem: receita > 0 ? resultado / receita : 0,
    margemPorAno: anosCompletos.map((a) => (a.receita > 0 ? a.resultado / a.receita : 0)),
    final: ponto(e),
    serie,
  };
}

