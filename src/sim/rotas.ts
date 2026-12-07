import { ATAQUE_RIVAL, CALENDARIO, CUSTOS_FIXOS, DIESEL, FILIAIS, JORNADAS, OPERACAO, SOBREPESO, VEICULOS, type DificuldadeId, type Jornada, type TipoCarga, type TipoImplemento } from './balance';
import { cidade, existeCidade } from './data/cidades';
import { liberarCavaloEm, montarConjuntos, valorMercado, type Conjunto } from './frota';
import { fatorCapacidadeEventos, riscoEsperado } from './eventos';
import { alocarMotoristasEm, equipeDoConjunto, equipeNova, motoristasPorCavalo, type EquipeConjunto } from './pessoas';
import { distanciaKm, pedagioViagem } from './geo';
import { demandaMercado, fatiaMercado, maturidade, origemGera, precoSpotTonelada } from './mercado';
import type { GameState, Resultado, Rota, Veiculo } from './tipos';

/* ───────────────────────── Simulação de uma rota ───────────────────────── */

export interface ParametrosRota {
  origemId: string;
  destinoId: string;
  carga: TipoCarga;
  semana: number;
  dificuldade: DificuldadeId;
  maturidade: number;
  conjuntos: readonly Conjunto[];
  contratoT?: number;
  precoContrato?: number;
  multaPorT?: number;
  /** Ruído de demanda (1 = esperado). */
  fatorDemanda?: number;
  /** Ruído de preço (1 = esperado). */
  fatorPreco?: number;
  rivalAtaca?: boolean;
  /** Responde ao ataque baixando o preço. */
  defesaPreco?: boolean;
  precoDiesel?: number;
  jornada?: Jornada;
  /** Equipe de cada conjunto (por id do cavalo). Sem equipe, assume motoristas novos contratados. */
  equipes?: Readonly<Record<string, EquipeConjunto>>;
  /** Fator de capacidade da semana por greve e chuva (1 = normal). */
  fatorCapacidade?: number;
  /** Fração da semana em que cada conjunto rodou (quebra, assalto). */
  disponibilidade?: Readonly<Record<string, number>>;
  sobrepeso?: boolean;
  /** Ocupação extra do frete de retorno (filial no destino). */
  bonusRetorno?: number;
}

export interface KmConjunto {
  cavaloId: string;
  km: number;
}

export interface SimulacaoRota {
  distanciaKm: number;
  capacidadeT: number;
  demandaSpotT: number;
  spotT: number;
  contratoT: number;
  contratoFaltaT: number;
  viagens: number;
  receitaSpot: number;
  receitaContrato: number;
  receitaRetorno: number;
  diesel: number;
  pedagio: number;
  manutencao: number;
  pneus: number;
  multa: number;
  receita: number;
  custosVariaveis: number;
  contribuicao: number;
  kmPorConjunto: KmConjunto[];
}

export function aceitaCarga(implemento: Veiculo | TipoImplemento, carga: TipoCarga): boolean {
  const tipo = typeof implemento === 'string' ? implemento : implemento.tipo;
  return VEICULOS[tipo].cargas.includes(carga);
}

/** Viagens de ida e volta possíveis por semana para um conjunto nesta distância. */
export function viagensMaximas(km: number, ocupacaoRetorno: number, horasSemana: number = JORNADAS.padrao.horasSemana): number {
  if (km <= 0) return 0;
  const horas = (2 * km) / OPERACAO.velocidadeMediaKmH + OPERACAO.horasTerminalPorPerna * (1 + ocupacaoRetorno);
  return horasSemana / horas;
}

export function equipeDe(p: Pick<ParametrosRota, 'equipes' | 'jornada'>, cavaloId: string): EquipeConjunto {
  return p.equipes?.[cavaloId] ?? equipeNova(p.jornada ?? 'padrao');
}

