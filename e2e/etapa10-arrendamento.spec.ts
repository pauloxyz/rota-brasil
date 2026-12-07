import { capturar, expect, fundarEmpresa, irPara, LARGURAS, semViolacoesAxe, test } from './apoio';

const ETAPA = 'etapa-10';

for (const tela of LARGURAS) {
  test.describe(`limite de arrendamento — ${tela.nome} (${tela.width}px)`, () => {
    test.use({ viewport: { width: tela.width, height: tela.height }, deviceScaleFactor: 2 });

    test('mostra o limite livre e bloqueia o leasing acima dele', async ({ page }) => {
      await fundarEmpresa(page);
      await irPara(page, 'Frota');
      await page.getByRole('button', { name: 'Comprar Cavalo mecânico' }).click();
      const dlg = page.getByRole('dialog', { name: 'Comprar cavalo mecânico' });
      await dlg.getByRole('radio', { name: /Arrendar/ }).check();
      await expect(dlg.getByText(/Limite livre: R\$\s?6\.000\/semana/)).toBeVisible();
      await expect(dlg.getByRole('button', { name: 'Confirmar' })).toBeEnabled();
      await dlg.getByRole('button', { name: 'Cancelar' }).click();

      // Carteira de leasing já no teto: o arrendador não aprova mais
      await page.evaluate(() => {
        const chave = 'rota-brasil:save';
        const env = JSON.parse(localStorage.getItem(chave)!);
        const cavalo = env.estado.frota[0];
        cavalo.aquisicao = { tipo: 'arrendado', parcela: 5900, semanasRestantes: 100 };
        localStorage.setItem(chave, JSON.stringify(env));
      });
      await page.reload();
      await irPara(page, 'Frota');
      await page.getByRole('button', { name: 'Comprar Cavalo mecânico' }).click();
      await dlg.getByRole('radio', { name: /Arrendar/ }).check();
      await expect(dlg.getByRole('alert')).toContainText('O arrendador não aprova');
      await expect(dlg.getByRole('button', { name: 'Confirmar' })).toBeDisabled();
      await semViolacoesAxe(page, `leasing recusado ${tela.nome}`);
      await capturar(page, ETAPA, `leasing-recusado-${tela.width}`, { soVisivel: true });
    });
  });
}
