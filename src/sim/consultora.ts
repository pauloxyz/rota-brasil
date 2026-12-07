import { AGENDA, CONSULTORA, FILIAIS, JORNADAS, OPERACAO, PESSOAS, QUEBRA, type Jornada } from './balance';
import { cidade } from './data/cidades';
import { rival } from './data/rivais';
import { chanceQuebra } from './eventos';
import { proximasDespesas, semanasAteFalencia, situacaoRecuperacao } from './financas';
import { emRecuperacao } from './financas-calc';
import { custoSemanalFiliais, fecharFilial } from './filiais';
import { custoRescisao, rescindirContrato } from './contratos';
import { custoRevisao, devolverArrendado, montarConjuntos, multaDevolucao, precoRevenda, revisar, tetoCondicao, venderVeiculo, type Conjunto } from './frota';
import { distanciaKm } from './geo';
import { custoParado } from './planejador';
import { maturidade } from './mercado';
import { contratar, custoSemanalSalario, custoTerceirizado, mudarJornada, vagasDescobertas } from './pessoas';
import { ataqueNaRota, mudarDefesa } from './rivais';
import { aceitaCarga, atribuirConjunto, conjuntosDaRota, custosFixosConjuntos, equipesDe, excluirRota, mudarSobrepeso, preverRotaExistente, retirarConjunto } from './rotas';
import type { GameState, Resultado, Rota } from './tipos';

export type TelaConsultora = 'rotas' | 'frota' | 'pessoas' | 'financas' | 'mapa';

export type AcaoConsultora =
  | { tipo: 'jornada'; rotaId: string; jornada: Jornada }
  | { tipo: 'defesa'; rotaId: string; defesa: boolean }
  | { tipo: 'sobrepeso'; rotaId: string; sobrepeso: boolean }
  | { tipo: 'retirar'; cavaloId: string }
  | { tipo: 'fechar-rota'; rotaId: string }
  | { tipo: 'revisar'; veiculoIds: string[] }
  | { tipo: 'vender'; veiculoId: string }
  | { tipo: 'contratar'; candidatoId: string }
  | { tipo: 'fechar-filial'; cidadeId: string }
  | { tipo: 'colocar'; rotaId: string; cavaloId: string }
  | { tipo: 'rescindir'; contratoId: string }
  | { tipo: 'devolver'; veiculoId: string }
  | { tipo: 'ir'; tela: TelaConsultora };

export interface Diagnostico {
  /** Identifica o problema (para ignorar por algumas semanas). */
  chave: string;
  gravidade: 'alta' | 'media' | 'baixa';
  titulo: string;
  causa: string;
  /** Ganho semanal estimado da ação (0 quando não dá para estimar). */
  ganhoSemanal: number;
  acao: AcaoConsultora | null;
  rotuloAcao: string;
}

const brl = (v: number) => `R$ ${Math.round(v).toLocaleString('pt-BR')}`;
const pct = (v: number) => `${Math.round(v * 100)}%`; // fixo: porcentagem
const nomeRota = (r: Rota) => `${cidade(r.origemId).nome} → ${cidade(r.destinoId).nome}`;

/** Executa a ação sugerida. Ações de navegação ('ir') não mudam o estado. */
export function executarAcao(e: GameState, a: AcaoConsultora): Resultado {
  switch (a.tipo) {
    case 'jornada':
      return mudarJornada(e, a.rotaId, a.jornada);
    case 'defesa':
      return mudarDefesa(e, a.rotaId, a.defesa);
    case 'sobrepeso':
      return mudarSobrepeso(e, a.rotaId, a.sobrepeso);
    case 'retirar':
      return retirarConjunto(e, a.cavaloId);
    case 'fechar-rota':
      return excluirRota(e, a.rotaId);
    case 'revisar': {
      let atual = e;
      for (const id of a.veiculoIds) {
        const r = revisar(atual, id);
        if (!r.ok) return r;
        atual = r.estado;
      }
      return { ok: true, estado: atual };
    }
    case 'vender':
      return venderVeiculo(e, a.veiculoId);
    case 'contratar':
      return contratar(e, a.candidatoId);
    case 'fechar-filial':
      return fecharFilial(e, a.cidadeId);
    case 'colocar':
      return atribuirConjunto(e, a.rotaId, a.cavaloId);
    case 'rescindir':
      return rescindirContrato(e, a.contratoId);
    case 'devolver':
      return devolverArrendado(e, a.veiculoId);
    case 'ir':
      return { ok: true, estado: e };
  }
}

