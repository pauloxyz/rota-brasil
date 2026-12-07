import { CALENDARIO, JORNADAS, NOTICIAS, PESSOAS, type Jornada } from './balance';
import { PRENOMES, SOBRENOMES } from './data/nomes';
import { distanciaKm } from './geo';
import type { Rng } from './rng';
import type { Candidato, GameState, Motorista, Noticia, Resultado, Rota, Veiculo } from './tipos';

const ehCavalo = (v: Veiculo) => v.tipo === 'cavalo';

const SEMANAS_POR_MES = CALENDARIO.semanasPorAno / 12; // fixo: meses no ano

/* ───────────────────────── Custos ───────────────────────── */

/** Custo semanal com encargos de um salário mensal. */
export function custoSemanalSalario(salarioMensal: number): number {
  return (salarioMensal / SEMANAS_POR_MES) * (1 + PESSOAS.encargos);
}

/** Valor da hora extra com encargos. */
export function valorHoraExtra(salarioMensal: number): number {
  const hora = salarioMensal / SEMANAS_POR_MES / PESSOAS.horasContratuaisSemana;
  return hora * (1 + PESSOAS.adicionalHoraExtra) * (1 + PESSOAS.encargos);
}

/** Custo semanal de um terceirizado cobrindo uma vaga (independe da jornada: ele cobra pela semana). */
export function custoTerceirizado(): number {
  const base = PESSOAS.salarioBaseMensal;
  return (custoSemanalSalario(base) + JORNADAS.padrao.horasExtrasPorMotorista * valorHoraExtra(base)) * PESSOAS.fatorCustoTerceirizado;
}

/** Custo de demitir sem justa causa: aviso prévio + multa sobre o FGTS acumulado. */
export function custoDemissao(m: Motorista, semana: number): number {
  const semanasCasa = Math.max(0, semana - m.contratadoEm);
  const salarioSemana = m.salarioMensal / SEMANAS_POR_MES;
  return Math.round(salarioSemana * PESSOAS.avisoPrevioSemanas + salarioSemana * semanasCasa * PESSOAS.fgtsSobreSalario * PESSOAS.multaFgts);
}

/* ───────────────────────── Atributos ───────────────────────── */

export function experiencia(m: Motorista, semana: number): number {
  return Math.min(1, m.experienciaInicial + Math.max(0, semana - m.contratadoEm) / PESSOAS.semanasParaExperienciaMaxima);
}

/** Multiplicador de consumo de diesel do motorista (menor é melhor). */
export function fatorConsumoMotorista(m: Motorista, semana: number): number {
  return 1 - PESSOAS.ganhoConsumoExperiencia * experiencia(m, semana) - PESSOAS.ganhoConsumoPorNivelTreino * m.nivelTreino;
}

/* ─────────────── Quem dirige o quê (vagas e alocação) ─────────────── */

export interface EquipeConjunto {
  motoristas: Motorista[];
  /** Vagas cobertas por terceirizados. */
  terceirizados: number;
  fatorConsumo: number;
  /** Custo semanal de pessoal do conjunto nesta jornada (salários, extras e terceirizados). */
  custoSemanal: number;
}

/** Equipe de um conjunto numa rota com a jornada dada. */
export function equipeDoConjunto(motoristasDoCavalo: readonly Motorista[], jornada: Jornada, semana: number): EquipeConjunto {
  const j = JORNADAS[jornada];
  const proprios = motoristasDoCavalo.slice(0, j.motoristas);
  const terceirizados = j.motoristas - proprios.length;
  const fatores = [...proprios.map((m) => fatorConsumoMotorista(m, semana)), ...Array.from({ length: terceirizados }, () => PESSOAS.fatorConsumoTerceirizado)];
  const custoProprios = proprios.reduce((s, m) => s + custoSemanalSalario(m.salarioMensal) + j.horasExtrasPorMotorista * valorHoraExtra(m.salarioMensal), 0);
  return {
    motoristas: proprios,
    terceirizados,
    fatorConsumo: fatores.reduce((s, f) => s + f, 0) / fatores.length,
    custoSemanal: custoProprios + terceirizados * custoTerceirizado(),
  };
}

const cacheEquipeNova = new Map<Jornada, EquipeConjunto>();

