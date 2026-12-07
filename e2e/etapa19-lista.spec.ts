import { capturar, expect, irPara, LARGURAS, semViolacoesAxe, test } from './apoio';

const ETAPA = 'etapa-19';

/** Funda com 7 conjuntos e distribui todos: a carteira passa do limite da lista compacta. */
async function carteiraGrande(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.getByLabel('Nome da empresa').fill('Carteira Cheia');
  await page.getByRole('radio', { name: /Personalizado/ }).check();
  await page.getByLabel('Caixa inicial (R$)').fill('2000000');
  await page.getByLabel('Conjuntos iniciais').fill('7');
  await page.getByText('Opções avançadas').click();
  await page.getByLabel('Semente da partida (opcional)').fill('7');
  await page.getByRole('button', { name: 'Fundar empresa' }).click();
  await expect(page.getByRole('heading', { name: 'Painel' })).toBeVisible();
  await irPara(page, 'Rotas');
  await page.getByRole('button', { name: 'Distribuir os 7 conjuntos' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Abrir as 7 rotas' }).click();
  await expect(page.getByRole('status')).toContainText('7 rotas abertas');
}

for (const tela of LARGURAS) {
  test.describe(`lista compacta de rotas — ${tela.nome} (${tela.width}px)`, () => {
    test.use({ viewport: { width: tela.width, height: tela.height }, deviceScaleFactor: 2 });

    test('da carteira inteira numa tabela ao cartão de uma rota', async ({ page }) => {
      await carteiraGrande(page);

      // Com 7 rotas, a aba já abre na lista: nenhum cartão aberto de saída.
      const tabela = page.getByRole('table', { name: /Carteira de 7 rotas/ });
      await expect(tabela).toBeVisible();
      await expect(page.locator('section.cartao-rota')).toHaveCount(0);
      await expect(page.getByRole('radio', { name: 'Lista compacta' })).toBeChecked();

      // Uma linha por rota, mais o rodapé da carteira com as somas.
      await expect(tabela.locator('tbody tr')).toHaveCount(7);
      const rodape = tabela.locator('tfoot tr');
      await expect(rodape.getByRole('rowheader')).toHaveText('Carteira');
      await expect(rodape.getByRole('cell').nth(2)).toContainText('R$');
      await semViolacoesAxe(page, `lista compacta ${tela.nome}`);
      await capturar(page, ETAPA, `lista-${tela.width}`);

      // Ordena pelo lucro: o cabeçalho diz em que ordem está, e o primeiro vira o último.
      const lucro = tabela.getByRole('columnheader', { name: /^Lucro na semana/ });
      await expect(lucro).toHaveAttribute('aria-sort', 'ascending');
      const pior = await tabela.locator('tbody tr').first().getByRole('rowheader').innerText();
      await lucro.getByRole('button').click();
      await expect(lucro).toHaveAttribute('aria-sort', 'descending');
      await expect(tabela.locator('tbody tr').last().getByRole('rowheader')).toHaveText(pior);

      // Abrir o cartão de uma rota mostra a previsão inteira, sem sair da lista.
      const linha = tabela.locator('tbody tr').first();
      const nome = (await linha.getByRole('rowheader').innerText()).split(' · ')[0]!.trim();
      await linha.getByRole('button', { name: /^Abrir/ }).click();
      const cartao = page.locator('section.cartao-rota', { hasText: nome });
      await expect(cartao.getByRole('heading', { name: /^Conjuntos \(/ })).toBeVisible();
      await expect(cartao.getByRole('button', { name: /^Comparar com outros trechos/ })).toBeVisible();
      await semViolacoesAxe(page, `cartão aberto na lista ${tela.nome}`);
      await capturar(page, ETAPA, `cartao-aberto-${tela.width}`);
      await linha.getByRole('button', { name: /^Fechar o cartão/ }).click();
      await expect(page.locator('section.cartao-rota')).toHaveCount(0);
    });

    test('a escolha entre cartões e lista sobrevive ao recarregar', async ({ page }) => {
      await carteiraGrande(page);
      await page.getByRole('radio', { name: 'Cartões' }).check();
      await expect(page.locator('section.cartao-rota')).toHaveCount(7);
      await expect(page.getByRole('table', { name: /Carteira de 7 rotas/ })).toHaveCount(0);
      await semViolacoesAxe(page, `cartões com carteira grande ${tela.nome}`);

      await page.reload();
      await irPara(page, 'Rotas');
      await expect(page.getByRole('radio', { name: 'Cartões' })).toBeChecked();
      await expect(page.locator('section.cartao-rota')).toHaveCount(7);
    });

    test('com poucas rotas não há escolha de modo: o cartão basta', async ({ page }) => {
      await page.goto('/');
      await page.getByLabel('Nome da empresa').fill('Uma Rota So');
      await page.getByRole('radio', { name: /Curitiba/ }).check();
      await page.getByText('Opções avançadas').click();
      await page.getByLabel('Semente da partida (opcional)').fill('7');
      await page.getByRole('button', { name: 'Fundar empresa' }).click();
      await irPara(page, 'Rotas');
      const nova = page.locator('section', { has: page.getByRole('heading', { name: 'Abrir nova rota' }) });
      await nova.getByRole('button', { name: /^Abrir rota/ }).click();
      await expect(page.locator('section.cartao-rota')).toHaveCount(1);
      await expect(page.getByRole('radiogroup', { name: 'Mostrar as rotas como' })).toHaveCount(0);
    });
  });
}
