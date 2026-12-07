import type { Page } from '@playwright/test';
import { capturar, expect, fundarEmpresa, irPara, LARGURAS, semViolacoesAxe, test } from './apoio';

const ETAPA = 'etapa-06';

async function mudarCaixa(page: Page, caixa: number) {
  await page.evaluate((valor) => {
    const chave = 'rota-brasil:save';
    const env = JSON.parse(localStorage.getItem(chave)!);
    env.estado.caixa = valor;
    localStorage.setItem(chave, JSON.stringify(env));
  }, caixa);
  await page.reload();
}

for (const tela of LARGURAS) {
  test.describe(`finanças — ${tela.nome} (${tela.width}px)`, () => {
    test.use({ viewport: { width: tela.width, height: tela.height }, deviceScaleFactor: 2 });

    test('empréstimo, demonstrativo, metas e quitação', async ({ page }) => {
      await fundarEmpresa(page);
      await irPara(page, 'Rotas');
      const nova = page.locator('section', { has: page.getByRole('heading', { name: 'Abrir nova rota' }) });
      await nova.getByLabel('Destino').selectOption('sao-paulo');
      await nova.getByRole('button', { name: 'Abrir rota' }).click();
      for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Avançar semana' }).click();

      await irPara(page, 'Finanças');
      await expect(page.getByRole('heading', { name: 'Metas para virar Estadual' })).toBeVisible();
      await expect(page.getByRole('region', { name: 'Demonstrativo de resultado' })).toContainText('Lucro ou prejuízo');
      await page.getByLabel('Valor (R$)').fill('80000');
      await page.getByLabel('Prazo').selectOption('52');
      await expect(page.getByText(/Parcela de .+ por semana/)).toBeVisible();
      await page.getByRole('button', { name: 'Tomar empréstimo' }).click();
      await expect(page.getByRole('status')).toContainText('creditado no caixa');
      const dividas = page.locator('section', { has: page.getByRole('heading', { name: 'Dívidas' }) });
      await expect(dividas.locator('strong', { hasText: /^Capital de giro de/ })).toBeVisible();
      await semViolacoesAxe(page, `finanças ${tela.nome}`);
      await capturar(page, ETAPA, `financas-${tela.width}`);

      await page.getByRole('button', { name: 'Avançar semana' }).click();
      await dividas.getByRole('button', { name: /^Quitar/ }).click();
      await expect(page.getByRole('status')).toContainText('Quitação concluída');
      await expect(dividas.getByText('Nenhuma dívida.', { exact: false })).toBeVisible();
    });

    test('crise, recuperação judicial e falência', async ({ page }) => {
      await fundarEmpresa(page);
      await mudarCaixa(page, -1_000_000);
      await page.getByRole('button', { name: 'Avançar semana' }).click();
      const faixa = page.getByRole('region', { name: 'Situação financeira' });
      await expect(faixa).toContainText('Crise de caixa: 4 semanas');
      await faixa.getByRole('button', { name: 'Ver finanças' }).click();
      await expect(page.getByRole('heading', { name: 'Crise de caixa' })).toBeVisible();
      await semViolacoesAxe(page, `crise ${tela.nome}`);
      await capturar(page, ETAPA, `crise-${tela.width}`);

      await page.getByRole('button', { name: 'Pedir recuperação judicial' }).click();
      const d = page.getByRole('dialog', { name: 'Pedir recuperação judicial?' });
      await expect(d).toContainText('5 anos');
      await d.getByRole('button', { name: 'Pedir recuperação' }).click();
      await expect(page.getByRole('status')).toContainText('Recuperação judicial aprovada.');
      await expect(faixa).toContainText('Em recuperação judicial até');
      await expect(page.locator('strong', { hasText: 'Plano de recuperação judicial' })).toBeVisible();
      await semViolacoesAxe(page, `recuperação ${tela.nome}`);
      await capturar(page, ETAPA, `recuperacao-${tela.width}`);

      // Nova crise dentro de 5 anos: sem recuperação, a falência vem
      await mudarCaixa(page, -3_000_000);
      for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Avançar semana' }).click();
      await expect(page.getByRole('heading', { name: 'Expresso Teste faliu' })).toBeFocused();
      await semViolacoesAxe(page, `falência ${tela.nome}`);
      await capturar(page, ETAPA, `falencia-${tela.width}`);
      await page.getByRole('button', { name: 'Fundar nova empresa' }).click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Funde sua transportadora');
    });
  });
}
