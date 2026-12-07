import { capturar, expect, fundarEmpresa, irPara, LARGURAS, semViolacoesAxe, test } from './apoio';

const ETAPA = 'etapa-05';

for (const tela of LARGURAS) {
  test.describe(`custos e eventos — ${tela.nome} (${tela.width}px)`, () => {
    test.use({ viewport: { width: tela.width, height: tela.height }, deviceScaleFactor: 2 });

    test('riscos na previsão, sobrepeso, revisão e diesel no topo', async ({ page }) => {
      await fundarEmpresa(page);
      await expect(page.getByText('Diesel', { exact: true })).toBeVisible();
      await expect(page.getByText(/R\$\s6,20\/l/)).toBeVisible();

      await irPara(page, 'Rotas');
      const nova = page.locator('section', { has: page.getByRole('heading', { name: 'Abrir nova rota' }) });
      await nova.getByLabel('Destino').selectOption('sao-paulo');
      await expect(nova.getByText('Riscos esperados (quebra, assalto, multas)')).toBeVisible();
      await nova.getByRole('button', { name: 'Abrir rota' }).click();
      const cartao = page.locator('section', { has: page.getByRole('heading', { name: 'Curitiba → São Paulo', level: 2 }) });
      await cartao.getByLabel(/Carregar acima do limite de peso/).check();
      await expect(page.getByRole('status')).toContainText('Curitiba → São Paulo: carregando acima do limite de peso.');
      await semViolacoesAxe(page, `rota com sobrepeso ${tela.nome}`);
      await capturar(page, ETAPA, `rota-sobrepeso-${tela.width}`);

      for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Avançar semana' }).click();
      await irPara(page, 'Frota');
      await expect(page.getByText(/Risco de quebra: .+ por semana/)).toBeVisible();
      const revisao = page.getByRole('button', { name: /^Revisão \(R\$/ }).first();
      await revisao.click();
      await expect(page.getByRole('status')).toContainText('Revisão feita:');
      await semViolacoesAxe(page, `frota com revisão ${tela.nome}`);
      await capturar(page, ETAPA, `frota-${tela.width}`);
    });

    test('abre e fecha filial no mapa; faixa de greve', async ({ page }) => {
      await fundarEmpresa(page);
      await irPara(page, 'Mapa');
      await expect(page.getByRole('heading', { name: 'Mapa e filiais' })).toBeVisible();
      await page.getByLabel('Cidade', { exact: true }).selectOption('florianopolis');
      await page.getByRole('button', { name: 'Abrir filial' }).click();
      await expect(page.getByRole('status')).toContainText('Filial aberta em Florianópolis (SC).');
      const unidades = page.locator('section', { has: page.getByRole('heading', { name: 'Unidades' }) });
      await expect(unidades.locator('strong', { hasText: 'Florianópolis' })).toBeVisible();
      await expect(unidades).toContainText('R$ 5.700 por semana');
      await semViolacoesAxe(page, `mapa ${tela.nome}`);
      await capturar(page, ETAPA, `mapa-${tela.width}`);

      await page.getByRole('button', { name: 'Fechar filial de Florianópolis (SC)' }).click();
      const d = page.getByRole('dialog', { name: 'Fechar a filial de Florianópolis (SC)?' });
      await expect(d).toContainText('R$ 40.000');
      await d.getByRole('button', { name: 'Fechar filial' }).click();
      await expect(page.getByRole('status')).toContainText('Filial de Florianópolis (SC) fechada.');
      await expect(unidades.locator('strong', { hasText: 'Florianópolis' })).toHaveCount(0);

      // Greve injetada no save para exibir a faixa de eventos
      await page.evaluate(() => {
        const chave = 'rota-brasil:save';
        const env = JSON.parse(localStorage.getItem(chave)!);
        env.estado.eventos.push({ tipo: 'greve', ate: env.estado.semana + 1 });
        localStorage.setItem(chave, JSON.stringify(env));
      });
      await page.reload();
      await expect(page.getByRole('list', { name: 'Eventos em curso' })).toContainText('Greve dos caminhoneiros');
      await semViolacoesAxe(page, `faixa de greve ${tela.nome}`);
      await capturar(page, ETAPA, `greve-${tela.width}`);
    });
  });
}
