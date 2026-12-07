import { capturar, expect, fundarEmpresa, irPara, LARGURAS, semViolacoesAxe, test } from './apoio';

const ETAPA = 'etapa-12';

for (const tela of LARGURAS) {
  test.describe(`melhorias da campanha — ${tela.nome} (${tela.width}px)`, () => {
    test.use({ viewport: { width: tela.width, height: tela.height }, deviceScaleFactor: 2 });

    test('melhores rotas, contrato de partida, rescisão, compra de conjunto e agenda', async ({ page }) => {
      await fundarEmpresa(page);
      await expect(page.getByText(/oferece um contrato de partida/)).toBeVisible();

      // Melhores rotas para o conjunto ocioso: abre a primeira
      await irPara(page, 'Rotas');
      const melhores = page.locator('section', { has: page.getByRole('heading', { name: 'Melhores rotas novas' }) });
      const tabela = melhores.getByRole('table', { name: /Melhores rotas novas para: Cavalo mecânico 01/ });
      await expect(tabela.getByRole('row')).toHaveCount(6);
      await semViolacoesAxe(page, `melhores rotas ${tela.nome}`);
      await capturar(page, ETAPA, `melhores-rotas-${tela.width}`);
      await tabela.getByRole('button', { name: /^Abrir/ }).first().click();
      await expect(page.getByRole('status')).toContainText('com um conjunto rodando');

      // Contrato de partida aceito sem caminhão livre: a consultora alerta e oferece rescindir
      const ofertas = page.locator('li.oferta');
      await ofertas.first().getByRole('button', { name: /^Aceitar/ }).click();
      const aviso = page.getByRole('dialog', { name: 'Aceitar sem caminhão livre?' });
      await expect(aviso).toContainText('a multa chega a');
      await semViolacoesAxe(page, `aceitar sem caminhão ${tela.nome}`);
      await aviso.getByRole('button', { name: 'Aceitar mesmo assim' }).click();
      await irPara(page, 'Consultora');
      const alerta = page.getByRole('list', { name: 'Diagnósticos' }).getByRole('listitem').filter({ hasText: 'sem caminhão' });
      await expect(alerta.getByRole('button', { name: /^Rescindir o contrato \(multa de R\$/ })).toBeVisible();
      await semViolacoesAxe(page, `consultora contrato parado ${tela.nome}`);
      await capturar(page, ETAPA, `consultora-contrato-${tela.width}`);

      // Rescisão pela rota, com confirmação
      await irPara(page, 'Rotas');
      await page.getByRole('button', { name: /^Rescindir contrato com/ }).click();
      const conf = page.getByRole('dialog', { name: /Rescindir o contrato com/ });
      await expect(conf).toContainText('A multa de rescisão é de');
      await semViolacoesAxe(page, `rescisão ${tela.nome}`);
      await conf.getByRole('button', { name: 'Rescindir contrato' }).click();
      await expect(page.getByRole('status')).toContainText('rescindido');

      // Compra de conjunto completo
      await irPara(page, 'Frota');
      await page.getByRole('button', { name: /^Conjunto com carreta/ }).click();
      const dlg = page.getByRole('dialog', { name: 'Comprar conjunto com carreta' });
      await dlg.getByRole('radio', { name: /Financiar/ }).check();
      await semViolacoesAxe(page, `compra de conjunto ${tela.nome}`);
      await capturar(page, ETAPA, `compra-conjunto-${tela.width}`, { soVisivel: true });
      await dlg.getByRole('button', { name: 'Confirmar' }).click();
      await expect(page.getByRole('status')).toContainText('Compra concluída: conjunto com carreta.');
      await expect(page.getByRole('heading', { name: 'Conjuntos (2)' })).toBeVisible();

      // Agenda: IPVA em parcelas
      await irPara(page, 'Finanças');
      const agenda = page.locator('section', { has: page.getByRole('heading', { name: /Agenda das próximas/ }) });
      await expect(agenda.getByText('IPVA da frota, parcela 1 de 3')).toBeVisible();
      await semViolacoesAxe(page, `agenda ${tela.nome}`);
      await capturar(page, ETAPA, `agenda-${tela.width}`);
    });
  });
}
