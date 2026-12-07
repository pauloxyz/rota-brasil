import { capturar, expect, fundarEmpresa, irPara, LARGURAS, semViolacoesAxe, test } from './apoio';

const ETAPA = 'etapa-18';

for (const tela of LARGURAS) {
  test.describe(`trocar de trecho — ${tela.nome} (${tela.width}px)`, () => {
    test.use({ viewport: { width: tela.width, height: tela.height }, deviceScaleFactor: 2 });

    test('compara a rota aberta com as alternativas e troca pela melhor', async ({ page }) => {
      await fundarEmpresa(page, 'Curitiba');
      await irPara(page, 'Rotas');

      // Abre de propósito um trecho ruim: Curitiba → Belém, do outro lado do país.
      const nova = page.locator('section', { has: page.getByRole('heading', { name: 'Abrir nova rota' }) });
      await nova.getByLabel('Origem').selectOption('curitiba');
      await nova.getByLabel('Destino').selectOption('belem');
      await nova.getByRole('button', { name: /^Abrir rota/ }).click();
      // O formulário já coloca o conjunto inicial na rota.
      const cartao = page.locator('section.cartao-rota', { hasText: 'Curitiba → Belém' });
      await expect(cartao.getByRole('heading', { name: 'Conjuntos (1)' })).toBeVisible();

      await cartao.getByRole('button', { name: /^Comparar com outros trechos/ }).click();
      const dialogo = page.getByRole('dialog');
      const tabela = dialogo.getByRole('table', { name: /Trechos para os conjuntos de Curitiba → Belém/ });

      // Primeira linha: a rota de hoje, com a maturidade que ela já tem.
      const hoje = tabela.getByRole('row').nth(1);
      await expect(hoje).toContainText('(hoje)');
      await expect(dialogo.getByText(/A rota de hoje entra com a maturidade/)).toBeVisible();

      // As alternativas rendem mais, e a diferença aparece com sinal.
      const melhor = tabela.getByRole('row').nth(2);
      await expect(melhor.getByRole('cell').nth(2)).toContainText('+R$');
      await expect(dialogo.getByText(/rende .* a mais em 26 semanas/)).toBeVisible();
      await semViolacoesAxe(page, `comparação de trechos ${tela.nome}`);
      await capturar(page, ETAPA, `comparacao-${tela.width}`, { soVisivel: true });

      const destino = (await melhor.getByRole('rowheader').innerText()).split(' (')[0]!.trim();
      await melhor.getByRole('button', { name: /^Trocar/ }).click();
      await expect(page.getByRole('status')).toContainText(`Curitiba → Belém virou ${destino}`);

      // A rota antiga sumiu, a nova está rodando com o mesmo conjunto.
      await expect(page.locator('section.cartao-rota', { hasText: 'Curitiba → Belém' })).toHaveCount(0);
      const trocada = page.locator('section.cartao-rota', { hasText: destino });
      await expect(trocada.getByRole('heading', { name: 'Conjuntos (1)' })).toBeVisible();
      await semViolacoesAxe(page, `depois da troca ${tela.nome}`);
      await capturar(page, ETAPA, `depois-${tela.width}`);
    });

    test('rota com contrato não troca de trecho, e a tela diz por quê', async ({ page }) => {
      await fundarEmpresa(page, 'Curitiba');
      await irPara(page, 'Rotas');
      // Aceita o contrato de partida: a rota dele fica presa até o fim do contrato.
      await page.locator('li.oferta').first().getByRole('button', { name: /^Aceitar/ }).click();
      const comContrato = page.locator('section.cartao-rota', { hasText: 'Contrato com' }).first();
      const botao = comContrato.getByRole('button', { name: /^Comparar com outros trechos/ });
      await expect(botao).toBeDisabled();
      await expect(botao).toHaveAttribute('title', /rescinda antes de trocar de trecho/);
    });
  });
}
