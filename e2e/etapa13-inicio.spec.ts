import { capturar, expect, LARGURAS, semViolacoesAxe, test } from './apoio';

const ETAPA = 'etapa-13';

for (const tela of LARGURAS) {
  test.describe(`começo personalizado — ${tela.nome} (${tela.width}px)`, () => {
    test.use({ viewport: { width: tela.width, height: tela.height }, deviceScaleFactor: 2 });

    test('escolhe caixa, conjuntos e frota nova', async ({ page }) => {
      await page.goto('/');
      await page.getByLabel('Nome da empresa').fill('Rodovia Livre');
      await page.getByRole('radio', { name: /Personalizado/ }).check();

      // Validação
      await page.getByLabel('Caixa inicial (R$)').fill('10');
      await page.getByLabel('Conjuntos iniciais').fill('12');
      await page.getByRole('button', { name: 'Fundar empresa' }).click();
      await expect(page.getByText('O caixa inicial precisa ficar entre R$ 50.000 e R$ 5.000.000.')).toBeVisible();
      await expect(page.getByLabel('Caixa inicial (R$)')).toBeFocused();
      await expect(page.getByText('Escolha de 1 a 10 conjuntos.')).toBeVisible();
      await semViolacoesAxe(page, `começo com erro ${tela.nome}`);

      await page.getByLabel('Caixa inicial (R$)').fill('1200000');
      await page.getByLabel('Conjuntos iniciais').fill('4');
      await page.getByLabel('Caixa inicial (R$)').blur();
      await expect(page.getByLabel('Caixa inicial (R$)')).toHaveValue('1.200.000');
      await page.getByRole('radio', { name: 'Nova (0 km)' }).check();
      await semViolacoesAxe(page, `começo personalizado ${tela.nome}`);
      await capturar(page, ETAPA, `criacao-personalizada-${tela.width}`);
      await page.getByRole('button', { name: 'Fundar empresa' }).click();

      await expect(page.getByRole('heading', { name: 'Painel' })).toBeVisible();
      await expect(page.locator('.lista-dados li', { hasText: 'começo personalizado' })).toContainText('R$ 1.200.000, 4 conjuntos 0 km');
      await expect(page.locator('.lista-dados li', { hasText: 'Conjuntos prontos para rodar' })).toContainText('4');
      await expect(page.locator('.topo-status')).toContainText('R$ 1.200.000');
      await semViolacoesAxe(page, `painel personalizado ${tela.nome}`);
      await capturar(page, ETAPA, `painel-personalizado-${tela.width}`);

      const data = page.locator('.topo-status div', { hasText: 'Data' }).locator('dd');
      const antes = await data.textContent();
      await page.getByRole('button', { name: 'Avançar semana' }).click();
      await expect(data).not.toHaveText(antes ?? '');
    });
  });
}
