import { capturar, expect, fundarEmpresa, irPara, LARGURAS, semViolacoesAxe, test } from './apoio';

const ETAPA = 'etapa-15';

for (const tela of LARGURAS) {
  test.describe(`planejador de rotas — ${tela.nome} (${tela.width}px)`, () => {
    test.use({ viewport: { width: tela.width, height: tela.height }, deviceScaleFactor: 2 });

    test('mostra a curva da rota, filtra por carga e abre a melhor', async ({ page }) => {
      await fundarEmpresa(page, 'Recife');
      await irPara(page, 'Rotas');

      const planejador = page.locator('section', { has: page.getByRole('heading', { name: 'Planejador de rotas' }) });
      const tabela = planejador.getByRole('table', { name: /Melhores rotas para: Cavalo mecânico 01/ });
      await expect(tabela.getByRole('row')).toHaveCount(9);
      await expect(planejador.getByText(/rotas possíveis a partir das suas filiais/)).toBeVisible();

      // Mesmo na cidade mais difícil, a melhor rota fica positiva e acumula lucro no horizonte.
      const primeira = tabela.getByRole('row').nth(1);
      await expect(primeira.getByRole('cell').nth(3)).toContainText(/semana/);
      // "Caixa que consome" é R$ quando a rota começa no vermelho e "—" quando nasce no azul.
      await expect(primeira.getByRole('cell').nth(4)).toHaveText(/^(R\$.*|—)$/);
      const acumulado = await primeira.getByRole('cell').nth(6).innerText();
      expect(Number(acumulado.replace(/\D/g, ''))).toBeGreaterThan(0);
      await expect(primeira.getByRole('cell').nth(6)).not.toHaveClass(/negativo/);

      await semViolacoesAxe(page, `planejador ${tela.nome}`);
      await capturar(page, ETAPA, `planejador-${tela.width}`);

      // Filtro de carga: o conjunto com carreta leva seca e granel, mas o Nordeste não gera grãos.
      await planejador.getByLabel('Carga').selectOption('granel');
      await expect(planejador.getByText(/Nenhuma rota de granel/)).toBeVisible();
      await planejador.getByLabel('Carga').selectOption('seca');
      await expect(tabela.getByRole('row').nth(1).getByRole('cell').first()).toHaveText('Carga seca');
      await planejador.getByLabel('Carga').selectOption('');

      // Abrir a melhor rota coloca o conjunto para rodar.
      await primeira.getByRole('button', { name: /^Abrir/ }).click();
      await expect(page.getByRole('status')).toContainText('com um conjunto rodando');

      // A previsão de uma rota nova explica quando ela vira.
      await page.getByLabel('Destino').selectOption({ index: 3 });
      await expect(page.getByText(/acumula .* em \d+ semanas/)).toBeVisible();
      await semViolacoesAxe(page, `previsão com maturação ${tela.nome}`);
      await capturar(page, ETAPA, `previsao-maturacao-${tela.width}`);
    });
  });
}