/** Equipe hipotética: motoristas novos contratados a preço de mercado (só depende de constantes). */
export function equipeNova(jornada: Jornada): EquipeConjunto {
  const pronta = cacheEquipeNova.get(jornada);
  if (pronta) return pronta;
  const novo: Motorista = {
    id: 'hip',
    nome: '',
    contratadoEm: 0,
    salarioMensal: PESSOAS.salarioBaseMensal,
    experienciaInicial: 0,
    nivelTreino: 0,
    satisfacao: 1,
    cavaloId: null,
  };
  const equipe = equipeDoConjunto(Array.from({ length: JORNADAS[jornada].motoristas }, () => novo), jornada, 0);
  cacheEquipeNova.set(jornada, equipe);
  return equipe;
}

export function motoristasPorCavalo(e: GameState): Map<string, Motorista[]> {
  const m = new Map<string, Motorista[]>();
  for (const mot of e.motoristas) {
    if (!mot.cavaloId) continue;
    const lista = m.get(mot.cavaloId);
    if (lista) lista.push(mot);
    else m.set(mot.cavaloId, [mot]);
  }
  return m;
}

/** Vagas por cavalo: o que a jornada da rota exige (1 se o cavalo está ocioso). */
export function vagasPorCavalo(e: GameState): Map<string, number> {
  const vagas = new Map<string, number>();
  for (const v of e.frota) if (ehCavalo(v)) vagas.set(v.id, 1);
  for (const r of e.rotas) for (const id of r.conjuntos) if (vagas.has(id)) vagas.set(id, JORNADAS[r.jornada].motoristas);
  return vagas;
}

/**
 * Coloca motoristas livres nas vagas abertas (primeiro nos caminhões que estão em rota) e solta quem sobra
 * em caminhão que não existe mais ou excede as vagas. Muta um estado já clonado.
 */
export function alocarMotoristasEm(e: GameState) {
  const vagas = vagasPorCavalo(e);
  const ocupacao = new Map<string, number>();
  for (const m of e.motoristas) {
    if (!m.cavaloId) continue;
    const usadas = ocupacao.get(m.cavaloId) ?? 0;
    if (!vagas.has(m.cavaloId) || usadas >= (vagas.get(m.cavaloId) ?? 0)) m.cavaloId = null;
    else ocupacao.set(m.cavaloId, usadas + 1);
  }
  const emRota = new Set(e.rotas.flatMap((r) => r.conjuntos));
  const ordem = [...vagas.keys()].sort((a, b) => Number(emRota.has(b)) - Number(emRota.has(a)));
  const livres = e.motoristas.filter((m) => !m.cavaloId);
  for (const cavaloId of ordem) {
    let abertas = (vagas.get(cavaloId) ?? 0) - (ocupacao.get(cavaloId) ?? 0);
    while (abertas > 0 && livres.length > 0) {
      livres.shift()!.cavaloId = cavaloId;
      abertas -= 1;
    }
  }
}

/* ───────────────────────── Ações ───────────────────────── */

function clonarPessoas(e: GameState): GameState {
  return {
    ...e,
    motoristas: e.motoristas.map((m) => ({ ...m })),
    candidatos: [...e.candidatos],
    lancamentosPendentes: [...e.lancamentosPendentes],
  };
}

function cobrar(e: GameState, categoria: 'contratacao' | 'treinamento' | 'rescisao', descricao: string, valor: number) {
  e.caixa -= valor;
  e.lancamentosPendentes.push({ categoria, descricao, valor: -valor, caixa: true, resultado: true });
}

export function contratar(estado: GameState, candidatoId: string): Resultado {
  const c = estado.candidatos.find((x) => x.id === candidatoId);
  if (!c) return { ok: false, erro: 'Candidato não está mais disponível.' };
  if (estado.caixa < PESSOAS.custoContratacao) return { ok: false, erro: 'Caixa insuficiente para os custos de contratação.' };
  const e = clonarPessoas(estado);
  e.candidatos = e.candidatos.filter((x) => x.id !== candidatoId);
  e.motoristas.push({
    id: `m${e.proximoId}`,
    nome: c.nome,
    contratadoEm: e.semana,
    salarioMensal: c.salarioPedido,
    experienciaInicial: c.experiencia,
    nivelTreino: 0,
    satisfacao: PESSOAS.satisfacaoBase,
    cavaloId: null,
  });
  e.proximoId += 1;
  cobrar(e, 'contratacao', `Contratação: exames e integração de ${c.nome}`, PESSOAS.custoContratacao);
  alocarMotoristasEm(e);
  return { ok: true, estado: e };
}

