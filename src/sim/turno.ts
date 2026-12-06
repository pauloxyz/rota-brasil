import { ARRENDAMENTO, CALENDARIO, HISTORICO, IPVA, VEICULOS } from './balance';
import { valorMercado } from './frota';
import type { GameState, Lancamento, Veiculo } from './tipos';

/** Soma lançamentos por categoria, para manter o resumo enxuto com frotas grandes. */
class Acumulador {
  private mapa = new Map<string, Lancamento>();
  constructor(private lista: Lancamento[]) {}
  somar(base: Omit<Lancamento, 'valor'>, valor: number) {
    if (valor === 0) return;
    const chave = `${base.categoria}|${base.descricao}`;
    const atual = this.mapa.get(chave);
    if (atual) atual.valor += valor;
    else {
      const l = { ...base, valor };
      this.mapa.set(chave, l);
      this.lista.push(l);
    }
  }
}

function processarFrota(e: GameState, acc: Acumulador) {
  const semanaDoAno = e.semana % CALENDARIO.semanasPorAno;
  const devolvidos: string[] = [];
  for (const v of e.frota) {
    const espec = VEICULOS[v.tipo];
    const valorAtual = valorMercado(v, e.semana);
    const aq = v.aquisicao;
    if (aq.tipo === 'financiado') {
      const juros = aq.saldo * aq.jurosSemanal;
      const amort = Math.min(aq.saldo, aq.parcela - juros);
      acc.somar({ categoria: 'juros', descricao: 'Juros de financiamento de veículos', caixa: true, resultado: true }, -juros);
      acc.somar({ categoria: 'amortizacao', descricao: 'Amortização de financiamento de veículos', caixa: true, resultado: false }, -amort);
      aq.saldo -= amort;
      aq.semanasRestantes -= 1;
      if (aq.semanasRestantes <= 0 || aq.saldo < 1) v.aquisicao = { tipo: 'proprio' };
    } else if (aq.tipo === 'arrendado') {
      acc.somar({ categoria: 'arrendamento', descricao: 'Parcelas de arrendamento', caixa: true, resultado: true }, -aq.parcela);
      aq.semanasRestantes -= 1;
      if (aq.semanasRestantes <= 0) devolvidos.push(v.id);
    }
    if (!(aq.tipo === 'arrendado' && ARRENDAMENTO.seguroIncluso)) {
      acc.somar({ categoria: 'seguro', descricao: 'Seguro da frota', caixa: true, resultado: true }, -(valorAtual * espec.seguroAnual) / CALENDARIO.semanasPorAno);
      acc.somar(
        { categoria: 'depreciacao', descricao: 'Depreciação da frota', caixa: false, resultado: true },
        valorMercado(v, e.semana + 1) - valorAtual,
      );
    }
    if (semanaDoAno === IPVA.semanaDoAno) {
      acc.somar({ categoria: 'ipva', descricao: 'IPVA anual da frota', caixa: true, resultado: true }, -valorAtual * espec.ipvaAnual);
    }
  }
  if (devolvidos.length > 0) {
    const fora = new Set(devolvidos);
    e.frota = e.frota.filter((v) => !fora.has(v.id));
    for (const v of e.frota) if (v.acopladoA && fora.has(v.acopladoA)) v.acopladoA = null;
  }
}

function arredondar(l: Lancamento[]) {
  for (const x of l) x.valor = Math.round(x.valor);
}

/** Fecha a semana corrente e avança para a próxima. Não altera o estado recebido. */
export function avancarSemana(estado: GameState): GameState {
  const e: GameState = {
    ...estado,
    frota: estado.frota.map((v): Veiculo => ({ ...v, aquisicao: { ...v.aquisicao } })),
    lancamentosPendentes: [],
  };
  const pendentes = estado.lancamentosPendentes.map((l) => ({ ...l }));
  const caixaInicial = estado.caixa - pendentes.reduce((s, l) => s + (l.caixa ? l.valor : 0), 0);
  const novos: Lancamento[] = [];
  processarFrota(e, new Acumulador(novos));
  arredondar(novos);
  for (const l of novos) if (l.caixa) e.caixa += l.valor;
  e.historico = [...estado.historico, { semana: estado.semana, lancamentos: [...pendentes, ...novos], caixaInicial, caixaFinal: e.caixa }];
  if (e.historico.length > HISTORICO.semanasGuardadas) e.historico = e.historico.slice(-HISTORICO.semanasGuardadas);
  e.semana += 1;
  return e;
}

export function resultadoDaSemana(lancamentos: readonly Lancamento[]): number {
  return lancamentos.reduce((s, l) => s + (l.resultado ? l.valor : 0), 0);
}
