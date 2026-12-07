import { capturar, expect, fundarEmpresa, irPara, LARGURAS, semViolacoesAxe, test } from './apoio';

const ETAPA = 'etapa-03';

for (const tela of LARGURAS) {
  test.describe(`rotas — ${tela.nome} (${tela.width}px)`, () => {
    test.use({ viewport: { width: tela.width, height: tela.height }, deviceScaleFactor: 2 });

    test('abre rota com previsão, roda semanas e fecha contrato', async ({ page }) => {
      await fundarEmpresa(page);
      await irPara(page, 'Rotas');
      await expect(page.getByText('Nenhuma rota aberta.')).toBeVisible();

      // Validação: rota longe de qualquer filial
      const nova = page.getByRole('region', { name: 'Abrir nova rota' }).or(page.locator('section', { has: page.getByRole('heading', { name: 'Abrir nova rota' }) }));
      await nova.getByLabel('Origem').selectOption('recife');
      await nova.getByLabel('Destino').selectOption('fortaleza');
      await expect(nova.getByText('Origem ou destino precisa ficar a até 450 km de uma filial.')).toBeVisible();
      await expect(nova.getByRole('button', { name: 'Abrir rota' })).toBeDisabled();

      // Previsão antes de abrir
      await nova.getByLabel('Origem').selectOption('curitiba');
      await nova.getByLabel('Destino').selectOption('sao-paulo');
      await nova.getByLabel('Carga').selectOption('seca');
      const tabela = nova.getByRole('table', { name: /Previsão semanal da nova rota/ });
      await expect(tabela.getByRole('columnheader', { name: 'Se um rival atacar' })).toBeVisible();
      await expect(tabela.getByRole('rowheader', { name: 'Motoristas' })).toBeVisible();
      await semViolacoesAxe(page, `rotas com previsão ${tela.nome}`);
      await capturar(page, ETAPA, `nova-rota-previsao-${tela.width}`);
      await nova.getByRole('button', { name: 'Abrir rota' }).click();
      await expect(page.getByRole('status')).toContainText('Rota aberta: Curitiba → São Paulo, com um conjunto rodando.');

      const cartao = page.locator('section', { has: page.getByRole('heading', { name: 'Curitiba → São Paulo', level: 2 }) });
      await expect(cartao.getByRole('heading', { name: 'Conjuntos (1)' })).toBeVisible();
      await expect(cartao.getByText('Ainda não rodou.')).toBeVisible();

      for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Avançar semana' }).click();
      await expect(page.getByText('Ano 1 · semana 5 (janeiro)')).toBeVisible();
      await expect(cartao.getByText('Transportado')).toBeVisible();
      await expect(cartao.getByText(/Maturidade \d/)).toBeVisible();

      // Contrato
      const oferta = page.locator('li.oferta').first();
      const cliente = (await oferta.getByRole('heading', { level: 3 }).textContent()) ?? '';
      await oferta.getByRole('button', { name: /^Aceitar/ }).click();
      // O único conjunto já roda: o jogo pede confirmação
      await page.getByRole('dialog', { name: 'Aceitar sem caminhão livre?' }).getByRole('button', { name: 'Aceitar mesmo assim' }).click();
      await expect(page.getByRole('status')).toContainText(`Contrato fechado com ${cliente}.`);
      await expect(page.getByText(`Contrato com ${cliente}`)).toBeVisible();
      await semViolacoesAxe(page, `rotas com contrato ${tela.nome}`);
      await capturar(page, ETAPA, `rotas-contrato-${tela.width}`);

      await page.getByRole('button', { name: 'Avançar semana' }).click();
      await irPara(page, 'Painel');
      await expect(page.getByText('Fretes spot', { exact: true })).toBeVisible();
      await semViolacoesAxe(page, `painel ${tela.nome}`);
      await capturar(page, ETAPA, `painel-${tela.width}`);

      await irPara(page, 'Frota');
      await expect(page.getByText('Rodando em Curitiba → São Paulo')).toBeVisible();
    });
  });
}

test('fechar rota pede confirmação e libera o conjunto', async ({ page }) => {
  await fundarEmpresa(page);
  await irPara(page, 'Rotas');
  const nova = page.locator('section', { has: page.getByRole('heading', { name: 'Abrir nova rota' }) });
  await nova.getByLabel('Destino').selectOption('porto-alegre');
  await nova.getByRole('button', { name: 'Abrir rota' }).click();
  await page.getByRole('button', { name: 'Fechar rota Curitiba → Porto Alegre' }).click();
  const d = page.getByRole('dialog', { name: 'Fechar Curitiba → Porto Alegre?' });
  await semViolacoesAxe(page, 'confirmação de fechar rota');
  await d.getByRole('button', { name: 'Fechar rota' }).click();
  await expect(page.getByText('Nenhuma rota aberta.')).toBeVisible();
  await expect(page.getByText('Conjuntos ociosos').locator('..').getByText('1')).toBeVisible();
});