export function demitir(estado: GameState, motoristaId: string): Resultado {
  const m = estado.motoristas.find((x) => x.id === motoristaId);
  if (!m) return { ok: false, erro: 'Motorista não encontrado.' };
  const e = clonarPessoas(estado);
  e.motoristas = e.motoristas.filter((x) => x.id !== motoristaId);
  cobrar(e, 'rescisao', `Rescisão de ${m.nome}`, custoDemissao(m, e.semana));
  alocarMotoristasEm(e);
  return { ok: true, estado: e };
}

export function treinar(estado: GameState, motoristaId: string): Resultado {
  const m = estado.motoristas.find((x) => x.id === motoristaId);
  if (!m) return { ok: false, erro: 'Motorista não encontrado.' };
  if (m.nivelTreino >= PESSOAS.nivelTreinoMaximo) return { ok: false, erro: `${m.nome} já concluiu todos os treinamentos.` };
  if (estado.caixa < PESSOAS.custoTreinamento) return { ok: false, erro: 'Caixa insuficiente para o treinamento.' };
  const e = clonarPessoas(estado);
  const alvo = e.motoristas.find((x) => x.id === motoristaId)!;
  alvo.nivelTreino += 1;
  alvo.satisfacao = Math.min(1, alvo.satisfacao + PESSOAS.satisfacaoPorTreinamento);
  cobrar(e, 'treinamento', `Treinamento de direção econômica e defensiva: ${m.nome}`, PESSOAS.custoTreinamento);
  return { ok: true, estado: e };
}

export function darAumento(estado: GameState, motoristaId: string): Resultado {
  if (!estado.motoristas.some((x) => x.id === motoristaId)) return { ok: false, erro: 'Motorista não encontrado.' };
  const e = clonarPessoas(estado);
  const m = e.motoristas.find((x) => x.id === motoristaId)!;
  m.salarioMensal = Math.round(m.salarioMensal * (1 + PESSOAS.aumentoSalarial));
  return { ok: true, estado: e };
}

/** Coloca o motorista num cavalo (ou deixa sem caminhão, com cavaloId null). */
export function designarMotorista(estado: GameState, motoristaId: string, cavaloId: string | null): Resultado {
  if (!estado.motoristas.some((x) => x.id === motoristaId)) return { ok: false, erro: 'Motorista não encontrado.' };
  if (cavaloId && !estado.frota.some((v) => v.id === cavaloId && ehCavalo(v))) return { ok: false, erro: 'Caminhão não encontrado.' };
  const e = clonarPessoas(estado);
  const vagas = vagasPorCavalo(e);
  if (cavaloId) {
    const ocupantes = e.motoristas.filter((m) => m.cavaloId === cavaloId && m.id !== motoristaId);
    if (ocupantes.length >= (vagas.get(cavaloId) ?? 1)) {
      // troca: quem estava sai para dar lugar
      ocupantes[0]!.cavaloId = null;
    }
  }
  e.motoristas.find((x) => x.id === motoristaId)!.cavaloId = cavaloId;
  return { ok: true, estado: e };
}

export function mudarJornada(estado: GameState, rotaId: string, jornada: Jornada): Resultado {
  if (!estado.rotas.some((r) => r.id === rotaId)) return { ok: false, erro: 'Rota não encontrada.' };
  const e: GameState = {
    ...clonarPessoas(estado),
    rotas: estado.rotas.map((r) => (r.id === rotaId ? { ...r, jornada, conjuntos: [...r.conjuntos] } : { ...r, conjuntos: [...r.conjuntos] })),
  };
  alocarMotoristasEm(e);
  return { ok: true, estado: e };
}

/* ───────────────────────── Geração ───────────────────────── */

export function nomeAleatorio(rng: Rng): string {
  return `${rng.pick(PRENOMES)} ${rng.pick(SOBRENOMES)}`;
}