export function ignorarDiagnostico(e: GameState, chave: string): Resultado {
  return { ok: true, estado: { ...e, ignorados: { ...e.ignorados, [chave]: e.semana + CONSULTORA.ignorarSemanas } } };
}

/* ───────────────────────── Rotas ───────────────────────── */

interface Opcao {
  ganho: number;
  acao: AcaoConsultora;
  rotulo: string;
  porque: string;
}

function fixosDe(e: GameState, rota: Rota, conjuntos: readonly Conjunto[]) {
  return custosFixosConjuntos({ conjuntos, equipes: equipesDe(e, conjuntos, rota.jornada), jornada: rota.jornada, semana: e.semana }, []).total;
}

/** Explica, em uma frase, por que a rota dá prejuízo. */
function causaDaRota(e: GameState, rota: Rota): string {
  const prev = preverRotaExistente(e, rota).agora;
  const s = prev.sim;
  const partes: string[] = [];
  const ataque = ataqueNaRota(e, rota.id);
  if (ataque) partes.push(`${rival(ataque.rivalId).nome} está atacando a rota e derrubou volume e preço`);
  const ocioso = s.capacidadeT > 0 ? 1 - (s.spotT + s.contratoT) / s.capacidadeT : 0;
  if (ocioso > CONSULTORA.ociosidadeAlta) partes.push(`${pct(ocioso)} da capacidade roda sem carga (há mais caminhão que demanda)`);
  if (maturidade(rota.semanasOperacao) < CONSULTORA.maturidadeNova) partes.push('a rota ainda é nova e tem poucos clientes');
  const terc = Object.values(equipesDe(e, conjuntosDaRota(e, rota), rota.jornada)).reduce((t, q) => t + q.terceirizados, 0);
  if (terc > 0) partes.push(`${terc === 1 ? 'um motorista terceirizado' : `${terc} motoristas terceirizados`} custam mais que os próprios`);
  if (s.contratoFaltaT > 0) partes.push('falta caminhão para o volume do contrato e a multa pesa');
  if (partes.length === 0) {
    const custoKm = s.distanciaKm > 0 && s.viagens > 0 ? (s.custosVariaveis + prev.fixos.total) / (s.viagens * 2 * s.distanciaKm) : 0;
    partes.push(`o frete não cobre o custo de ${brl(custoKm)} por km rodado (diesel, pedágio, desgaste e custos fixos do conjunto)`);
  }
  return partes.join('; ');
}

function conjuntosOciosos(e: GameState): Conjunto[] {
  const emRota = new Set(e.rotas.flatMap((r) => r.conjuntos));
  return montarConjuntos(e.frota).conjuntos.filter((c) => !emRota.has(c.cavalo.id));
}

