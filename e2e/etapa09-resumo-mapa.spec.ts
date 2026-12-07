import { capturar, expect, fundarEmpresa, irPara, LARGURAS, semViolacoesAxe, test } from './apoio';

const ETAPA = 'etapa-09';

for (const tela of LARGURAS) {
  test.describe(`resumo e mapa — ${tela.nome} (${tela.width}px)`, () => {
    test.use({ viewport: { width: tela.width, height: tela.height }, deviceScaleFactor: 2 });

    test('resumo da semana mostra de onde vem o resultado; mapa com rotas e cidades', async ({ page }) => {
      await fundarEmpresa(page);
      await irPara(page, 'Semana');
      await expect(page.getByText('Nenhuma semana fechada ainda', { exact: false })).toBeVisible();

      await irPara(page, 'Rotas');
      const nova = page.locator('section', { has: page.getByRole('heading', { name: 'Abrir nova rota' }) });
      await nova.getByLabel('Destino').selectOption('sao-paulo');
      await nova.getByRole('button', { name: 'Abrir rota' }).click();
      for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Avançar semana' }).click();
      await expect(page.getByRole('status')).toContainText(/Semana 3 fechada: (lucro|prejuízo) de R\$/);

      await irPara(page, 'Semana');
      const origem = page.getByRole('table', { name: /por origem/ });
      await expect(origem.getByRole('rowheader', { name: 'Curitiba → São Paulo' })).toBeVisible();
      await expect(origem.getByRole('rowheader', { name: 'Estrutura por caminhão' })).toBeVisible();
      await expect(origem.getByRole('rowheader', { name: 'Resultado da semana' })).toBeVisible();
      await expect(page.getByText('Na semana anterior o resultado foi', { exact: false })).toBeVisible();
      await semViolacoesAxe(page, `resumo ${tela.nome}`);
      await capturar(page, ETAPA, `resumo-${tela.width}`);
      await page.getByLabel('Semana', { exact: true }).selectOption({ label: 'Ano 1 · semana 1 (janeiro)' });
      await expect(page.getByRole('table', { name: /semana 1 \(janeiro\) por origem/ })).toBeVisible();

      await irPara(page, 'Mapa');
      const rotas = page.getByRole('region', { name: 'Rotas no mapa' });
      await expect(rotas.getByRole('rowheader', { name: /Curitiba → São Paulo/ })).toBeVisible();
      await expect(page.getByRole('list', { name: 'Legenda do mapa' })).toContainText('Rota com perda');
      const explorar = page.locator('.explorar');
      await page.getByLabel('Cidade para explorar').selectOption('recife');
      await expect(explorar).toContainText('Atlântico Norte Transportes');
      await expect(explorar).toContainText('não: fica a mais de 450 km');
      await semViolacoesAxe(page, `mapa completo ${tela.nome}`);
      await capturar(page, ETAPA, `mapa-${tela.width}`);
    });
  });
}
