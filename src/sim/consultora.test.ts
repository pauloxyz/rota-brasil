import { CONSULTORA, FILIAIS } from './balance';
import { diagnosticar, executarAcao, ignorarDiagnostico, type Diagnostico } from './consultora';
import { criarPartida } from './criar';
import { abrirFilial } from './filiais';
import { aceitarOferta, custoRescisao } from './contratos';
import { comprarVeiculo, montarConjuntos } from './frota';
import { atribuirConjunto, criarRota, preverRotaExistente } from './rotas';
import { avancarSemana } from './turno';
import type { GameState, OfertaContrato, Resultado } from './tipos';

function ok(r: Resultado): GameState {
  if (!r.ok) throw new Error(r.erro);
  return r.estado;
}
const novo = (semente = 61) => ({ ...criarPartida({ nomeEmpresa: 'Consultoria', opcaoInicial: 'curitiba', semente }), caixa: 3_000_000 });
const achar = (d: Diagnostico[], prefixo: string) => d.find((x) => x.chave.startsWith(prefixo));

/** Fecha um contrato Curitiba → São Paulo (rota nova, sem caminhão). */
function comContrato(e: GameState): GameState {
  const oferta: OfertaContrato = {
    id: 'oteste', cliente: 'Cliente Teste', origemId: 'curitiba', destinoId: 'sao-paulo', carga: 'seca',
    toneladasSemana: 60, precoTonelada: 120, duracaoSemanas: 26, multaPorTonelada: 36, expiraEm: e.semana + 4, disputadaPor: null, renovacao: false,
  };
  return ok(aceitarOferta({ ...e, ofertas: [oferta] }, 'oteste'));
}