/** Núcleo único: usado tanto pela previsão (sem ruído) quanto pelo turno (com ruído). */
export function simularRota(p: ParametrosRota): SimulacaoRota {
  const km = distanciaKm(p.origemId, p.destinoId);
  const fatorDemanda = p.fatorDemanda ?? 1;
  const quedaPreco = p.defesaPreco ? ATAQUE_RIVAL.quedaPrecoDefendida : ATAQUE_RIVAL.quedaPreco;
  const fatorPreco = (p.fatorPreco ?? 1) * (p.rivalAtaca ? 1 - quedaPreco : 1);
  const diesel = p.precoDiesel ?? DIESEL.precoBase;
  const ocupMax = Math.min(1, OPERACAO.ocupacaoRetorno + (p.bonusRetorno ?? 0));
  const ocupRetBase = ocupMax * (0.5 + 0.5 * p.maturidade); // fixo: metade vem com a maturidade
  const fatorCarga = p.sobrepeso ? 1 + SOBREPESO.cargaExtra : 1;
  const fatorDesgaste = p.sobrepeso ? 1 + SOBREPESO.desgasteExtra : 1;
  const precoRetorno = precoSpotTonelada(p.destinoId, p.origemId, 'seca', p.semana) * OPERACAO.fatorPrecoRetorno * (p.fatorPreco ?? 1);
  const pedagioIda = pedagioViagem(p.origemId, p.destinoId);

  const linhas = p.conjuntos.map((c) => {
    const trazRetorno = aceitaCarga(c.implemento, 'seca');
    const ocup = trazRetorno ? ocupRetBase : 0;
    // O tempo de terminal da volta é reservado pela ocupação plena, para a capacidade não cair quando a rota amadurece.
    const horas = JORNADAS[p.jornada ?? 'padrao'].horasSemana * (p.fatorCapacidade ?? 1) * (p.disponibilidade?.[c.cavalo.id] ?? 1);
    const vMax = viagensMaximas(km, trazRetorno ? ocupMax : 0, horas);
    return { c, ocup, vMax, cap: vMax * VEICULOS[c.implemento.tipo].capacidadeT * fatorCarga };
  });
  const capacidadeT = linhas.reduce((s, l) => s + l.cap, 0);

  let demandaSpotT = demandaMercado(p.origemId, p.destinoId, p.carga, p.semana, p.dificuldade) * fatiaMercado(p.maturidade) * fatorDemanda;
  if (p.rivalAtaca) demandaSpotT *= 1 - (p.defesaPreco ? ATAQUE_RIVAL.quedaVolumeDefendida : ATAQUE_RIVAL.quedaVolume);
  const contratoPedidoT = p.contratoT ?? 0;
  const contratoT = Math.min(capacidadeT, contratoPedidoT);
  const spotT = Math.min(capacidadeT - contratoT, demandaSpotT);
  const transportadoT = contratoT + spotT;
  const uso = capacidadeT > 0 ? transportadoT / capacidadeT : 0;

  const precoSpot = precoSpotTonelada(p.origemId, p.destinoId, p.carga, p.semana) * fatorPreco;
  const r: SimulacaoRota = {
    distanciaKm: km,
    capacidadeT,
    demandaSpotT,
    spotT,
    contratoT,
    contratoFaltaT: contratoPedidoT - contratoT,
    viagens: 0,
    receitaSpot: spotT * precoSpot,
    receitaContrato: contratoT * (p.precoContrato ?? 0),
    receitaRetorno: 0,
    diesel: 0,
    pedagio: 0,
    manutencao: 0,
    pneus: 0,
    multa: (contratoPedidoT - contratoT) * (p.multaPorT ?? 0),
    receita: 0,
    custosVariaveis: 0,
    contribuicao: 0,
    kmPorConjunto: [],
  };

  for (const l of linhas) {
    const ec = VEICULOS[l.c.cavalo.tipo];
    const ei = VEICULOS[l.c.implemento.tipo];
    const viagens = l.vMax * uso;
    const kmRodados = viagens * 2 * km;
    const litros =
      viagens * (km / ei.kmPorLitro + km / (ei.kmPorLitro * (1 + OPERACAO.ganhoConsumoVazio * (1 - l.ocup)))) * equipeDe(p, l.c.cavalo.id).fatorConsumo;
    r.viagens += viagens;
    r.receitaRetorno += viagens * ei.capacidadeT * l.ocup * precoRetorno;
    r.diesel += litros * diesel;
    r.pedagio += viagens * 2 * pedagioIda * ei.fatorPedagio;
    r.manutencao += kmRodados * (ec.manutencaoPorKm + ei.manutencaoPorKm) * fatorDesgaste;
    r.pneus += kmRodados * (ec.pneusPorKm + ei.pneusPorKm) * fatorDesgaste;
    r.kmPorConjunto.push({ cavaloId: l.c.cavalo.id, km: kmRodados });
  }
  r.receita = r.receitaSpot + r.receitaContrato + r.receitaRetorno;
  r.custosVariaveis = r.diesel + r.pedagio + r.manutencao + r.pneus;
  r.contribuicao = r.receita - r.custosVariaveis - r.multa;
  return r;
}