/** Rota sem caminhão: com contrato, a multa corre toda semana. */
function diagnosticarRotaParada(e: GameState, rota: Rota): Diagnostico | null {
  const nome = nomeRota(rota);
  const livre = conjuntosOciosos(e).find((c) => aceitaCarga(c.implemento, rota.carga));
  const contrato = e.contratos.find((c) => c.rotaId === rota.id);
  if (!contrato) {
    if (!livre) return null;
    return {
      chave: `parada:${rota.id}`,
      gravidade: 'baixa',
      titulo: `${nome} está sem caminhão`,
      causa: 'Parada, a rota perde maturidade e os clientes do spot. Há um conjunto ocioso que pode rodar nela.',
      ganhoSemanal: 0,
      acao: { tipo: 'colocar', rotaId: rota.id, cavaloId: livre.cavalo.id },
      rotuloAcao: 'Colocar o conjunto ocioso',
    };
  }
  const multaSemanal = contrato.toneladasSemana * contrato.multaPorTonelada;
  const ate = `${brl(multaSemanal)} de multa por semana, ${brl(multaSemanal * contrato.semanasRestantes)} até o fim (${contrato.semanasRestantes} semanas)`;
  if (livre)
    return {
      chave: `parada:${rota.id}`,
      gravidade: 'alta',
      titulo: `Contrato de ${nome} sem caminhão`,
      causa: `O contrato com ${contrato.cliente} exige ${contrato.toneladasSemana} t por semana e a rota está parada: ${ate}. Há um conjunto ocioso que pode atender.`,
      ganhoSemanal: multaSemanal,
      acao: { tipo: 'colocar', rotaId: rota.id, cavaloId: livre.cavalo.id },
      rotuloAcao: 'Colocar o conjunto ocioso',
    };
  const custo = custoRescisao(contrato);
  return {
    chave: `parada:${rota.id}`,
    gravidade: 'alta',
    titulo: `Contrato de ${nome} sem caminhão`,
    causa: `O contrato com ${contrato.cliente} exige ${contrato.toneladasSemana} t por semana e não há conjunto livre: ${ate}. Saídas: comprar um conjunto para a rota, tirar um de outra rota ou rescindir pagando ${brl(custo)}.`,
    ganhoSemanal: multaSemanal,
    acao: { tipo: 'rescindir', contratoId: contrato.id },
    rotuloAcao: `Rescindir o contrato (multa de ${brl(custo)})`,
  };
}