describe('consultora', () => {
  it('aponta conjunto parado, com o custo da garagem, e manda para o planejador', () => {
    const d = diagnosticar(novo());
    const x = achar(d, 'parados')!;
    expect(x.causa).toMatch(/R\$ [\d.]+ por semana com este conjunto parado/);
    expect(x.ganhoSemanal).toBeGreaterThan(0);
    expect(x.acao).toEqual({ tipo: 'ir', tela: 'rotas' });
    expect(x.rotuloAcao).toBe('Ver o planejador de rotas');
  });

  it('caixa parado: avisa quando a frota toda roda e o dinheiro dorme na conta', () => {
    // Conjunto inicial na rua e caixa alto: nada a consertar, mas dinheiro sem trabalhar.
    let e = novo();
    e = ok(criarRota(e, 'curitiba', 'joinville', 'seca'));
    e = ok(atribuirConjunto(e, e.rotas.at(-1)!.id, montarConjuntos(e.frota).conjuntos[0]!.cavalo.id));
    const x = achar(diagnosticar(e), 'caixa-parado')!;
    expect(x).toBeDefined();
    expect(x.causa).toMatch(/semanas de custo fixo/);
    expect(x.acao).toEqual({ tipo: 'ir', tela: 'frota' });

    // Com conjunto parado, o alerta certo é o da garagem, não o do caixa.
    const parado = ok(comprarVeiculo(ok(comprarVeiculo(e, 'cavalo', { tipo: 'avista' })), 'carreta', { tipo: 'avista' }));
    expect(achar(diagnosticar(parado), 'caixa-parado')).toBeUndefined();
    expect(achar(diagnosticar(parado), 'parados')).toBeDefined();

    // Com pouco caixa, também não: o problema aí é outro.
    expect(achar(diagnosticar({ ...e, caixa: 20_000 }), 'caixa-parado')).toBeUndefined();
  });

  it('rota com caminhão demais: sugere retirar um conjunto e a ação melhora a previsão', () => {
    let e = ok(criarRota(novo(), 'curitiba', 'joinville', 'seca'));
    for (let i = 0; i < 3; i++) {
      e = ok(comprarVeiculo(e, 'cavalo', { tipo: 'avista' }));
      e = ok(comprarVeiculo(e, 'carreta', { tipo: 'avista' }));
    }
    const { conjuntos } = montarConjuntos(e.frota);
    const rotaId = e.rotas[0]!.id;
    for (const c of conjuntos) e = ok(atribuirConjunto(e, rotaId, c.cavalo.id));
    const antes = preverRotaExistente(e, e.rotas[0]!).agora.lucro;
    expect(antes).toBeLessThan(0);
    const x = achar(diagnosticar(e), 'rota:')!;
    expect(x.causa).toContain('roda sem carga');
    expect(x.ganhoSemanal).toBeGreaterThanOrEqual(CONSULTORA.ganhoMinimoSemanal);
    const depois = ok(executarAcao(e, x.acao!));
    expect(depois).not.toEqual(e);
  });

  it('jornada ilegal em rota lucrativa vira alerta com volta à padrão', () => {
    let e = ok(criarRota(novo(), 'curitiba', 'sao-paulo', 'seca'));
    e = ok(atribuirConjunto(e, e.rotas[0]!.id, e.frota[0]!.id));
    e = { ...e, rotas: e.rotas.map((r) => ({ ...r, jornada: 'irregular' as const, semanasOperacao: 60 })) };
    const x = diagnosticar(e).find((y) => y.chave.startsWith('jornada:') || y.chave.startsWith('rota:'))!;
    expect(x.acao).toMatchObject({ tipo: 'jornada' });
    const r = ok(executarAcao(e, x.acao!));
    expect(r.rotas[0]!.jornada).not.toBe('irregular');
  });

  it('filial sem rotas vira sugestão de fechar', () => {
    let e = ok(abrirFilial(novo(), 'recife'));
    for (let i = 0; i < CONSULTORA.ignorarSemanas; i++) e = avancarSemana(e);
    const x = achar(diagnosticar(e), 'filial:recife')!;
    expect(x.ganhoSemanal).toBe(FILIAIS.custoSemanal);
    expect(ok(executarAcao(e, x.acao!)).filiais.some((f) => f.cidadeId === 'recife')).toBe(false);
  });

  it('vaga com terceirizado sugere contratar o melhor candidato', () => {
    let e = ok(criarRota(novo(), 'curitiba', 'sao-paulo', 'seca'));
    e = ok(atribuirConjunto(e, e.rotas[0]!.id, e.frota[0]!.id));
    e = { ...e, motoristas: [] };
    const x = achar(diagnosticar(e), 'terceirizados')!;
    expect(x.acao).toMatchObject({ tipo: 'contratar' });
    expect(ok(executarAcao(e, x.acao!)).motoristas).toHaveLength(1);
  });

  it('desgaste alto sugere revisão', () => {
    const e = novo();
    const gasto = { ...e, frota: e.frota.map((v) => ({ ...v, condicao: 0.4 })) };
    const x = achar(diagnosticar(gasto), 'quebra')!;
    const r = ok(executarAcao(gasto, x.acao!));
    expect(r.frota.every((v) => v.condicao > 0.4)).toBe(true);
    expect(achar(diagnosticar(r), 'quebra')).toBeUndefined();
  });

  it('frota gasta vira um alerta só, com a conta somada, em vez de um por conjunto', () => {
    let e = novo();
    for (let i = 0; i < 2; i++) {
      e = ok(comprarVeiculo(e, 'cavalo', { tipo: 'avista' }));
      e = ok(comprarVeiculo(e, 'carreta', { tipo: 'avista' }));
    }
    const gasto = { ...e, frota: e.frota.map((v) => ({ ...v, condicao: 0.4 })) };
    const quebras = diagnosticar(gasto).filter((x) => x.chave.startsWith('quebra'));
    expect(quebras).toHaveLength(1);
    expect(quebras[0]!.chave).toBe('quebra');
    expect(quebras[0]!.titulo).toMatch(/3 conjuntos com risco alto de quebra/);
    expect(quebras[0]!.rotuloAcao).toBe('Revisar os 3 conjuntos');
    const r = ok(executarAcao(gasto, quebras[0]!.acao!));
    expect(r.frota.every((v) => v.condicao > 0.4)).toBe(true);

    // Com o caixa curto, a ação leva só os que cabem, do mais arriscado para o menos.
    const custo = Math.round(gasto.caixa - r.caixa);
    const curto = { ...gasto, caixa: Math.round(custo / 2) };
    const parcial = diagnosticar(curto).find((x) => x.chave === 'quebra')!;
    expect(parcial.rotuloAcao).toMatch(/^Revisar (o mais arriscado|os \d+ mais arriscados)$/);
    expect(parcial.causa).toMatch(/O caixa cobre/);
    expect(ok(executarAcao(curto, parcial.acao!)).caixa).toBeGreaterThanOrEqual(0);
    expect(diagnosticar(r).filter((x) => x.chave.startsWith('quebra'))).toHaveLength(0);
  });

  it('caixa negativo além do limite vira alerta alto de crise; ordem por gravidade', () => {
    const e = avancarSemana({ ...novo(), caixa: -2_000_000 });
    const d = diagnosticar(e);
    expect(d[0]!.chave).toBe('crise');
    expect(d[0]!.gravidade).toBe('alta');
  });

  it('alerta ignorado some por algumas semanas e volta', () => {
    const e = novo();
    const i = ok(ignorarDiagnostico(e, 'parados'));
    expect(achar(diagnosticar(i), 'parados')).toBeUndefined();
    expect(achar(diagnosticar({ ...i, semana: i.semana + CONSULTORA.ignorarSemanas + 1 }), 'parados')).toBeDefined();
  });

  it('contrato em rota parada: com conjunto ocioso, manda colocar; sem, oferece rescindir', () => {
    const e = comContrato(novo());
    const x = achar(diagnosticar(e), 'parada:')!;
    expect(x.gravidade).toBe('alta');
    expect(x.causa).toMatch(/R\$ 2\.160 de multa por semana/);
    expect(x.acao?.tipo).toBe('colocar');
    const depois = ok(executarAcao(e, x.acao!));
    expect(depois.rotas.find((r) => r.id === e.contratos[0]!.rotaId)!.conjuntos).toHaveLength(1);

    // Sem conjunto livre (o único roda em outra rota): rescindir
    let f = ok(criarRota(novo(), 'curitiba', 'joinville', 'seca'));
    f = ok(atribuirConjunto(f, f.rotas[0]!.id, montarConjuntos(f.frota).conjuntos[0]!.cavalo.id));
    f = comContrato(f);
    const y = achar(diagnosticar(f), 'parada:')!;
    expect(y.acao).toEqual({ tipo: 'rescindir', contratoId: 'oteste' });
    const custo = custoRescisao(f.contratos[0]!);
    expect(y.rotuloAcao).toContain(`R$ ${custo.toLocaleString('pt-BR')}`);
    const g = ok(executarAcao(f, y.acao!));
    expect(g.contratos).toHaveLength(0);
    expect(g.caixa).toBe(f.caixa - custo);
    expect(achar(diagnosticar(g), 'parada:')).toBeUndefined();
  });

  it('veículo arrendado sem par: sugere devolver', () => {
    const e = ok(comprarVeiculo(novo(), 'cavalo', { tipo: 'arrendamento' }));
    const x = diagnosticar(e).find((d) => d.titulo === 'Veículo arrendado sem par na garagem')!;
    expect(x.acao?.tipo).toBe('devolver');
    const depois = ok(executarAcao(e, x.acao!));
    expect(depois.frota).toHaveLength(e.frota.length - 1);
  });

  it('ação que falharia vira explicação, sem botão', () => {
    let e = ok(criarRota(novo(), 'curitiba', 'joinville', 'seca'));
    e = ok(comprarVeiculo(e, 'cavalo', { tipo: 'avista' }));
    e = ok(comprarVeiculo(e, 'carreta', { tipo: 'avista' }));
    for (const c of montarConjuntos(e.frota).conjuntos) e = ok(atribuirConjunto(e, e.rotas[0]!.id, c.cavalo.id));
    e = avancarSemana({ ...e, caixa: 3_000_000 });
    const pobre = { ...e, caixa: 0 };
    expect(pobre.candidatos.length).toBeGreaterThan(0);
    const x = achar(diagnosticar(pobre), 'terceirizados')!;
    expect(x.acao).toBeNull();
    expect(x.causa).toMatch(/Agora não dá para contratar/);
  });
});