/* ─────────────────────── Custos fixos dos conjuntos ─────────────────────── */

export interface CustosFixos {
  motoristas: number;
  estrutura: number;
  seguro: number;
  /** Depreciação por idade e pelos km rodados na semana. */
  depreciacao: number;
  /** Juros de financiamento + parcelas de arrendamento. */
  financiamento: number;
  total: number;
}

export function custosFixosConjuntos(p: Pick<ParametrosRota, 'conjuntos' | 'equipes' | 'jornada' | 'semana'>, kms: readonly KmConjunto[]): CustosFixos {
  const { conjuntos, semana } = p;
  const f: CustosFixos = { motoristas: 0, estrutura: 0, seguro: 0, depreciacao: 0, financiamento: 0, total: 0 };
  for (const c of conjuntos) {
    f.motoristas += equipeDe(p, c.cavalo.id).custoSemanal;
    f.estrutura += CUSTOS_FIXOS.estruturaPorCavaloSemana;
    const kmC = kms.find((k) => k.cavaloId === c.cavalo.id)?.km ?? 0;
    for (const v of [c.cavalo, c.implemento]) {
      const aq = v.aquisicao;
      if (aq.tipo === 'arrendado') {
        f.financiamento += aq.parcela;
        continue;
      }
      if (aq.tipo === 'financiado') f.financiamento += aq.saldo * aq.jurosSemanal;
      const valor = valorMercado(v, semana);
      f.seguro += (valor * VEICULOS[v.tipo].seguroAnual) / CALENDARIO.semanasPorAno;
      f.depreciacao += valor - valorMercado({ ...v, km: v.km + kmC }, semana + 1);
    }
  }
  f.total = f.motoristas + f.estrutura + f.seguro + f.depreciacao + f.financiamento;
  return f;
}

/* ───────────────────────────── Previsão ───────────────────────────── */

export interface Cenario {
  sim: SimulacaoRota;
  fixos: CustosFixos;
  /** Custo semanal esperado de quebras, assaltos e multas de fiscalização. */
  riscos: number;
  lucro: number;
  margem: number;
}

export interface Previsao {
  agora: Cenario;
  madura: Cenario;
  ataque: Cenario;
}

export function cenario(p: ParametrosRota): Cenario {
  const sim = simularRota(p);
  const fixos = custosFixosConjuntos(p, sim.kmPorConjunto);
  const riscos = p.conjuntos.reduce((s, c) => s + riscoEsperado(c, { ...p, jornada: p.jornada ?? 'padrao', sobrepeso: p.sobrepeso ?? false }), 0);
  const lucro = sim.contribuicao - fixos.total - riscos;
  return { sim, fixos, riscos, lucro, margem: sim.receita > 0 ? lucro / sim.receita : 0 };
}

