import type { Page } from '@playwright/test';
import { capturar, expect, fundarEmpresa, irPara, LARGURAS, semViolacoesAxe, test } from './apoio';

const ETAPA = 'etapa-07';

/** Edita o save e recarrega (para forçar situações raras de forma determinística). */
async function editarSave(page: Page, fn: string) {
  await page.evaluate((corpo) => {
    const chave = 'rota-brasil:save';
    const env = JSON.parse(localStorage.getItem(chave)!);
    new Function('e', corpo)(env.estado);
    localStorage.setItem(chave, JSON.stringify(env));
  }, fn);
  await page.reload();
}

for (const tela of LARGURAS) {
  test.describe(`rivais — ${tela.nome} (${tela.width}px)`, () => {
    test.use({ viewport: { width: tela.width, height: tela.height }, deviceScaleFactor: 2 });

    test('ataque a rota, resposta no preço e oferta disputada', async ({ page }) => {
      await fundarEmpresa(page);
      await irPara(page, 'Rotas');
      const nova = page.locator('section', { has: page.getByRole('heading', { name: 'Abrir nova rota' }) });
      await nova.getByLabel('Destino').selectOption('sao-paulo');
      await nova.getByRole('button', { name: 'Abrir rota' }).click();
      await page.getByRole('button', { name: 'Avançar semana' }).click();

      await editarSave(
        page,
        `e.ataques.push({ rivalId: 'transvale', rotaId: e.rotas[0].id, inicio: e.semana, ate: e.semana + 9 });
         e.ofertas[0].disputadaPor = 'rodosul';
         e.ofertas[1].renovacao = true;`,
      );
      await irPara(page, 'Rotas');
      const cartao = page.locator('section', { has: page.getByRole('heading', { name: 'Curitiba → São Paulo', level: 2 }) });
      await expect(cartao.getByText('Transvale Cargas', { exact: true })).toBeVisible();
      await expect(cartao).toContainText('Sem resposta, a rota também perde maturidade.');
      await cartao.getByLabel(/Responder a ataques de rivais/).check();
      await expect(page.getByRole('status')).toContainText('ataques de rivais serão respondidos no preço');
      await expect(cartao).toContainText('Você está respondendo no preço.');
      await expect(page.locator('.oferta').first()).toContainText('Disputada por Rodosul Logística');
      await expect(page.getByText('Renovação', { exact: true })).toBeVisible();
      await semViolacoesAxe(page, `rota atacada ${tela.nome}`);
      await capturar(page, ETAPA, `rota-atacada-${tela.width}`);

      await irPara(page, 'Mapa');
      const rivais = page.locator('section', { has: page.getByRole('heading', { name: 'Rivais' }) });
      await expect(rivais.locator('li', { hasText: 'Transvale Cargas' })).toContainText('Atacando: Curitiba → São Paulo');
      await expect(page.getByRole('list', { name: 'Legenda do mapa' })).toContainText('Sede de rival');
      await semViolacoesAxe(page, `mapa com rivais ${tela.nome}`);
      await capturar(page, ETAPA, `mapa-rivais-${tela.width}`);
    });
  });
}
