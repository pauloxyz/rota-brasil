import { capturar, expect, fundarEmpresa, LARGURAS, semViolacoesAxe, test } from './apoio';

const ETAPA = 'etapa-02';

for (const tela of LARGURAS) {
  test.describe(`frota — ${tela.nome} (${tela.width}px)`, () => {
    test.use({ viewport: { width: tela.width, height: tela.height }, deviceScaleFactor: 2 });

    test('compra, acopla, vende e fecha a semana', async ({ page }) => {
      await fundarEmpresa(page);
      await page.getByRole('navigation', { name: 'Seções' }).getByRole('button', { name: 'Frota' }).click();
      await expect(page.getByRole('heading', { name: 'Frota', level: 1 })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Conjuntos (1)' })).toBeVisible();
      await semViolacoesAxe(page, `frota ${tela.nome}`);
      await capturar(page, ETAPA, `frota-inicial-${tela.width}`);

      // Financiar um cavalo: fica parado sem par
      await page.getByRole('button', { name: 'Comprar Cavalo mecânico' }).click();
      const dlg = page.getByRole('dialog', { name: 'Comprar cavalo mecânico' });
      await expect(dlg).toBeVisible();
      await expect(dlg.getByRole('radio', { name: /Financiar/ })).toBeChecked();
      await dlg.getByLabel('Prazo').selectOption('208');
      await semViolacoesAxe(page, `diálogo de compra ${tela.nome}`);
      await capturar(page, ETAPA, `dialogo-compra-${tela.width}`, { soVisivel: true });
      await dlg.getByRole('button', { name: 'Confirmar' }).click();
      await expect(page.getByRole('status')).toContainText('Compra concluída: cavalo mecânico.');
      await expect(page.getByRole('heading', { name: 'Parados sem par (1)' })).toBeVisible();

      // Arrendar um baú refrigerado: acopla sozinho ao cavalo livre
      await page.getByRole('button', { name: 'Comprar Baú refrigerado' }).click();
      const dlg2 = page.getByRole('dialog', { name: 'Comprar baú refrigerado' });
      await dlg2.getByRole('radio', { name: /Arrendar/ }).check();
      await dlg2.getByRole('button', { name: 'Confirmar' }).click();
      await expect(page.getByRole('heading', { name: 'Conjuntos (2)' })).toBeVisible();
      await semViolacoesAxe(page, `frota com 2 conjuntos ${tela.nome}`);
      await capturar(page, ETAPA, `frota-2-conjuntos-${tela.width}`);

      // Vender a carreta inicial: o cavalo fica sem par e pode ser reacoplado
      await page.getByRole('button', { name: 'Vender Carreta 02' }).click();
      const conf = page.getByRole('dialog', { name: 'Vender Carreta 02?' });
      await expect(conf).toContainText('O revendedor paga');
      await semViolacoesAxe(page, `confirmação de venda ${tela.nome}`);
      await conf.getByRole('button', { name: 'Vender' }).click();
      await expect(page.getByRole('status')).toContainText('Venda concluída: Carreta 02.');
      await expect(page.getByRole('heading', { name: 'Parados sem par (1)' })).toBeVisible();
      // O único implemento está em outro conjunto: reacoplar desfaz aquele conjunto
      const sel = page.getByLabel('Acoplar Cavalo mecânico 01 a');
      await expect(sel.locator('option')).toHaveText(['Baú refrigerado 04 (desfaz o conjunto atual)']);
      await page.getByRole('button', { name: 'Acoplar', exact: true }).click();
      await expect(page.getByRole('status')).toContainText('Conjunto formado.');
      await expect(page.getByRole('heading', { name: 'Parados sem par (1)' })).toBeVisible();
      await expect(page.getByText('Acoplar Cavalo mecânico 03 a')).toBeVisible();

      // Fechar a semana e ver o resumo no painel
      await page.getByRole('button', { name: 'Avançar semana' }).click();
      await expect(page.getByText('Ano 1 · semana 2 (janeiro)')).toBeVisible();
      await page.getByRole('navigation', { name: 'Seções' }).getByRole('button', { name: 'Painel' }).click();
      await expect(page.getByRole('heading', { name: 'Última semana' })).toBeVisible();
      await expect(page.getByText('Arrendamento', { exact: true })).toBeVisible();
      await expect(page.getByText('Venda de veículos', { exact: true })).toBeVisible();
      await semViolacoesAxe(page, `painel após turno ${tela.nome}`);
      await capturar(page, ETAPA, `painel-apos-turno-${tela.width}`);

      // Persistência
      await page.reload();
      await page.getByRole('navigation', { name: 'Seções' }).getByRole('button', { name: 'Frota' }).click();
      await expect(page.getByRole('heading', { name: 'Conjuntos (1)' })).toBeVisible();
    });
  });
}

test('compra à vista sem caixa fica bloqueada', async ({ page }) => {
  await fundarEmpresa(page, 'Recife');
  await page.getByRole('navigation', { name: 'Seções' }).getByRole('button', { name: 'Frota' }).click();
  await page.getByRole('button', { name: 'Comprar Cavalo mecânico' }).click();
  const dlg = page.getByRole('dialog', { name: 'Comprar cavalo mecânico' });
  await dlg.getByRole('radio', { name: /À vista/ }).check();
  await expect(dlg.getByRole('alert')).toContainText('Caixa insuficiente');
  await expect(dlg.getByRole('button', { name: 'Confirmar' })).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(dlg).toBeHidden();
});
