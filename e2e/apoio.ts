import { test as base, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

export const LARGURAS = [
  { nome: 'desktop', width: 1440, height: 900 },
  { nome: 'celular', width: 390, height: 844 },
] as const;

/** Teste-base: qualquer erro no console ou exceção na página reprova o teste. */
export const test = base.extend<{ errosConsole: string[] }>({
  errosConsole: [
    async ({ page }, use) => {
      const erros: string[] = [];
      page.on('console', (m) => {
        if (m.type() === 'error') erros.push(m.text());
      });
      page.on('pageerror', (e) => erros.push(e.message));
      await use(erros);
      expect(erros, 'erros no console').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export async function semViolacoesAxe(page: Page, contexto: string) {
  const r = await new AxeBuilder({ page }).analyze();
  const resumo = r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  expect(resumo, `violações axe em ${contexto}`).toEqual([]);
  const larguras = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, janela: window.innerWidth }));
  expect(larguras.doc, `rolagem horizontal em ${contexto}`).toBeLessThanOrEqual(larguras.janela);
}

/** Captura a página inteira; com diálogo aberto, só a área visível (o modal é fixo na tela). */
export async function capturar(page: Page, etapa: string, nome: string, opcoes: { soVisivel?: boolean } = {}) {
  await page.screenshot({ path: `docs/capturas/${etapa}/${nome}.png`, fullPage: !opcoes.soVisivel });
}

/** Funda uma empresa pela interface, com semente fixa. */
export async function fundarEmpresa(page: Page, filial = 'Curitiba', nome = 'Expresso Teste', semente = '7') {
  await page.goto('/');
  await page.getByLabel('Nome da empresa').fill(nome);
  await page.getByRole('radio', { name: new RegExp(filial) }).check();
  await page.getByText('Opções avançadas').click();
  await page.getByLabel('Semente da partida (opcional)').fill(semente);
  await page.getByRole('button', { name: 'Fundar empresa' }).click();
  await expect(page.getByRole('heading', { name: 'Painel' })).toBeVisible();
}

export async function irPara(page: Page, aba: string) {
  await page.getByRole('navigation', { name: 'Seções' }).getByRole('button', { name: aba }).click();
  await expect(page.getByRole('heading', { name: aba, level: 1 })).toBeVisible();
}
