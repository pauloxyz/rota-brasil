import { CIDADES } from './data/cidades';
import { distanciaKm, pedagioViagem } from './geo';
import { dataDaSemana, rotuloData } from './calendario';

describe('geografia', () => {
  it('distâncias rodoviárias plausíveis', () => {
    // Referências reais aproximadas: SP–RJ ≈ 430 km, SP–Curitiba ≈ 410 km, SP–Recife ≈ 2.660 km.
    expect(distanciaKm('sao-paulo', 'rio-de-janeiro')).toBeGreaterThan(380);
    expect(distanciaKm('sao-paulo', 'rio-de-janeiro')).toBeLessThan(480);
    expect(distanciaKm('sao-paulo', 'curitiba')).toBeGreaterThan(330);
    expect(distanciaKm('sao-paulo', 'curitiba')).toBeLessThan(450);
    expect(distanciaKm('sao-paulo', 'recife')).toBeGreaterThan(2300);
    expect(distanciaKm('sao-paulo', 'recife')).toBeLessThan(3000);
  });

  it('distância é simétrica e zero na mesma cidade', () => {
    expect(distanciaKm('cuiaba', 'santos')).toBe(distanciaKm('santos', 'cuiaba'));
    expect(distanciaKm('cuiaba', 'cuiaba')).toBe(0);
  });

  it('pedágio no Sudeste custa mais por km que no Nordeste', () => {
    const sudeste = pedagioViagem('sao-paulo', 'rio-de-janeiro') / distanciaKm('sao-paulo', 'rio-de-janeiro');
    const nordeste = pedagioViagem('recife', 'fortaleza') / distanciaKm('recife', 'fortaleza');
    expect(sudeste).toBeGreaterThan(nordeste);
  });

  it('ids de cidade são únicos', () => {
    expect(new Set(CIDADES.map((c) => c.id)).size).toBe(CIDADES.length);
  });
});

describe('calendário', () => {
  it('semana 0 é janeiro do ano 1 e semana 52 é o ano 2', () => {
    expect(dataDaSemana(0)).toEqual({ ano: 1, semanaDoAno: 1, mes: 'janeiro' });
    expect(dataDaSemana(51).mes).toBe('dezembro');
    expect(dataDaSemana(52).ano).toBe(2);
    expect(rotuloData(9)).toBe('Ano 1 · semana 10 (março)');
  });
});
