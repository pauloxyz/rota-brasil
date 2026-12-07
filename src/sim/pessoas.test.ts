import { JORNADAS, PESSOAS } from './balance';
import { criarPartida } from './criar';
import { comprarVeiculo } from './frota';
import {
  contratar,
  custoDemissao,
  custoSemanalSalario,
  demitir,
  designarMotorista,
  equipeDoConjunto,
  fatorConsumoMotorista,
  mudarJornada,
  rotatividadeAnual,
  treinar,
  vagasDescobertas,
} from './pessoas';
import { atribuirConjunto, criarRota, preverRotaExistente } from './rotas';
import { avancarSemana } from './turno';
import type { GameState, Motorista, Resultado } from './tipos';

function ok(r: Resultado): GameState {
  if (!r.ok) throw new Error(r.erro);
  return r.estado;
}
const novo = () => criarPartida({ nomeEmpresa: 'Pessoas Teste', opcaoInicial: 'curitiba', semente: 21 });
function comRota(): GameState {
  const e = ok(criarRota(novo(), 'curitiba', 'sao-paulo', 'seca'));
  return ok(atribuirConjunto(e, e.rotas[0]!.id, e.frota[0]!.id));
}
function semanas(e: GameState, n: number) {
  for (let i = 0; i < n; i++) e = avancarSemana(e);
  return e;
}
const doMes = (e: GameState) => e.historico.at(-1)!.lancamentos;

describe('custos de pessoal', () => {
  it('salário com encargos e terceirizado mais caro', () => {
    const semana = custoSemanalSalario(PESSOAS.salarioBaseMensal);
    expect(semana).toBeGreaterThan(1500);
    expect(semana).toBeLessThan(1800);
    const m = novo().motoristas[0]!;
    const proprio = equipeDoConjunto([m], 'padrao', 0);
    const terceiro = equipeDoConjunto([], 'padrao', 0);
    expect(terceiro.terceirizados).toBe(1);
    expect(terceiro.custoSemanal).toBeGreaterThan(proprio.custoSemanal);
    expect(terceiro.fatorConsumo).toBeGreaterThan(proprio.fatorConsumo);
  });

  it('dupla exige dois motoristas; com um só, o outro é terceirizado', () => {
    const m = novo().motoristas[0]!;
    const eq = equipeDoConjunto([m], 'dupla', 0);
    expect(eq.motoristas).toHaveLength(1);
    expect(eq.terceirizados).toBe(1);
  });

  it('demissão custa aviso prévio e cresce com o tempo de casa', () => {
    const m: Motorista = { ...novo().motoristas[0]!, contratadoEm: 0 };
    expect(custoDemissao(m, 100)).toBeGreaterThan(custoDemissao(m, 1));
  });
});

describe('equipe inicial e alocação', () => {
  it('a empresa começa com um motorista no caminhão e candidatos no mercado', () => {
    const e = novo();
    expect(e.motoristas).toHaveLength(1);
    expect(e.motoristas[0]!.cavaloId).toBe(e.frota[0]!.id);
    expect(e.candidatos.length).toBe(PESSOAS.candidatosPorRodada);
    expect(e.noticias.length).toBe(2); // abertura e contrato de partida
  });

  it('contratar cobra e coloca o motorista no cavalo novo sem motorista', () => {
    let e = { ...novo(), caixa: 2e6 };
    e = ok(comprarVeiculo(e, 'cavalo', { tipo: 'avista' }));
    e = ok(comprarVeiculo(e, 'carreta', { tipo: 'avista' }));
    const novoCavalo = e.frota.find((v) => v.tipo === 'cavalo' && v.numero === 3)!;
    const caixa = e.caixa;
    e = ok(contratar(e, e.candidatos[0]!.id));
    expect(e.caixa).toBe(caixa - PESSOAS.custoContratacao);
    expect(e.motoristas.find((m) => m.cavaloId === novoCavalo.id)).toBeDefined();
  });

  it('designar troca o motorista do caminhão', () => {
    let e = ok(contratar(novo(), novo().candidatos[0]!.id));
    const livre = e.motoristas.find((m) => !m.cavaloId)!;
    e = ok(designarMotorista(e, livre.id, e.frota[0]!.id));
    expect(e.motoristas.filter((m) => m.cavaloId === e.frota[0]!.id).map((m) => m.id)).toEqual([livre.id]);
  });

  it('mudar para dupla puxa motorista livre para a segunda vaga', () => {
    let e = comRota();
    e = ok(contratar(e, e.candidatos[0]!.id));
    e = ok(mudarJornada(e, e.rotas[0]!.id, 'dupla'));
    expect(e.motoristas.filter((m) => m.cavaloId === e.frota[0]!.id)).toHaveLength(2);
    expect(vagasDescobertas(e)).toBe(0);
  });
});