function diagnosticarRota(e: GameState, rota: Rota): Diagnostico | null {
  const conjuntos = conjuntosDaRota(e, rota);
  if (conjuntos.length === 0) return diagnosticarRotaParada(e, rota);
  const prev = preverRotaExistente(e, rota, conjuntos);
  const lucro = prev.agora.lucro;
  if (lucro >= 0) return null;
  const nome = nomeRota(rota);
  const opcoes: Opcao[] = [];

  for (const j of ['padrao', 'estendida', 'dupla'] as const) {
    if (j === rota.jornada) continue;
    const l = preverRotaExistente(e, rota, conjuntos, j).agora.lucro;
    opcoes.push({ ganho: l - lucro, acao: { tipo: 'jornada', rotaId: rota.id, jornada: j }, rotulo: `Mudar jornada para ${JORNADAS[j].nome}`, porque: `a jornada ${JORNADAS[j].nome.toLowerCase()} rende mais nesta distância` });
  }
  if (ataqueNaRota(e, rota.id)) {
    const l = preverRotaExistente({ ...e, rotas: e.rotas.map((r) => (r.id === rota.id ? { ...r, defesaPreco: !r.defesaPreco } : r)) }, { ...rota, defesaPreco: !rota.defesaPreco }, conjuntos).agora.lucro;
    opcoes.push({
      ganho: l - lucro,
      acao: { tipo: 'defesa', rotaId: rota.id, defesa: !rota.defesaPreco },
      rotulo: rota.defesaPreco ? 'Parar de responder no preço' : 'Responder ao rival no preço',
      porque: rota.defesaPreco ? 'a guerra de preço custa mais do que o volume que ela segura' : 'baixar o preço segura clientes e faz o rival desistir antes',
    });
  }
  if (rota.sobrepeso) {
    const l = preverRotaExistente(e, { ...rota, sobrepeso: false }, conjuntos).agora.lucro;
    opcoes.push({ ganho: l - lucro, acao: { tipo: 'sobrepeso', rotaId: rota.id, sobrepeso: false }, rotulo: 'Carregar dentro do limite de peso', porque: 'multas e desgaste do excesso de peso custam mais do que a carga extra' });
  }
  if (conjuntos.length > 1) {
    const ultimo = conjuntos.at(-1)!;
    const resto = conjuntos.slice(0, -1);
    // Conta o conjunto liberado como reaproveitado em outra rota ou vendido (o alerta de parados cobra isso depois).
    const l = preverRotaExistente(e, rota, resto).agora.lucro;
    opcoes.push({
      ganho: l - lucro,
      acao: { tipo: 'retirar', cavaloId: ultimo.cavalo.id },
      rotulo: 'Retirar um conjunto da rota',
      porque: 'há caminhão demais para a carga; o conjunto retirado pode ir para outra rota ou ser vendido',
    });
  }
  if (!e.contratos.some((c) => c.rotaId === rota.id)) {
    const l = -fixosDe(e, rota, conjuntos);
    opcoes.push({
      ganho: l - lucro,
      acao: { tipo: 'fechar-rota', rotaId: rota.id },
      rotulo: 'Fechar a rota',
      porque: 'a rota não paga nem o diesel e o pedágio; parado, o conjunto perde menos',
    });
  }
  const melhor = opcoes.sort((a, b) => b.ganho - a.ganho)[0];
  const causa = `Prejuízo previsto de ${brl(-lucro)} por semana: ${causaDaRota(e, rota)}.`;
  if (melhor && melhor.ganho >= CONSULTORA.ganhoMinimoSemanal) {
    return {
      chave: `rota:${rota.id}`,
      gravidade: lucro < -melhor.ganho / 2 ? 'alta' : 'media', // fixo: metade do ganho
      titulo: `${nome} dá prejuízo`,
      causa: `${causa} Sugestão: ${melhor.porque}.`,
      ganhoSemanal: melhor.ganho,
      acao: melhor.acao,
      rotuloAcao: melhor.rotulo,
    };
  }
  const madura = prev.madura.lucro;
  if (maturidade(rota.semanasOperacao) < CONSULTORA.maturidadeNova && madura > 0)
    return {
      chave: `rota:${rota.id}`,
      gravidade: 'baixa',
      titulo: `${nome} ainda está amadurecendo`,
      causa: `${causa} Quando madura, a previsão é de lucro de ${brl(madura)} por semana: vale esperar.`,
      ganhoSemanal: 0,
      acao: null,
      rotuloAcao: '',
    };
  return {
    chave: `rota:${rota.id}`,
    gravidade: 'media',
    titulo: `${nome} não paga os custos fixos`,
    causa: `${causa} A rota cobre a viagem, mas não o conjunto parado na garagem. Procure uma rota mais longa, outra carga ou um contrato para estes caminhões.`,
    ganhoSemanal: 0,
    acao: { tipo: 'ir', tela: 'rotas' },
    rotuloAcao: 'Ver rotas e ofertas',
  };
}

/** Não oferece botão para ação que vai falhar: explica o motivo no lugar. */
function viavel(e: GameState, x: Diagnostico): Diagnostico {
  if (!x.acao || x.acao.tipo === 'ir') return x;
  const r = executarAcao(e, x.acao);
  if (r.ok) return x;
  return { ...x, acao: null, rotuloAcao: '', causa: `${x.causa} Agora não dá para ${x.rotuloAcao.toLowerCase()}: ${r.erro}` };
}

/* ───────────────────────── Diagnóstico geral ───────────────────────── */

const ORDEM = { alta: 0, media: 1, baixa: 2 } as const;