export function gerarCandidatos(e: GameState, rng: Rng) {
  for (let i = 0; i < PESSOAS.candidatosPorRodada; i++) {
    const experienciaCand = Math.round(rng.next() ** 1.5 * 100) / 100; // fixo: maioria com pouca experiência, centésimos
    const c: Candidato = {
      id: `c${e.proximoId}`,
      nome: nomeAleatorio(rng),
      experiencia: experienciaCand,
      salarioPedido: Math.round((PESSOAS.salarioBaseMensal * (PESSOAS.salarioPedidoMinimo + PESSOAS.pesoExperienciaNoSalario * experienciaCand)) / 10) * 10, // fixo: dezenas
      expiraEm: e.semana + PESSOAS.validadeCandidatoSemanas,
    };
    e.proximoId += 1;
    e.candidatos.push(c);
  }
}

export function noticiar(e: GameState, tipo: Noticia['tipo'], texto: string) {
  e.noticias.push({ semana: e.semana, tipo, texto });
  if (e.noticias.length > NOTICIAS.guardadas) e.noticias.splice(0, e.noticias.length - NOTICIAS.guardadas);
}

/* ───────────────────────── Turno ───────────────────────── */

/** Satisfação-alvo do motorista conforme salário, treino, jornada e distância da rota. */
export function satisfacaoAlvo(m: Motorista, rota: Rota | undefined): number {
  let alvo = PESSOAS.satisfacaoBase + PESSOAS.pesoSalarioNaSatisfacao * (m.salarioMensal / PESSOAS.salarioBaseMensal - 1) + PESSOAS.pesoTreinoNaSatisfacao * m.nivelTreino;
  if (rota) {
    alvo += JORNADAS[rota.jornada].efeitoSatisfacao;
    if (distanciaKm(rota.origemId, rota.destinoId) > PESSOAS.distanciaLongeDeCasaKm) alvo -= PESSOAS.penalidadeLongeDeCasa;
  }
  return Math.max(0, Math.min(1, alvo));
}

/** Atualiza satisfação, sorteia pedidos de demissão e renova candidatos. Muta um estado já clonado. */
export function processarPessoas(e: GameState, rng: Rng) {
  const rotaDoCavalo = new Map<string, Rota>();
  for (const r of e.rotas) for (const id of r.conjuntos) rotaDoCavalo.set(id, r);
  const saem: Motorista[] = [];
  for (const m of e.motoristas) {
    const rota = m.cavaloId ? rotaDoCavalo.get(m.cavaloId) : undefined;
    m.satisfacao += (satisfacaoAlvo(m, rota) - m.satisfacao) * PESSOAS.ajusteSatisfacaoSemanal;
    if (rng.chance(PESSOAS.rotatividadeBase + PESSOAS.rotatividadePorInsatisfacao * (1 - m.satisfacao))) saem.push(m);
  }
  if (saem.length > 0) {
    const fora = new Set(saem.map((m) => m.id));
    e.motoristas = e.motoristas.filter((m) => !fora.has(m.id));
    for (const m of saem) {
      e.desligamentos.push(e.semana);
      const rota = m.cavaloId ? rotaDoCavalo.get(m.cavaloId) : undefined;
      noticiar(e, 'ruim', `${m.nome} pediu demissão${rota ? '; um terceirizado cobre a vaga até você contratar' : ''}.`);
    }
  }
  e.desligamentos = e.desligamentos.filter((s) => s > e.semana - CALENDARIO.semanasPorAno);
  e.candidatos = e.candidatos.filter((c) => c.expiraEm > e.semana);
  if ((e.semana + 1) % PESSOAS.intervaloCandidatosSemanas === 0) gerarCandidatos(e, rng);
  alocarMotoristasEm(e);
}

/** Taxa de rotatividade dos últimos 12 meses (pedidos de demissão ÷ quadro atual). */
export function rotatividadeAnual(e: GameState): number {
  return e.motoristas.length > 0 ? e.desligamentos.length / e.motoristas.length : 0;
}

/** Conjuntos em rota sem motorista próprio suficiente. */
export function vagasDescobertas(e: GameState): number {
  const porCavalo = motoristasPorCavalo(e);
  const conj = new Set(e.frota.filter((v) => ehCavalo(v) && v.acopladoA).map((v) => v.id));
  let n = 0;
  for (const r of e.rotas) for (const id of r.conjuntos) if (conj.has(id)) n += Math.max(0, JORNADAS[r.jornada].motoristas - (porCavalo.get(id)?.length ?? 0));
  return n;
}
