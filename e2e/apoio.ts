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
}

export async function capturar(page: Page, etapa: string, nome: string) {
  await page.screenshot({ path: `docs/capturas/${etapa}/${nome}.png`, fullPage: true });
}