/** Condições da semana que valem para qualquer rota entre estas cidades: diesel, eventos e filial no destino. */
export function contextoRota(e: GameState, origemId: string, destinoId: string) {
  return {
    precoDiesel: e.diesel,
    fatorCapacidade: fatorCapacidadeEventos(e, { origemId, destinoId }),
    bonusRetorno: pertoDeFilial(e, destinoId) ? FILIAIS.bonusRetornoComFilial : 0,
  };
}

/** Previsão semanal esperada (sem ruído) nos cenários: agora, rota madura e “se um rival atacar”. */
export function preverRota(base: Omit<ParametrosRota, 'fatorDemanda' | 'fatorPreco'>): Previsao {
  return {
    agora: cenario(base),
    madura: cenario({ ...base, rivalAtaca: false, maturidade: Math.max(base.maturidade, 1 - Math.exp(-4)) }), // fixo: ~4 constantes de tempo ≈ 98%
    ataque: cenario({ ...base, rivalAtaca: true }),
  };
}

/** Conjunto novo e quitado, para prever uma rota antes de ter o caminhão. */
export function conjuntoHipotetico(implemento: TipoImplemento, semana: number): Conjunto {
  const base = { fabricadoEm: semana, km: 0, condicao: 1, aquisicao: { tipo: 'proprio' as const } };
  return {
    cavalo: { ...base, id: 'hip-c', numero: 0, tipo: 'cavalo', acopladoA: 'hip-i' },
    implemento: { ...base, id: 'hip-i', numero: 0, tipo: implemento, acopladoA: 'hip-c' },
  };
}

/** Conjuntos da frota por id do cavalo. Montar a frota é caro: quem percorre várias rotas monta uma vez só. */
export function conjuntosPorCavalo(e: GameState): Map<string, Conjunto> {
  return new Map(montarConjuntos(e.frota).conjuntos.map((c) => [c.cavalo.id, c]));
}

/** Conjuntos de uma rota, ignorando os que não existem mais ou não levam a carga. */
export function conjuntosDaRotaEm(porCavalo: Map<string, Conjunto>, rota: Rota): Conjunto[] {
  return rota.conjuntos.map((id) => porCavalo.get(id)).filter((c): c is Conjunto => !!c && aceitaCarga(c.implemento, rota.carga));
}

export function conjuntosDaRota(e: GameState, rota: Rota): Conjunto[] {
  return conjuntosDaRotaEm(conjuntosPorCavalo(e), rota);
}

/** Equipes reais (motoristas da empresa e terceirizados) dos conjuntos, na jornada dada. */
export function equipesDe(e: GameState, conjuntos: readonly Conjunto[], jornada: Jornada): Record<string, EquipeConjunto> {
  const porCavalo = motoristasPorCavalo(e);
  const r: Record<string, EquipeConjunto> = {};
  for (const c of conjuntos) r[c.cavalo.id] = equipeDoConjunto(porCavalo.get(c.cavalo.id) ?? [], jornada, e.semana);
  return r;
}

/** Parâmetros de simulação de uma rota já aberta, como ela está hoje. */
export function parametrosDaRota(
  e: GameState,
  rota: Rota,
  conjuntos: readonly Conjunto[],
  jornada: Jornada = rota.jornada,
): Omit<ParametrosRota, 'fatorDemanda' | 'fatorPreco'> {
  const contrato = e.contratos.find((c) => c.rotaId === rota.id);
  return {
    ...contextoRota(e, rota.origemId, rota.destinoId),
    sobrepeso: rota.sobrepeso,
    rivalAtaca: e.ataques.some((a) => a.rotaId === rota.id),
    defesaPreco: rota.defesaPreco,
    jornada,
    equipes: equipesDe(e, conjuntos, jornada),
    origemId: rota.origemId,
    destinoId: rota.destinoId,
    carga: rota.carga,
    semana: e.semana,
    dificuldade: e.empresa.dificuldade,
    maturidade: maturidade(rota.semanasOperacao),
    conjuntos,
    contratoT: contrato?.toneladasSemana,
    precoContrato: contrato?.precoTonelada,
    multaPorT: contrato?.multaPorTonelada,
  };
}

