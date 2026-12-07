import { ARRENDAMENTO, ASSALTO, ATAQUE_RIVAL, CALENDARIO, CONTRATOS, CUSTOS_FIXOS, DESGASTE, FISCALIZACAO, HISTORICO, IPVA, JORNADAS, MERCADO, QUEBRA, SOBREPESO, VEICULOS } from './balance';
import { chanceAssalto, chanceQuebra, multaSeFiscalizado, processarEventosGlobais } from './eventos';
import { custoSemanalFiliais } from './filiais';
import { parcelaIpva } from './financas-calc';
import { processarFinancas, verificarSolvencia } from './financas';
import { gerarOfertas } from './contratos';
import { processarRivais, talvezRenovar } from './rivais';
import { ehCavalo, valorMercado } from './frota';
import { maturidade } from './mercado';
import { Rng } from './rng';
import { custoSemanalSalario, custoTerceirizado, alocarMotoristasEm, noticiar, processarPessoas, valorHoraExtra } from './pessoas';
import { conjuntosDaRota, contextoRota, equipesDe, simularRota } from './rotas';
import type { CategoriaLancamento, GameState, Lancamento, ResumoSemana, Veiculo } from './tipos';

/** Soma lançamentos de mesma categoria/descrição/rota, para manter o resumo enxuto. */
class Acumulador {
  private mapa = new Map<string, Lancamento>();
  constructor(private lista: Lancamento[]) {}
  somar(base: Omit<Lancamento, 'valor'>, valor: number) {
    if (valor === 0) return;
    const chave = `${base.categoria}|${base.descricao}|${base.rotaId ?? ''}`;
    const atual = this.mapa.get(chave);
    if (atual) atual.valor += valor;
    else {
      const l: Lancamento = { ...base, valor };
      this.mapa.set(chave, l);
      this.lista.push(l);
    }
  }
}

const DESPESA = { caixa: true, resultado: true } as const;

interface Ocorrencias {
  quebras: number;
  assaltos: number;
  multasJornada: number;
  multasPeso: number;
}

