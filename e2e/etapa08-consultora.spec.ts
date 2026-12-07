import { capturar, expect, fundarEmpresa, irPara, LARGURAS, semViolacoesAxe, test } from './apoio';

const ETAPA = 'etapa-08';

for (const tela of LARGURAS) {
  test.describe(`consultora — ${tela.nome} (${tela.width}px)`, () => {
    test.use({ viewport: { width: tela.width, height: tela.height }, deviceScaleFactor: 2 });

    test('diagnostica, executa a ação e permite ignorar', async ({ page }) => {
      await fundarEmpresa(page);
      const painel = page.locator('section', { has: page.getByRole('heading', { name: 'A consultora recomenda' }) });
      await expect(painel.getByRole('heading', { name: 'Um conjunto está parado' })).toBeVisible();
      await expect(page.getByRole('button', { name: /Consultora 1 alerta/ })).toBeVisible();
      await semViolacoesAxe(page, `painel com consultora ${tela.nome}`);
      await capturar(page, ETAPA, `painel-${tela.width}`);
      await painel.getByRole('button', { name: 'Ver o planejador de rotas' }).click();
      await expect(page.getByRole('heading', { name: 'Rotas', level: 1 })).toBeVisible();

      // Frota gasta: a consultora sugere revisão
      await page.evaluate(() => {
        const chave = 'rota-brasil:save';
        const env = JSON.parse(localStorage.getItem(chave)!);
        for (const v of env.estado.frota) v.condicao = 0.4;
        localStorage.setItem(chave, JSON.stringify(env));
      });
      await page.reload();
      await irPara(page, 'Consultora');
      const lista = page.getByRole('list', { name: 'Diagnósticos' });
      await expect(lista.getByRole('heading', { name: /Risco alto de quebra/ })).toBeVisible();
      await semViolacoesAxe(page, `consultora ${tela.nome}`);
      await capturar(page, ETAPA, `consultora-${tela.width}`);
      await lista.getByRole('button', { name: 'Revisar o conjunto' }).click();
      await expect(page.getByRole('status')).toContainText('Feito: revisar o conjunto.');
      await expect(lista.getByRole('heading', { name: /Risco alto de quebra/ })).toHaveCount(0);

      await lista.getByRole('button', { name: 'Ignorar por 8 semanas (alerta: Um conjunto está parado)' }).click();
      await expect(page.getByText('Nada a corrigir agora', { exact: false })).toBeVisible();
    });
  });
}