export function preverRotaExistente(e: GameState, rota: Rota, conjuntos: readonly Conjunto[] = conjuntosDaRota(e, rota), jornada: Jornada = rota.jornada): Previsao {
  return preverRota(parametrosDaRota(e, rota, conjuntos, jornada));
}

/* ──────────────────────────── Panorama ──────────────────────────── */

/** Uma rota aberta resumida numa linha: o essencial para comparar a carteira inteira de uma vez. */
export interface LinhaPanorama {
  rota: Rota;
  /** Conjuntos rodando nela (já descontados os que não levam a carga). */
  conjuntos: number;
  distanciaKm: number;
  maturidade: number;
  receita: number;
  lucro: number;
  margem: number;
  comContrato: boolean;
  atacada: boolean;
  /** Sem conjunto: não fatura nada e perde maturidade. */
  parada: boolean;
}

export interface Panorama {
  linhas: readonly LinhaPanorama[];
  /** Somas da carteira na semana que vem, pela previsão de cada rota. */
  receita: number;
  lucro: number;
  margem: number;
  /** Soma só dos lucros negativos (valor negativo) e quantas rotas estão nele. */
  prejuizo: number;
  rotasNoPrejuizo: number;
}

/** Previsão da semana de cada rota aberta, com as somas da carteira. A ordem é a das rotas; quem ordena é a tela. */
export function panoramaRotas(e: GameState): Panorama {
  const porCavalo = conjuntosPorCavalo(e);
  const linhas = e.rotas.map((rota) => {
    const conjuntos = conjuntosDaRotaEm(porCavalo, rota);
    // Só o cenário de hoje: a lista não mostra rota madura nem ataque, e são dezenas de rotas por desenho.
    const agora = cenario(parametrosDaRota(e, rota, conjuntos));
    return {
      rota,
      conjuntos: conjuntos.length,
      distanciaKm: distanciaKm(rota.origemId, rota.destinoId),
      maturidade: maturidade(rota.semanasOperacao),
      receita: agora.sim.receita,
      lucro: agora.lucro,
      margem: agora.margem,
      comContrato: e.contratos.some((c) => c.rotaId === rota.id),
      atacada: e.ataques.some((a) => a.rotaId === rota.id),
      parada: conjuntos.length === 0,
    };
  });
  const receita = linhas.reduce((t, l) => t + l.receita, 0);
  const lucro = linhas.reduce((t, l) => t + l.lucro, 0);
  const noPrejuizo = linhas.filter((l) => l.lucro < 0);
  return {
    linhas,
    receita,
    lucro,
    margem: receita > 0 ? lucro / receita : 0,
    prejuizo: noPrejuizo.reduce((t, l) => t + l.lucro, 0),
    rotasNoPrejuizo: noPrejuizo.length,
  };
}

/* ───────────────────────────── Ações ───────────────────────────── */

function clonarRotas(e: GameState): GameState {
  return { ...e, rotas: e.rotas.map((r) => ({ ...r, conjuntos: [...r.conjuntos] })), motoristas: e.motoristas.map((m) => ({ ...m })) };
}

export function pertoDeFilial(e: GameState, cidadeId: string): boolean {
  return e.filiais.some((f) => distanciaKm(f.cidadeId, cidadeId) <= OPERACAO.raioFilialKm);
}