function operarRotas(e: GameState, rng: Rng, acc: Acumulador, oc: Ocorrencias) {
  const porId = new Map(e.frota.map((v) => [v.id, v]));
  for (const rota of e.rotas) {
    const conjuntos = conjuntosDaRota(e, rota);
    rota.conjuntos = conjuntos.map((c) => c.cavalo.id); // descarta referências inválidas
    const contrato = e.contratos.find((c) => c.rotaId === rota.id);
    const mat = maturidade(rota.semanasOperacao);
    const equipes = equipesDe(e, conjuntos, rota.jornada);
    const rotaId = rota.id;

    // Ocorrências por conjunto: quebra, assalto, fiscalização
    const disponibilidade: Record<string, number> = {};
    for (const c of conjuntos) {
      let disp = 1;
      if (rng.chance(chanceQuebra(c))) {
        disp *= QUEBRA.disponibilidade;
        oc.quebras += 1;
        acc.somar({ categoria: 'quebra', descricao: 'Quebras: guincho e reparo', ...DESPESA, rotaId }, -rng.range(QUEBRA.reparoMin, QUEBRA.reparoMax));
      }
      if (rng.chance(chanceAssalto(rota))) {
        disp *= ASSALTO.disponibilidade;
        oc.assaltos += 1;
        acc.somar({ categoria: 'assalto', descricao: 'Assalto de carga: franquia do seguro', ...DESPESA, rotaId }, -ASSALTO.franquia);
      }
      if (multaSeFiscalizado(rota) > 0 && rng.chance(FISCALIZACAO.chanceSemana)) {
        if (!JORNADAS[rota.jornada].legal) {
          oc.multasJornada += 1;
          acc.somar({ categoria: 'multa-jornada', descricao: 'Multa por descumprir a lei do descanso', ...DESPESA, rotaId }, -multaSeFiscalizado({ jornada: rota.jornada, sobrepeso: false }));
        }
        if (rota.sobrepeso) {
          oc.multasPeso += 1;
          acc.somar({ categoria: 'multa-peso', descricao: 'Multa por excesso de peso', ...DESPESA, rotaId }, -FISCALIZACAO.multaPeso);
        }
      }
      disponibilidade[c.cavalo.id] = disp;
    }

    const atacada = e.ataques.some((a) => a.rotaId === rota.id);
    const sim = simularRota({
      ...contextoRota(e, rota.origemId, rota.destinoId),
      rivalAtaca: atacada,
      defesaPreco: rota.defesaPreco,
      disponibilidade,
      sobrepeso: rota.sobrepeso,
      jornada: rota.jornada,
      equipes,
      origemId: rota.origemId,
      destinoId: rota.destinoId,
      carga: rota.carga,
      semana: e.semana,
      dificuldade: e.empresa.dificuldade,
      maturidade: mat,
      conjuntos,
      contratoT: contrato?.toneladasSemana,
      precoContrato: contrato?.precoTonelada,
      multaPorT: contrato?.multaPorTonelada,
      fatorDemanda: 1 + rng.range(-MERCADO.ruidoDemanda, MERCADO.ruidoDemanda),
      fatorPreco: 1 + rng.range(-MERCADO.ruidoPreco, MERCADO.ruidoPreco),
    });
    acc.somar({ categoria: 'receita-frete', descricao: 'Fretes spot', ...DESPESA, rotaId }, sim.receitaSpot + sim.receitaRetorno);
    acc.somar({ categoria: 'receita-contrato', descricao: 'Fretes de contrato', ...DESPESA, rotaId }, sim.receitaContrato);
    acc.somar({ categoria: 'diesel', descricao: 'Diesel', ...DESPESA, rotaId }, -sim.diesel);
    acc.somar({ categoria: 'pedagio', descricao: 'Pedágio', ...DESPESA, rotaId }, -sim.pedagio);
    acc.somar({ categoria: 'manutencao', descricao: 'Manutenção', ...DESPESA, rotaId }, -sim.manutencao);
    acc.somar({ categoria: 'pneus', descricao: 'Pneus', ...DESPESA, rotaId }, -sim.pneus);
    acc.somar({ categoria: 'multa-contratual', descricao: 'Multa por volume de contrato não entregue', ...DESPESA, rotaId }, -sim.multa);

    const j = JORNADAS[rota.jornada];
    for (const c of conjuntos) {
      const eq = equipes[c.cavalo.id]!;
      const extras = eq.motoristas.reduce((s, m) => s + j.horasExtrasPorMotorista * valorHoraExtra(m.salarioMensal), 0);
      acc.somar({ categoria: 'horas-extras', descricao: 'Horas extras', ...DESPESA, rotaId }, -extras);
      acc.somar({ categoria: 'terceirizados', descricao: 'Terceirizados cobrindo vagas', ...DESPESA, rotaId }, -eq.terceirizados * custoTerceirizado());
    }

    for (const k of sim.kmPorConjunto) {
      const cavalo = porId.get(k.cavaloId);
      const impl = cavalo?.acopladoA ? porId.get(cavalo.acopladoA) : undefined;
      const desgaste = DESGASTE.perdaPorKm * (rota.sobrepeso ? 1 + SOBREPESO.desgasteExtra : 1);
      for (const v of [cavalo, impl]) {
        if (!v) continue;
        v.km += k.km;
        v.condicao = Math.max(DESGASTE.condicaoMinima, v.condicao - k.km * desgaste);
      }
    }
    const rodou = sim.spotT + sim.contratoT > 0;
    if (!rodou) rota.semanasOperacao *= 1 - MERCADO.perdaMaturidadeParada;
    else if (atacada && !rota.defesaPreco) rota.semanasOperacao *= 1 - ATAQUE_RIVAL.perdaMaturidadeSemResposta;
    else rota.semanasOperacao += 1;
    rota.ultima = {
      semana: e.semana,
      capacidadeT: sim.capacidadeT,
      demandaSpotT: sim.demandaSpotT,
      spotT: sim.spotT,
      contratoT: sim.contratoT,
      contratoFaltaT: sim.contratoFaltaT,
      receita: sim.receita,
      custosVariaveis: sim.custosVariaveis,
      contribuicao: sim.contribuicao,
    };
  }
}

