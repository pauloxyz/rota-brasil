import { describe, expect, it } from 'vitest';
import { DIFICULDADES, PERSONALIZACAO } from './balance';
import { criarPartida, validarInicio } from './criar';
import { montarConjuntos } from './frota';
import { avancarSemana } from './turno';

const base = { nomeEmpresa: 'Começo Livre', opcaoInicial: 'curitiba' as const, semente: 42 };

describe('começo padrão', () => {
  it('usa o caixa da dificuldade e um conjunto usado', () => {
    const e = criarPartida(base);
    expect(e.empresa.inicio).toBeNull();
    expect(e.caixa).toBe(DIFICULDADES.normal.caixaInicial);
    expect(montarConjuntos(e.frota).conjuntos).toHaveLength(1);
    expect(e.frota.every((v) => v.km > 0)).toBe(true);
  });
});

describe('começo personalizado', () => {
  it('aplica caixa, conjuntos e frota nova, com um motorista por cavalo', () => {
    const e = criarPartida({ ...base, inicio: { caixa: 1_200_000, conjuntos: 4, frotaNova: true } });
    expect(e.caixa).toBe(1_200_000);
    expect(e.empresa.inicio).toEqual({ caixa: 1_200_000, conjuntos: 4, frotaNova: true });
    expect(montarConjuntos(e.frota).conjuntos).toHaveLength(4);
    expect(e.frota.every((v) => v.km === 0 && v.condicao === 1 && v.aquisicao.tipo === 'proprio')).toBe(true);
    expect(e.motoristas).toHaveLength(4);
    expect(e.motoristas.every((m) => m.cavaloId !== null)).toBe(true);
    expect(e.noticias.some((n) => n.texto.includes('4 caminhões'))).toBe(true);
  });

  it('frota usada repete o conjunto padrão', () => {
    const padrao = criarPartida(base);
    const e = criarPartida({ ...base, inicio: { caixa: 300_000, conjuntos: 2, frotaNova: false } });
    expect(e.frota).toHaveLength(padrao.frota.length * 2);
    expect(e.frota.map((v) => v.km).sort()).toEqual([...padrao.frota, ...padrao.frota].map((v) => v.km).sort());
  });

  it('é determinístico e a partida roda', () => {
    const cfg = { ...base, inicio: { caixa: 800_000, conjuntos: 3, frotaNova: false } };
    let a = criarPartida(cfg);
    let b = criarPartida(cfg);
    for (let i = 0; i < 10; i++) {
      a = avancarSemana(a);
      b = avancarSemana(b);
    }
    expect(a).toEqual(b);
  });

  it('valida os limites', () => {
    expect(validarInicio({ caixa: PERSONALIZACAO.caixaMin - 1, conjuntos: 1, frotaNova: false }).caixa).toMatch(/entre/);
    expect(validarInicio({ caixa: PERSONALIZACAO.caixaMax + 1, conjuntos: 1, frotaNova: false }).caixa).toMatch(/entre/);
    expect(validarInicio({ caixa: 300_000, conjuntos: PERSONALIZACAO.conjuntosMax + 1, frotaNova: false }).conjuntos).toBeTruthy();
    expect(validarInicio({ caixa: 300_000, conjuntos: 1.5, frotaNova: false }).conjuntos).toBeTruthy();
    expect(validarInicio({ caixa: 300_000, conjuntos: 3, frotaNova: true })).toEqual({});
    expect(() => criarPartida({ ...base, inicio: { caixa: 10, conjuntos: 1, frotaNova: false } })).toThrow(/caixa inicial/);
  });
});