export function diagnosticar(e: GameState): Diagnostico[] {
  const d: Diagnostico[] = [];

  // Caixa
  let caixaApertado = false;
  const prazo = semanasAteFalencia(e);
  if (prazo !== null) {
    const rj = situacaoRecuperacao(e);
    d.push({
      chave: 'crise',
      gravidade: 'alta',
      titulo: `Crise de caixa: ${prazo} ${prazo === 1 ? 'semana' : 'semanas'} até a falência`,
      causa: rj.pode
        ? 'O caixa passou do limite do cheque especial. Venda ativos parados, feche o que dá prejuízo ou peça recuperação judicial.'
        : `O caixa passou do limite do cheque especial. ${rj.motivo}`,
      ganhoSemanal: 0,
      acao: { tipo: 'ir', tela: 'financas' },
      rotuloAcao: 'Ver finanças',
    });
  } else {
    const n = Math.min(CONSULTORA.janelaQueimaSemanas, e.historico.length);
    const variacao = e.historico.slice(-n).reduce((s, h) => s + h.caixaFinal - h.caixaInicial, 0) / Math.max(1, n);
    caixaApertado = n > 0 && variacao < 0 && e.caixa > 0 && e.caixa / -variacao < CONSULTORA.semanasCaixaAlerta;
    if (caixaApertado)
      d.push({
        chave: 'caixa',
        gravidade: 'alta',
        titulo: `O caixa acaba em ~${Math.max(1, Math.floor(e.caixa / -variacao))} semanas`,
        causa: `Nas últimas ${n} semanas o caixa caiu em média ${brl(-variacao)} por semana. Corte o que dá prejuízo ou reforce o caixa com capital de giro${emRecuperacao(e) ? ' (bloqueado durante a recuperação)' : ''}.`,
        ganhoSemanal: 0,
        acao: { tipo: 'ir', tela: 'financas' },
        rotuloAcao: 'Ver finanças',
      });
  }

  const emCrise = prazo !== null || caixaApertado;

  // Caixa parado: dinheiro na conta não rende, e a frota inteira já está na rua.
  const frota = montarConjuntos(e.frota);
  const custoFixoSemana = frota.conjuntos.reduce((t, c) => t + custoParado(e, c), 0) + custoSemanalFiliais(e);
  const tudoRodando = frota.conjuntos.length > 0 && frota.avulsos.length === 0 && conjuntosOciosos(e).length === 0;
  if (!emCrise && tudoRodando && e.caixa > CONSULTORA.semanasCaixaOcioso * custoFixoSemana) {
    d.push({
      chave: 'caixa-parado',
      gravidade: 'baixa',
      titulo: 'Caixa parado demais',
      causa: `São ${brl(e.caixa)} em caixa, ${Math.floor(e.caixa / custoFixoSemana)} semanas de custo fixo, e toda a frota já está rodando. Dinheiro parado não rende: um conjunto a mais numa rota boa se paga em alguns meses.`,
      ganhoSemanal: 0,
      acao: { tipo: 'ir', tela: 'frota' },
      rotuloAcao: 'Ver a frota',
    });
  }

  // IPVA chegando
  const ipva = proximasDespesas(e, AGENDA.avisoIpvaSemanas).filter((x) => x.tipo === 'ipva');
  if (ipva.length > 0) {
    const total = -ipva.reduce((t, x) => t + x.valor, 0);
    const curto = e.caixa < total;
    d.push({
      chave: 'ipva',
      gravidade: curto ? 'alta' : 'baixa',
      titulo: `IPVA de ${brl(total)} nas próximas ${AGENDA.avisoIpvaSemanas} semanas`,
      causa: curto
        ? 'O caixa atual não cobre as parcelas do IPVA da frota. Segure compras e reforce o caixa antes do vencimento.'
        : 'As parcelas do IPVA da frota vencem em breve. Conte com essa saída antes de comprar ou abrir filial.',
      ganhoSemanal: 0,
      acao: { tipo: 'ir', tela: 'financas' },
      rotuloAcao: 'Ver a agenda de despesas',
    });
  }

  // Rotas com prejuízo
  for (const r of e.rotas) {
    const x = diagnosticarRota(e, r);
    if (x) d.push(x);
  }

  // Jornada ilegal mesmo em rota lucrativa
  for (const r of e.rotas) {
    if (JORNADAS[r.jornada].legal || r.conjuntos.length === 0 || d.some((x) => x.chave === `rota:${r.id}`)) continue;
    d.push({
      chave: `jornada:${r.id}`,
      gravidade: 'media',
      titulo: `${nomeRota(r)} roda fora da lei do descanso`,
      causa: `Cada fiscalização custa ${brl(PESSOAS.multaJornada)} de multa por motorista e a satisfação da equipe cai.`,
      ganhoSemanal: 0,
      acao: { tipo: 'jornada', rotaId: r.id, jornada: 'padrao' },
      rotuloAcao: 'Voltar para a jornada padrão',
    });
  }

  // Conjuntos parados
  const { conjuntos, avulsos } = montarConjuntos(e.frota);
  const emRota = new Set(e.rotas.flatMap((r) => r.conjuntos));
  const parados = conjuntos.filter((c) => !emRota.has(c.cavalo.id));
  if (parados.length > 0) {
    const custo = custosFixosConjuntos({ conjuntos: parados, semana: e.semana }, []).total;
    d.push({
      chave: 'parados',
      gravidade: 'media',
      titulo: parados.length === 1 ? 'Um conjunto está parado' : `${parados.length} conjuntos estão parados`,
      causa: `Salários, seguro, estrutura e depreciação correm rodando ou não: ${brl(custo)} por semana ${
        parados.length === 1 ? 'com este conjunto parado' : 'com estes conjuntos parados'
      }. O planejador de rotas abre a melhor rota livre para cada um de uma vez; o que sobrar, venda.`,
      ganhoSemanal: custo,
      acao: { tipo: 'ir', tela: 'rotas' },
      rotuloAcao: 'Ver o planejador de rotas',
    });
  }
  for (const v of avulsos) {
    if (v.aquisicao.tipo === 'arrendado') {
      d.push({
        chave: `avulso:${v.id}`,
        gravidade: 'media',
        titulo: 'Veículo arrendado sem par na garagem',
        causa: `Sem par para formar conjunto, ele custa ${brl(v.aquisicao.parcela)} de parcela por semana sem rodar. Compre o par ou devolva ao arrendador (multa de ${brl(multaDevolucao(v))}).`,
        ganhoSemanal: v.aquisicao.parcela,
        acao: { tipo: 'devolver', veiculoId: v.id },
        rotuloAcao: 'Devolver ao arrendador',
      });
      continue;
    }
    d.push({
      chave: `avulso:${v.id}`,
      gravidade: 'baixa',
      titulo: `Veículo sem par na garagem`,
      causa: `Sem cavalo ou implemento para formar conjunto, ele só gera seguro e depreciação. Venda rende ${brl(precoRevenda(v, e.semana))}.`,
      ganhoSemanal: 0,
      acao: { tipo: 'vender', veiculoId: v.id },
      rotuloAcao: 'Vender',
    });
  }

  // Desgaste. Um alerta por conjunto viraria uma parede de avisos iguais numa frota grande,
  // então os conjuntos gastos entram num alerta só, com a conta somada.
  const custoMedioQuebra = (QUEBRA.reparoMin + QUEBRA.reparoMax) / 2; // fixo: média do intervalo
  const gastosPorConjunto = conjuntos
    .map((c) => ({ c, ch: chanceQuebra(c), veiculos: [c.cavalo, c.implemento].filter((v) => v.condicao < tetoCondicao(v, e.semana) - 0.01) })) // fixo: tolerância de arredondamento
    .filter((x) => x.ch >= CONSULTORA.chanceQuebraAlerta && x.veiculos.length > 0)
    .sort((a, b) => b.ch - a.ch);
  if (gastosPorConjunto.length > 0) {
    const custoDe = (x: (typeof gastosPorConjunto)[number]) => x.veiculos.reduce((t, v) => t + custoRevisao(v), 0);
    const total = gastosPorConjunto.reduce((t, x) => t + custoDe(x), 0);
    // Revisar tudo é tudo ou nada: se o caixa não cobre, a ação leva só os conjuntos que cabem,
    // do mais arriscado para o menos, em vez de virar um botão que falha.
    const cabem: typeof gastosPorConjunto = [];
    let gasto = 0;
    for (const x of gastosPorConjunto) {
      if (gasto + custoDe(x) > e.caixa) break;
      cabem.push(x);
      gasto += custoDe(x);
    }
    const alvo = cabem.length > 0 ? cabem : gastosPorConjunto;
    const veiculos = alvo.flatMap((x) => x.veiculos);
    const risco = gastosPorConjunto.reduce((t, x) => t + x.ch, 0);
    const pior = gastosPorConjunto[0]!.ch;
    const um = gastosPorConjunto.length === 1;
    const parcial = alvo.length < gastosPorConjunto.length;
    d.push({
      chave: 'quebra',
      gravidade: 'baixa',
      titulo: um ? `Risco alto de quebra (${pct(pior)} por semana)` : `${gastosPorConjunto.length} conjuntos com risco alto de quebra (até ${pct(pior)} por semana)`,
      causa: `O desgaste aumenta a chance de quebrar na estrada: guincho, reparo de até ${brl(QUEBRA.reparoMax)} e dias parado. ${
        um ? `Uma revisão custa ${brl(total)}` : `Revisar os ${gastosPorConjunto.length} custa ${brl(total)}`
      } e devolve a condição.${parcial ? ` O caixa cobre ${alvo.length === 1 ? 'um deles' : `${alvo.length} deles`} agora, começando pelo mais arriscado.` : ''}`,
      ganhoSemanal: risco * custoMedioQuebra,
      acao: { tipo: 'revisar', veiculoIds: veiculos.map((v) => v.id) },
      rotuloAcao: um
        ? veiculos.length > 1
          ? 'Revisar o conjunto'
          : 'Fazer revisão'
        : parcial
          ? `Revisar ${alvo.length === 1 ? 'o mais arriscado' : `os ${alvo.length} mais arriscados`}`
          : `Revisar os ${alvo.length} conjuntos`,
    });
  }

  // Terceirizados
  const vagas = vagasDescobertas(e);
  if (vagas > 0) {
    const melhor = [...e.candidatos].sort((a, b) => b.experiencia - a.experiencia)[0];
    d.push({
      chave: 'terceirizados',
      gravidade: 'media',
      titulo: vagas === 1 ? 'Uma vaga coberta por terceirizado' : `${vagas} vagas cobertas por terceirizados`,
      causa: melhor
        ? `Cada terceirizado custa ${brl(custoTerceirizado())} por semana; um motorista próprio custa cerca de ${brl(custoSemanalSalario(melhor.salarioPedido))} e ganha experiência.`
        : `Cada terceirizado custa ${brl(custoTerceirizado())} por semana. Não há candidatos agora; novos chegam em breve.`,
      ganhoSemanal: melhor ? custoTerceirizado() - custoSemanalSalario(melhor.salarioPedido) : 0,
      acao: melhor ? { tipo: 'contratar', candidatoId: melhor.id } : { tipo: 'ir', tela: 'pessoas' },
      rotuloAcao: melhor ? `Contratar ${melhor.nome}` : 'Ver pessoas',
    });
  }

  // Filiais sem uso
  for (const f of e.filiais) {
    if (f.sede || e.semana - f.abertaEm < CONSULTORA.ignorarSemanas) continue;
    const usada = e.rotas.some((r) => distanciaKm(f.cidadeId, r.origemId) <= OPERACAO.raioFilialKm || distanciaKm(f.cidadeId, r.destinoId) <= OPERACAO.raioFilialKm);
    if (usada) continue;
    d.push({
      chave: `filial:${f.cidadeId}`,
      gravidade: 'media',
      titulo: `Filial de ${cidade(f.cidadeId).nome} sem rotas`,
      causa: `Nenhuma rota passa a menos de ${OPERACAO.raioFilialKm} km dela, mas ela custa ${brl(FILIAIS.custoSemanal)} por semana. Abra rotas na região ou feche (custa ${brl(FILIAIS.custoEncerramento)}).`,
      ganhoSemanal: FILIAIS.custoSemanal,
      acao: { tipo: 'fechar-filial', cidadeId: f.cidadeId },
      rotuloAcao: 'Fechar filial',
    });
  }

  return d
    .filter((x) => (e.ignorados[x.chave] ?? -1) < e.semana)
    .map((x) => viavel(e, x))
    .sort((a, b) => ORDEM[a.gravidade] - ORDEM[b.gravidade] || b.ganhoSemanal - a.ganhoSemanal);
}