function processarFrota(e: GameState, valorInicio: Map<string, number>, acc: Acumulador) {
  const devolvidos: string[] = [];
  for (const v of e.frota) {
    const espec = VEICULOS[v.tipo];
    const valorAntes = valorInicio.get(v.id) ?? valorMercado(v, e.semana);
    const aq = v.aquisicao;
    if (aq.tipo === 'financiado') {
      const juros = aq.saldo * aq.jurosSemanal;
      const amort = Math.min(aq.saldo, aq.parcela - juros);
      acc.somar({ categoria: 'juros', descricao: 'Juros de financiamento de veículos', ...DESPESA }, -juros);
      acc.somar({ categoria: 'amortizacao', descricao: 'Amortização de financiamento de veículos', caixa: true, resultado: false }, -amort);
      aq.saldo -= amort;
      aq.semanasRestantes -= 1;
      if (aq.semanasRestantes <= 0 || aq.saldo < 1) v.aquisicao = { tipo: 'proprio' };
    } else if (aq.tipo === 'arrendado') {
      acc.somar({ categoria: 'arrendamento', descricao: 'Parcelas de arrendamento', ...DESPESA }, -aq.parcela);
      aq.semanasRestantes -= 1;
      if (aq.semanasRestantes <= 0) devolvidos.push(v.id);
    }
    if (!(aq.tipo === 'arrendado' && ARRENDAMENTO.seguroIncluso)) {
      acc.somar({ categoria: 'seguro', descricao: 'Seguro da frota', ...DESPESA }, -(valorAntes * espec.seguroAnual) / CALENDARIO.semanasPorAno);
      acc.somar(
        { categoria: 'depreciacao', descricao: 'Depreciação da frota', caixa: false, resultado: true },
        valorMercado(v, e.semana + 1) - valorAntes,
      );
    }
    const parcela = parcelaIpva(e.semana);
    if (parcela >= 0) {
      acc.somar({ categoria: 'ipva', descricao: `IPVA da frota (parcela ${parcela + 1} de ${IPVA.semanasDoAno.length})`, ...DESPESA }, (-valorAntes * espec.ipvaAnual) / IPVA.semanasDoAno.length);
    }
  }
  for (const v of e.frota) {
    if (v.aquisicao.tipo === 'arrendado' && v.aquisicao.semanasRestantes === ARRENDAMENTO.avisoFimSemanas)
      noticiar(e, 'alerta', `O arrendamento de um ${VEICULOS[v.tipo].nome.toLowerCase()} termina em ${ARRENDAMENTO.avisoFimSemanas} semanas; ele volta ao arrendador.`);
  }
  if (devolvidos.length > 0) {
    noticiar(e, 'alerta', `${devolvidos.length === 1 ? 'Um veículo arrendado voltou' : `${devolvidos.length} veículos arrendados voltaram`} ao arrendador no fim do contrato.`);
    const fora = new Set(devolvidos);
    e.frota = e.frota.filter((v) => !fora.has(v.id));
    for (const v of e.frota) if (v.acopladoA && fora.has(v.acopladoA)) v.acopladoA = null;
    for (const r of e.rotas) r.conjuntos = r.conjuntos.filter((id) => !fora.has(id));
  }
}

function custosFixos(e: GameState, acc: Acumulador) {
  const cavalos = e.frota.filter(ehCavalo).length;
  acc.somar({ categoria: 'motoristas', descricao: 'Salários e encargos dos motoristas', ...DESPESA }, -e.motoristas.reduce((s, m) => s + custoSemanalSalario(m.salarioMensal), 0));
  acc.somar({ categoria: 'estrutura', descricao: 'Estrutura por caminhão', ...DESPESA }, -cavalos * CUSTOS_FIXOS.estruturaPorCavaloSemana);
  acc.somar({ categoria: 'filiais', descricao: 'Sede e filiais', ...DESPESA }, -custoSemanalFiliais(e));
}

function processarContratos(e: GameState, rng: Rng) {
  e.contratos = e.contratos.map((c) => ({ ...c, semanasRestantes: c.semanasRestantes - 1 }));
  for (const c of e.contratos)
    if (c.semanasRestantes <= 0)
      noticiar(
        e,
        'info',
        talvezRenovar(e, c, rng)
          ? `Terminou o contrato com ${c.cliente}. O cliente propõe renovar: veja as ofertas.`
          : `Terminou o contrato com ${c.cliente}, que não quis renovar. A rota segue no spot.`,
      );
  e.contratos = e.contratos.filter((c) => c.semanasRestantes > 0);
  e.ofertas = e.ofertas.filter((o) => o.expiraEm > e.semana);
  if ((e.semana + 1) % CONTRATOS.intervaloOfertasSemanas === 0) gerarOfertas(e, rng);
}

/** Resume semanas antigas: só totais por categoria (sem rota), para o save não crescer sem limite. */
function compactar(r: ResumoSemana): ResumoSemana {
  if (!r.lancamentos.some((l) => l.rotaId)) return r;
  const mapa = new Map<string, Lancamento>();
  for (const l of r.lancamentos) {
    const chave = `${l.categoria}|${l.caixa}|${l.resultado}`;
    const atual = mapa.get(chave);
    if (atual) atual.valor += l.valor;
    else mapa.set(chave, { categoria: l.categoria as CategoriaLancamento, descricao: l.descricao, valor: l.valor, caixa: l.caixa, resultado: l.resultado });
  }
  return { ...r, lancamentos: [...mapa.values()] };
}

