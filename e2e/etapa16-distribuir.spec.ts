import { capturar, expect, irPara, LARGURAS, semViolacoesAxe, test } from './apoio';

const ETAPA = 'etapa-16';

/** Funda uma empresa com vários conjuntos ociosos, pelo começo personalizado. */
async function fundarComFrota(page: import('@playwright/test').Page, conjuntos: number, caixa: string, filial = 'Curitiba') {
  await page.goto('/');
  await page.getByLabel('Nome da empresa').fill('Frota Ociosa');
  await page.getByRole('radio', { name: new RegExp(filial) }).check();
  await page.getByRole('radio', { name: /Personalizado/ }).check();
  await page.getByLabel('Caixa inicial (R$)').fill(caixa);
  await page.getByLabel('Conjuntos iniciais').fill(String(conjuntos));
  await page.getByText('Opções avançadas').click();
  await page.getByLabel('Semente da partida (opcional)').fill('7');
  await page.getByRole('button', { name: 'Fundar empresa' }).click();
  await expect(page.getByRole('heading', { name: 'Painel' })).toBeVisible();
}

for (const tela of LARGURAS) {
  test.describe(`distribuir conjuntos ociosos — ${tela.nome} (${tela.width}px)`, () => {
    test.use({ viewport: { width: tela.width, height: tela.height }, deviceScaleFactor: 2 });

    test('abre uma rota para cada conjunto parado, de uma vez', async ({ page }) => {
      await fundarComFrota(page, 4, '1500000');
      await irPara(page, 'Rotas');

      const planejador = page.locator('section', { has: page.getByRole('heading', { name: 'Planejador de rotas' }) });
      await expect(planejador.getByText('4 conjuntos parados, queimando caixa na garagem.')).toBeVisible();
      await semViolacoesAxe(page, `planejador com frota ociosa ${tela.nome}`);
      await capturar(page, ETAPA, `aviso-ociosos-${tela.width}`);

      await planejador.getByRole('button', { name: 'Distribuir os 4 conjuntos' }).click();
      const dialogo = page.getByRole('dialog');
      await expect(dialogo.getByRole('heading', { name: 'Distribuir 4 conjuntos ociosos' })).toBeVisible();

      // Uma linha por conjunto, cada uma com rota, prazo e resultado acumulado.
      const tabela = dialogo.getByRole('table', { name: 'Distribuição proposta' });
      await expect(tabela.getByRole('row')).toHaveCount(5);
      const rotas = await tabela.getByRole('row').nth(1).getByRole('cell').allInnerTexts();
      expect(rotas[0]).toMatch(/→/);
      await expect(dialogo.getByText(/Juntas, as rotas consomem até/)).toBeVisible();
      await semViolacoesAxe(page, `diálogo de distribuição ${tela.nome}`);
      await capturar(page, ETAPA, `dialogo-${tela.width}`, { soVisivel: true });

      await dialogo.getByRole('button', { name: 'Abrir as 4 rotas' }).click();
      await expect(page.getByRole('status')).toContainText('4 rotas abertas, uma para cada conjunto ocioso.');

      // Todo conjunto passou a rodar: o aviso de ociosos sai e nascem 4 rotas.
      await expect(planejador.getByText(/conjuntos parados/)).toHaveCount(0);
      await expect(page.getByRole('heading', { level: 2 }).filter({ hasText: /→/ })).toHaveCount(4);
      await semViolacoesAxe(page, `rotas distribuídas ${tela.nome}`);
      await capturar(page, ETAPA, `depois-${tela.width}`);
    });

    test('na cidade difícil e com pouco caixa, ainda põe os caminhões na rua', async ({ page }) => {
      // Recife: rota nova começa no vermelho. Mesmo assim a garagem custa mais do que a rampa.
      await fundarComFrota(page, 6, '50000', 'Recife');
      await irPara(page, 'Rotas');
      const planejador = page.locator('section', { has: page.getByRole('heading', { name: 'Planejador de rotas' }) });
      await planejador.getByRole('button', { name: 'Distribuir os 6 conjuntos' }).click();
      const dialogo = page.getByRole('dialog');
      await expect(dialogo.getByRole('table', { name: 'Distribuição proposta' }).getByRole('row')).toHaveCount(7);
      await expect(dialogo.getByText(/Parados na garagem, estes conjuntos custariam/)).toBeVisible();
      await expect(dialogo.getByText(/ficam de fora/)).toHaveCount(0);
      await semViolacoesAxe(page, `distribuição em cidade difícil ${tela.nome}`);
      await capturar(page, ETAPA, `recife-${tela.width}`, { soVisivel: true });

      await dialogo.getByRole('button', { name: 'Abrir as 6 rotas' }).click();
      await expect(page.getByRole('status')).toContainText('6 rotas abertas');
      // O diálogo fecha e o foco volta para a página, sem conjunto ocioso sobrando.
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(planejador.getByText(/conjuntos parados/)).toHaveCount(0);
    });
  });
}
