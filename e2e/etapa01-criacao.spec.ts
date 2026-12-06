import { capturar, expect, LARGURAS, semViolacoesAxe, test } from './apoio';

const ETAPA = 'etapa-01';

for (const tela of LARGURAS) {
  test.describe(`criação da empresa — ${tela.nome} (${tela.width}px)`, () => {
    test.use({ viewport: { width: tela.width, height: tela.height }, deviceScaleFactor: 2 });

    test('cria a empresa, persiste e abandona', async ({ page }) => {
      await page.goto('/');
      await expect(page.getByRole('heading', { name: 'Funde sua transportadora' })).toBeVisible();
      await semViolacoesAxe(page, `criação ${tela.nome}`);
      await capturar(page, ETAPA, `criacao-${tela.width}`);

      // Validação do nome
      await page.getByRole('button', { name: 'Fundar empresa' }).click();
      await expect(page.getByText('O nome precisa ter pelo menos 2 letras.')).toBeVisible();
      await expect(page.getByLabel('Nome da empresa')).toBeFocused();
      await semViolacoesAxe(page, `criação com erro ${tela.nome}`);

      // Escolha de filial e semente
      await page.getByLabel('Nome da empresa').fill('Transportes Serra Azul');
      await page.getByRole('radio', { name: /Rio Verde/ }).check();
      await page.getByText('Opções avançadas').click();
      await page.getByLabel('Semente da partida (opcional)').fill('2026');
      await semViolacoesAxe(page, `criação preenchida ${tela.nome}`);
      await capturar(page, ETAPA, `criacao-preenchida-${tela.width}`);
      await page.getByRole('button', { name: 'Fundar empresa' }).click();

      await expect(page.getByRole('heading', { name: 'Painel' })).toBeVisible();
      await expect(page.getByText('Rio Verde (GO)')).toBeVisible();
      await expect(page.getByText('R$ 260.000')).toBeVisible();
      await expect(page.getByText('2026', { exact: true })).toBeVisible();
      await semViolacoesAxe(page, `painel ${tela.nome}`);
      await capturar(page, ETAPA, `painel-${tela.width}`);

      // Autosave: recarregar mantém a empresa
      await page.reload();
      await expect(page.getByRole('heading', { name: 'Transportes Serra Azul' })).toBeVisible();

      // Abandonar volta à criação
      await page.getByRole('button', { name: 'Abandonar empresa' }).click();
      await page.getByRole('dialog', { name: 'Abandonar empresa?' }).getByRole('button', { name: 'Abandonar' }).click();
      await expect(page.getByRole('heading', { name: 'Funde sua transportadora' })).toBeVisible();
    });
  });
}

test('save corrompido mostra aviso em vez de quebrar', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('rota-brasil:save', '{"jogo":"rota-brasil","versao":99,"estado":{}}'));
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('versão mais nova');
  await semViolacoesAxe(page, 'aviso de save');
});