export function validarNovaRota(e: GameState, origemId: string, destinoId: string, carga: TipoCarga): string | null {
  if (!existeCidade(origemId) || !existeCidade(destinoId)) return 'Escolha a origem e o destino.';
  if (origemId === destinoId) return 'Origem e destino precisam ser diferentes.';
  if (distanciaKm(origemId, destinoId) < OPERACAO.distanciaMinimaKm) return 'Cidades perto demais para uma rota rodoviária de carreta.';
  if (!origemGera(origemId, carga)) return `${cidade(origemId).nome} não gera carga deste tipo.`;
  if (!pertoDeFilial(e, origemId) && !pertoDeFilial(e, destinoId))
    return `Origem ou destino precisa ficar a até ${OPERACAO.raioFilialKm} km de uma filial.`;
  if (e.rotas.some((r) => r.origemId === origemId && r.destinoId === destinoId && r.carga === carga)) return 'Você já opera esta rota.';
  return null;
}

export function novaRotaEm(e: GameState, origemId: string, destinoId: string, carga: TipoCarga): Rota {
  const rota: Rota = { id: `r${e.proximoId}`, origemId, destinoId, carga, criadaEm: e.semana, semanasOperacao: 0, conjuntos: [], jornada: 'padrao', sobrepeso: false, defesaPreco: false, protegidaAte: 0, ultima: null };
  e.proximoId += 1;
  e.rotas.push(rota);
  return rota;
}

/** Abre a rota; ela fica no fim de `estado.rotas`. */
export function criarRota(estado: GameState, origemId: string, destinoId: string, carga: TipoCarga): Resultado {
  const erro = validarNovaRota(estado, origemId, destinoId, carga);
  if (erro) return { ok: false, erro };
  const e = clonarRotas(estado);
  novaRotaEm(e, origemId, destinoId, carga);
  return { ok: true, estado: e };
}

export function excluirRota(estado: GameState, rotaId: string): Resultado {
  if (!estado.rotas.some((r) => r.id === rotaId)) return { ok: false, erro: 'Rota não encontrada.' };
  if (estado.contratos.some((c) => c.rotaId === rotaId)) return { ok: false, erro: 'A rota tem contrato ativo; só pode ser fechada quando ele terminar.' };
  const e = clonarRotas(estado);
  e.rotas = e.rotas.filter((r) => r.id !== rotaId);
  e.ataques = e.ataques.filter((a) => a.rotaId !== rotaId);
  alocarMotoristasEm(e);
  return { ok: true, estado: e };
}

export function atribuirConjunto(estado: GameState, rotaId: string, cavaloId: string): Resultado {
  const rota = estado.rotas.find((r) => r.id === rotaId);
  if (!rota) return { ok: false, erro: 'Rota não encontrada.' };
  const conj = montarConjuntos(estado.frota).conjuntos.find((c) => c.cavalo.id === cavaloId);
  if (!conj) return { ok: false, erro: 'Só conjuntos completos (cavalo + implemento) podem rodar.' };
  if (!aceitaCarga(conj.implemento, rota.carga)) return { ok: false, erro: `${VEICULOS[conj.implemento.tipo].nome} não leva esta carga.` };
  const e = clonarRotas(estado);
  liberarCavaloEm(e, cavaloId);
  e.rotas.find((r) => r.id === rotaId)!.conjuntos.push(cavaloId);
  alocarMotoristasEm(e);
  return { ok: true, estado: e };
}

export function retirarConjunto(estado: GameState, cavaloId: string): Resultado {
  const e = clonarRotas(estado);
  liberarCavaloEm(e, cavaloId);
  alocarMotoristasEm(e);
  return { ok: true, estado: e };
}

export function mudarSobrepeso(estado: GameState, rotaId: string, sobrepeso: boolean): Resultado {
  if (!estado.rotas.some((r) => r.id === rotaId)) return { ok: false, erro: 'Rota não encontrada.' };
  return { ok: true, estado: { ...estado, rotas: estado.rotas.map((r) => (r.id === rotaId ? { ...r, sobrepeso } : r)) } };
}

/** Cavalo → rota, para saber quem está alocado. */
export function rotaDoCavalo(e: GameState): Map<string, Rota> {
  const m = new Map<string, Rota>();
  for (const r of e.rotas) for (const id of r.conjuntos) m.set(id, r);
  return m;
}