function vezes(n: number, um: string, varios: string) {
  return n === 1 ? um : varios.replace('#', String(n));
}

function noticiarOcorrencias(e: GameState, oc: Ocorrencias) {
  if (oc.quebras > 0) noticiar(e, 'ruim', vezes(oc.quebras, 'Um caminhão quebrou na estrada: guincho, reparo e dias parado.', '# caminhões quebraram na estrada: guincho, reparo e dias parados.'));
  if (oc.assaltos > 0) noticiar(e, 'ruim', vezes(oc.assaltos, 'Assalto de carga! O seguro cobre a mercadoria, mas a franquia é sua.', '# assaltos de carga! O seguro cobre as mercadorias, mas as franquias são suas.'));
  if (oc.multasJornada > 0) noticiar(e, 'ruim', vezes(oc.multasJornada, 'Fiscalização autuou um motorista por jornada sem descanso.', 'Fiscalização autuou # motoristas por jornada sem descanso.'));
  if (oc.multasPeso > 0) noticiar(e, 'ruim', vezes(oc.multasPeso, 'Multa por excesso de peso na balança.', '# multas por excesso de peso nas balanças.'));
}

/** Fecha a semana corrente e avança para a próxima. Não altera o estado recebido. */
export function avancarSemana(estado: GameState): GameState {
  if (estado.encerrada) return estado;
  const e: GameState = {
    ...estado,
    frota: estado.frota.map((v): Veiculo => ({ ...v, aquisicao: { ...v.aquisicao } })),
    rotas: estado.rotas.map((r) => ({ ...r, conjuntos: [...r.conjuntos] })),
    motoristas: estado.motoristas.map((m) => ({ ...m })),
    candidatos: [...estado.candidatos],
    desligamentos: [...estado.desligamentos],
    noticias: [...estado.noticias],
    eventos: [...estado.eventos],
    contratos: [...estado.contratos],
    ofertas: [...estado.ofertas],
    ataques: [...estado.ataques],
    emprestimos: estado.emprestimos.map((x) => ({ ...x })),
    lancamentosPendentes: [],
  };
  const rng = new Rng(estado.rng);
  const pendentes = estado.lancamentosPendentes.map((l) => ({ ...l }));
  const caixaInicial = estado.caixa - pendentes.reduce((s, l) => s + (l.caixa ? l.valor : 0), 0);
  const valorInicio = new Map(e.frota.map((v) => [v.id, valorMercado(v, e.semana)]));
  const novos: Lancamento[] = [];
  const acc = new Acumulador(novos);

  alocarMotoristasEm(e);
  processarEventosGlobais(e, rng, (tipo, texto) => noticiar(e, tipo, texto));
  processarRivais(e, rng);
  const oc: Ocorrencias = { quebras: 0, assaltos: 0, multasJornada: 0, multasPeso: 0 };
  operarRotas(e, rng, acc, oc);
  noticiarOcorrencias(e, oc);
  custosFixos(e, acc);
  processarFrota(e, valorInicio, acc);
  processarContratos(e, rng);
  processarPessoas(e, rng);
  processarFinancas(e, (base, valor) => acc.somar(base, valor));

  for (const l of novos) {
    l.valor = Math.round(l.valor);
    if (l.caixa) e.caixa += l.valor;
  }
  const lancamentos = [...pendentes, ...novos.filter((l) => l.valor !== 0)];
  const hist = [...estado.historico, { semana: estado.semana, lancamentos, caixaInicial, caixaFinal: e.caixa }];
  const corte = hist.length - HISTORICO.semanasDetalhadas - 1;
  if (corte >= 0) hist[corte] = compactar(hist[corte]!);
  e.historico = hist.length > HISTORICO.semanasGuardadas ? hist.slice(-HISTORICO.semanasGuardadas) : hist;
  verificarSolvencia(e);
  e.rng = rng.state;
  e.semana += 1;
  return e;
}

export function resultadoDaSemana(lancamentos: readonly Lancamento[]): number {
  return lancamentos.reduce((s, l) => s + (l.resultado ? l.valor : 0), 0);
}

export function receitaDaSemana(lancamentos: readonly Lancamento[]): number {
  return lancamentos.reduce((s, l) => s + (l.categoria === 'receita-frete' || l.categoria === 'receita-contrato' ? l.valor : 0), 0);
}
