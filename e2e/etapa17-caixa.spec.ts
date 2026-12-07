import { capturar, expect, irPara, LARGURAS, semViolacoesAxe, test } from './apoio';

const ETAPA = 'etapa-17';

for (const tela of LARGURAS) {
  test.describe(`consultora olhando o caixa — ${tela.nome} (${tela.width}px)`, () => {
    test.use({ viewport: { width: tela.width, height: tela.height }, deviceScaleFactor: 2 });

    test('da garagem cheia ao caixa dormindo: os dois lados do erro', async ({ page }) => {
      await page.goto('/');
      await page.getByLabel('Nome da empresa').fill('Parada Obrigatória');
      await page.getByRole('radio', { name: /Personalizado/ }).check();
      await page.getByLabel('Caixa inicial (R$)').fill('1500000');
      await page.getByLabel('Conjuntos iniciais').fill('3');
      await page.getByRole('button', { name: 'Fundar empresa' }).click();
      await expect(page.getByRole('heading', { name: 'Painel' })).toBeVisible();

      // 1. Frota parada: a consultora diz quanto a garagem custa por semana.
      const consultora = page.locator('section', { has: page.getByRole('heading', { name: 'A consultora recomenda' }) });
      const alerta = consultora.locator('li', { hasText: '3 conjuntos estão parados' });
      await expect(alerta).toContainText(/R\$ [\d.]+ por semana com estes conjuntos parados/);
      // Três conjuntos gastos viram um alerta só, não três avisos iguais.
      await expect(page.locator('li', { hasText: 'risco alto de quebra' })).toHaveCount(1);
      await semViolacoesAxe(page, `consultora com frota parada ${tela.nome}`);
      await capturar(page, ETAPA, `garagem-cheia-${tela.width}`);

      // A ação leva direto ao planejador, onde o botão de distribuir espera.
      await alerta.getByRole('button', { name: 'Ver o planejador de rotas' }).click();
      await expect(page.getByRole('heading', { name: 'Rotas', level: 1 })).toBeVisible();
      await page.getByRole('button', { name: 'Distribuir os 3 conjuntos' }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Abrir as 3 rotas' }).click();
      await expect(page.getByRole('status')).toContainText('3 rotas abertas');

      // 2. Com tudo rodando e o caixa cheio, o alerta vira o oposto.
      await irPara(page, 'Consultora');
      const dormindo = page.locator('li', { hasText: 'Caixa parado demais' });
      await expect(dormindo).toContainText(/semanas de custo fixo/);
      await expect(dormindo.getByRole('button', { name: 'Ver a frota' })).toBeVisible();
      await expect(page.locator('li', { hasText: 'conjuntos estão parados' })).toHaveCount(0);
      await semViolacoesAxe(page, `consultora com caixa parado ${tela.nome}`);
      await capturar(page, ETAPA, `caixa-dormindo-${tela.width}`);
    });
  });
}
