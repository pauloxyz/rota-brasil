import { CALENDARIO } from './balance';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export interface Data {
  ano: number;
  semanaDoAno: number; // 1..52
  mes: string;
}

export function dataDaSemana(semana: number): Data {
  const absoluta = semana + CALENDARIO.semanaInicial;
  const ano = Math.floor(absoluta / CALENDARIO.semanasPorAno) + 1;
  const semanaDoAno = (absoluta % CALENDARIO.semanasPorAno) + 1;
  const mesIdx = Math.min(11, Math.floor(((semanaDoAno - 1) / CALENDARIO.semanasPorAno) * 12)); // fixo: 12 meses
  return { ano, semanaDoAno, mes: MESES[mesIdx] as string };
}

export function rotuloData(semana: number): string {
  const d = dataDaSemana(semana);
  return `Ano ${d.ano} · semana ${d.semanaDoAno} (${d.mes})`;
}
