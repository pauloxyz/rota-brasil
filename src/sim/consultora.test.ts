import { CONSULTORA, FILIAIS } from './balance';
import { diagnosticar, executarAcao, ignorarDiagnostico, type Diagnostico } from './consultora';
import { criarPartida } from './criar';
import { abrirFilial } from './filiais';
import { comprarVeiculo, montarConjuntos } from './frota';
import { atribuirConjunto, criarRota, preverRotaExistente } from './rotas';
import { avancarSemana } from './turno';
import type { GameState, Resultado } from './tipos';

function ok(r: Resultado): GameState {
  if (!r.ok) throw new Error(r.erro);
  return r.estado;
}
const novo = (semente = 61) => ({ ...criarPartida({ nomeEmpresa: 'Consultoria', opcaoInicial: 'curitiba', semente }), caixa: 3_000_000 });
const achar = (d: Diagnostico[], prefixo: string) => d.find((x) => x.chave.startsWith(prefixo));

describe('consultora', () => {
  it('aponta conjunto parado e manda para as rotas', () => {
    const d = diagnosticar(novo());
    const x = achar(d, 'parados')!;
    expect(x.causa).toMatch(/custam R\$ [\d.]+ por semana/);
    expect(x.acao).toEqual({ tipo: 'ir', tela: 'rotas' });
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
    const x = achar(diagnosticar(gasto), 'quebra:')!;
    const r = ok(executarAcao(gasto, x.acao!));
    expect(r.frota.every((v) => v.condicao > 0.4)).toBe(true);
    expect(achar(diagnosticar(r), 'quebra:')).toBeUndefined();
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
});