describe('turno de pessoas', () => {
  it('cobra salários; sem motorista na rota entra terceirizado', () => {
    let e = comRota();
    e = avancarSemana(e);
    expect(doMes(e).find((l) => l.categoria === 'motoristas')!.valor).toBeLessThan(0);
    expect(doMes(e).some((l) => l.categoria === 'terceirizados')).toBe(false);
    e = ok(demitir(e, e.motoristas[0]!.id));
    expect(vagasDescobertas(e)).toBe(1);
    e = avancarSemana(e);
    expect(doMes(e).find((l) => l.categoria === 'terceirizados')!.valor).toBeLessThan(0);
    expect(doMes(e).find((l) => l.categoria === 'rescisao')!.valor).toBeLessThan(0);
  });

  it('jornada dupla e estendida aumentam a capacidade da rota', () => {
    const e = comRota();
    const rota = e.rotas[0]!;
    const cap = (j: 'padrao' | 'estendida' | 'dupla') => preverRotaExistente(e, rota, undefined, j).agora.sim.capacidadeT;
    expect(cap('estendida')).toBeGreaterThan(cap('padrao'));
    expect(cap('dupla') / cap('padrao')).toBeCloseTo(JORNADAS.dupla.horasSemana / JORNADAS.padrao.horasSemana, 6);
  });

  it('treinamento reduz consumo e tem limite', () => {
    let e = novo();
    const id = e.motoristas[0]!.id;
    const antes = fatorConsumoMotorista(e.motoristas[0]!, e.semana);
    for (let i = 0; i < PESSOAS.nivelTreinoMaximo; i++) e = ok(treinar(e, id));
    expect(fatorConsumoMotorista(e.motoristas[0]!, e.semana)).toBeLessThan(antes);
    expect(treinar(e, id).ok).toBe(false);
  });

  it('jornada irregular gera multas e derruba a satisfação', () => {
    let e = ok(mudarJornada(comRota(), comRota().rotas[0]!.id, 'irregular'));
    const s0 = e.motoristas[0]!.satisfacao;
    let multas = 0;
    for (let i = 0; i < 52; i++) {
      e = avancarSemana(e);
      if (doMes(e).some((l) => l.categoria === 'multa-jornada')) multas += 1;
      if (e.motoristas[0]) expect(e.motoristas[0].satisfacao).toBeLessThanOrEqual(s0 + 1e-9);
    }
    expect(multas).toBeGreaterThan(0);
    expect(e.noticias.some((n) => n.texto.includes('jornada sem descanso'))).toBe(true);
  });

  it('rotatividade anual realista na jornada padrão e maior na irregular', () => {
    const medir = (jornada: 'padrao' | 'irregular') => {
      let saidas = 0;
      for (let seed = 1; seed <= 30; seed++) {
        let e = criarPartida({ nomeEmpresa: 'Rot', opcaoInicial: 'curitiba', semente: seed });
        e = ok(criarRota(e, 'curitiba', 'sao-paulo', 'seca'));
        e = ok(atribuirConjunto(e, e.rotas[0]!.id, e.frota[0]!.id));
        e = ok(mudarJornada(e, e.rotas[0]!.id, jornada));
        const id = e.motoristas[0]!.id;
        for (let i = 0; i < 52 && e.motoristas.some((m) => m.id === id); i++) e = avancarSemana(e);
        if (!e.motoristas.some((m) => m.id === id)) saidas += 1;
      }
      return saidas / 30;
    };
    const padrao = medir('padrao');
    const irregular = medir('irregular');
    expect(padrao).toBeGreaterThan(0.05);
    expect(padrao).toBeLessThan(0.5);
    expect(irregular).toBeGreaterThan(padrao);
  });

  it('candidatos se renovam e a rotatividade é medida', () => {
    const e = semanas(novo(), 12);
    expect(e.candidatos.length).toBeGreaterThan(0);
    expect(rotatividadeAnual(e)).toBeGreaterThanOrEqual(0);
  });
});
