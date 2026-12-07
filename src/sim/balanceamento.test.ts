import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ARRENDAMENTO, METAS, NIVEIS, ROBOS } from './balance';
import { jogarCampanha, type PerfilRobo, type ResultadoCampanha } from './robos';

/**
 * Balanceamento como teste: três robôs jogam campanhas completas com sementes fixas.
 * O teste reescreve docs/BALANCE.md com os números medidos antes de conferir as metas.
 */

const PERFIS: PerfilRobo[] = ['sensato', 'imprudente', 'passivo'];

function mediana(v: number[]): number {
  const s = [...v].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

const pct = (x: number) => `${(x * 100).toFixed(1).replace('.', ',')}%`;
const reais = (x: number) => `R$ ${Math.round(x).toLocaleString('pt-BR')}`;
const semana = (x: number | null | undefined) => (x === null || x === undefined ? '—' : String(x));
const dentro = (x: number, [a, b]: readonly [number, number]) => x >= a && x <= b;
const marca = (ok: boolean) => (ok ? '✅' : '❌');

function tabela(rs: ResultadoCampanha[]): string {
  const linhas = rs.map(
    (r) =>
      `| ${r.semente} | ${semana(r.chegou.estadual)} | ${semana(r.chegou.nacional)} | ${semana(r.recuperacao)} | ${semana(r.falencia)} | ${pct(r.margem)} | ${r.margemPorAno.map(pct).join(' · ') || '—'} | ${r.final.conjuntos} | ${reais(r.final.patrimonio)} |`,
  );
  return ['| Semente | Estadual | Nacional | Recuperação | Falência | Margem | Margem por ano | Conjuntos no fim | Patrimônio líquido no fim |', '|---:|---:|---:|---:|---:|---:|---|---:|---:|', ...linhas].join('\n');
}

describe('balanceamento', () => {
  const t0 = performance.now();
  const res = Object.fromEntries(PERFIS.map((p) => [p, ROBOS.sementes.map((s) => jogarCampanha(p, s))])) as Record<PerfilRobo, ResultadoCampanha[]>;
  const ms = performance.now() - t0;
  const A = ROBOS.alvos;

  const sensato = res.sensato;
  const nacional = sensato.map((r) => r.chegou.nacional ?? Infinity);
  const medNacional = mediana(nacional);
  const fracNacional = nacional.filter(Number.isFinite).length / sensato.length;
  const medMargem = mediana(sensato.map((r) => r.margem));
  const falencias = res.imprudente.map((r) => r.falencia ?? Infinity);
  const medFalencia = mediana(falencias);
  const passivoParado = res.passivo.every((r) => r.final.nivel === 'regional' && r.final.conjuntos <= 1 && r.falencia === null);

  const metas = [
    { texto: `Sensato chega a Nacional por volta do ano 3 (mediana entre as semanas ${A.nacionalSensato[0]} e ${A.nacionalSensato[1]})`, medido: Number.isFinite(medNacional) ? `semana ${Math.round(medNacional)}` : 'não chega', ok: dentro(medNacional, A.nacionalSensato) },
    { texto: `Pelo menos ${pct(A.fracaoNacionalSensato)} das campanhas do sensato chegam a Nacional`, medido: pct(fracNacional), ok: fracNacional >= A.fracaoNacionalSensato },
    { texto: 'Sensato nunca vai à falência', medido: `${sensato.filter((r) => r.falencia !== null).length} falências`, ok: sensato.every((r) => r.falencia === null) },
    { texto: `Margem mediana do sensato entre ${pct(A.margemSensato[0])} e ${pct(A.margemSensato[1])}`, medido: pct(medMargem), ok: dentro(medMargem, A.margemSensato) },
    { texto: `Imprudente quebra entre as semanas ${A.falenciaImprudente[0]} e ${A.falenciaImprudente[1]} (mediana)`, medido: Number.isFinite(medFalencia) ? `semana ${Math.round(medFalencia)}` : 'não quebra', ok: dentro(medFalencia, A.falenciaImprudente) },
    { texto: 'Imprudente quebra em todas as campanhas', medido: `${falencias.filter(Number.isFinite).length} de ${falencias.length}`, ok: falencias.every(Number.isFinite) },
    { texto: 'Passivo estagna: não quebra, não cresce, fica Regional', medido: passivoParado ? 'estagnado' : 'saiu do lugar', ok: passivoParado },
  ];

  const nacionalMeta = NIVEIS.nacional.meta!;
  const estadualMeta = NIVEIS.estadual.meta!;
  const doc = `# Balanceamento

> Gerado por \`src/sim/balanceamento.test.ts\` (\`npm test\`). Não edite à mão: mude os números em \`src/sim/balance.ts\` e rode os testes.

Três robôs jogam ${ROBOS.semanas} semanas (3,5 anos) a partir de Curitiba, com ${ROBOS.sementes.length} sementes cada. As campanhas são determinísticas: mesma semente, mesmo resultado. Tempo total: ${(ms / 1000).toFixed(1).replace('.', ',')} s.

## Metas

| Meta | Medido | |
|---|---|:-:|
${metas.map((m) => `| ${m.texto} | ${m.medido} | ${marca(m.ok)} |`).join('\n')}

## Os robôs

- **Sensato** — segue a consultora (sem fechar rota com menos de ${ROBOS.sensato.idadeMinimaParaFechar} semanas), aceita contratos que consegue cumprir e que pagam perto do frete spot, ocupa conjuntos ociosos pela previsão da rota madura, compra conjunto quando a previsão passa de ${reais(ROBOS.sensato.lucroMinimoCompra)}/semana mantendo ${ROBOS.sensato.reservaSemanas} semanas de custo fixo em caixa (financia com ${pct(ROBOS.sensato.entradaFinanciamento)} de entrada ou arrenda), contrata motoristas próprios e abre filial em região nova a cada ${ROBOS.sensato.conjuntosPorFilial} conjuntos.
- **Imprudente** — cresce sem olhar margem: compra um conjunto de implemento aleatório sempre que sobra ${reais(ROBOS.imprudente.caixaMinimoCompra)} além da entrada (prazo curto), aceita contratos a qualquer preço até ${ROBOS.imprudente.contratosPorConjunto} por conjunto, escolhe rotas pela receita, contrata o motorista mais barato, roda tudo com jornada irregular e excesso de peso, toma capital de giro sempre que o caixa aperta e abre filiais ao acaso.
- **Passivo** — coloca o conjunto inicial na melhor rota e não faz mais nada.

## Níveis

| Nível | Conjuntos | Receita em ${METAS.janelaSemanas} semanas | Patrimônio líquido | Regiões | Margem mínima |
|---|---:|---:|---:|---:|---:|
| Estadual | ${estadualMeta.conjuntos} | ${reais(estadualMeta.receita)} | ${reais(estadualMeta.patrimonioLiquido)} | ${estadualMeta.regioes} | ${pct(estadualMeta.margemMinima)} |
| Nacional | ${nacionalMeta.conjuntos} | ${reais(nacionalMeta.receita)} | ${reais(nacionalMeta.patrimonioLiquido)} | ${nacionalMeta.regioes} | ${pct(nacionalMeta.margemMinima)} |

${PERFIS.map((p) => `## ${p[0]!.toUpperCase()}${p.slice(1)}\n\n${tabela(res[p])}`).join('\n\n')}

## Leitura

- O começo é a parte mais dura: rota nova tem pouca carga até amadurecer, e o primeiro ano do sensato fica perto do zero. Quem compra rápido demais nessa fase entra no cheque especial.
- A dispersão entre sementes é grande de propósito: mercado, quebras, rivais e chuva mudam o ritmo. A meta usa medianas.
- O arrendamento tem limite de crédito (${reais(ARRENDAMENTO.limiteBaseSemanal)}/semana mais ${pct(ARRENDAMENTO.limiteSobreReceita)} da receita média semanal), o que freia o crescimento só com dívida.
`;
  writeFileSync(new URL('../../docs/BALANCE.md', import.meta.url), doc);

  for (const m of metas) it(m.texto, () => expect(m.ok, `${m.texto}: ${m.medido}`).toBe(true));
});
