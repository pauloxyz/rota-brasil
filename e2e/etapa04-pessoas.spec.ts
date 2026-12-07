import { capturar, expect, fundarEmpresa, irPara, LARGURAS, semViolacoesAxe, test } from './apoio';

const ETAPA = 'etapa-04';

for (const tela of LARGURAS) {
  test.describe(`pessoas — ${tela.nome} (${tela.width}px)`, () => {
    test.use({ viewport: { width: tela.width, height: tela.height }, deviceScaleFactor: 2 });

    test('contrata, treina, muda jornada e demite', async ({ page }) => {
      await fundarEmpresa(page);
      await irPara(page, 'Pessoas');
      await expect(page.getByRole('heading', { name: 'Motoristas (1)' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Candidatos (4)' })).toBeVisible();
      await semViolacoesAxe(page, `pessoas ${tela.nome}`);
      await capturar(page, ETAPA, `pessoas-${tela.width}`);

      const motoristas = page.locator('section', { has: page.getByRole('heading', { name: /^Motoristas/ }) });
      const primeiro = (await motoristas.getByRole('heading', { level: 3 }).first().textContent()) ?? '';
      const candidato = page.locator('section', { has: page.getByRole('heading', { name: /^Candidatos/ }) }).locator('li').first();
      const nomeCand = (await candidato.getByRole('heading', { level: 3 }).textContent()) ?? '';
      await candidato.getByRole('button', { name: /^Contratar/ }).click();
      await expect(page.getByRole('status')).toContainText(`Contratação concluída: ${nomeCand}.`);
      await expect(page.getByRole('heading', { name: 'Motoristas (2)' })).toBeVisible();

      await page.getByRole('button', { name: `Treinar (R$ 3.500) ${primeiro}` }).click();
      await expect(page.getByRole('status')).toContainText(`Treinamento concluído: ${primeiro}.`);
      await expect(motoristas.locator('li', { hasText: primeiro }).getByText('nível 1 de 3')).toBeVisible();

      // Rota com jornada dupla: o motorista contratado vira o segundo da dupla
      await irPara(page, 'Rotas');
      const nova = page.locator('section', { has: page.getByRole('heading', { name: 'Abrir nova rota' }) });
      await nova.getByLabel('Destino').selectOption('sao-paulo');
      await nova.getByRole('button', { name: 'Abrir rota' }).click();
      const cartao = page.locator('section', { has: page.getByRole('heading', { name: 'Curitiba → São Paulo', level: 2 }) });
      await cartao.getByLabel('Jornada dos motoristas').selectOption('dupla');
      await expect(page.getByRole('status')).toContainText('Jornada de Curitiba → São Paulo: Dupla de motoristas.');
      await expect(cartao.getByText(`${primeiro} e ${nomeCand}`)).toBeVisible();
      await semViolacoesAxe(page, `rota com dupla ${tela.nome}`);
      await capturar(page, ETAPA, `rota-dupla-${tela.width}`);

      await cartao.getByLabel('Jornada dos motoristas').selectOption('irregular');
      await expect(cartao.getByText('Ignora as 11 h de descanso.', { exact: false })).toBeVisible();
      await cartao.getByLabel('Jornada dos motoristas').selectOption('padrao');

      // Demitir o titular: o segundo assume; demitir os dois deixa terceirizado
      await irPara(page, 'Pessoas');
      for (const nome of [primeiro, nomeCand]) {
        await page.getByRole('button', { name: `Demitir ${nome}` }).click();
        const d = page.getByRole('dialog', { name: `Demitir ${nome}?` });
        await expect(d).toContainText('Rescisão sem justa causa');
        await d.getByRole('button', { name: 'Demitir' }).click();
        await expect(page.getByRole('status')).toContainText(`Desligamento concluído: ${nome}.`);
      }
      await expect(page.getByText('1 vaga está coberta por terceirizado')).toBeVisible();
      await semViolacoesAxe(page, `pessoas com vaga descoberta ${tela.nome}`);
      await capturar(page, ETAPA, `pessoas-sem-motorista-${tela.width}`);

      await page.getByRole('button', { name: 'Avançar semana' }).click();
      await irPara(page, 'Painel');
      await expect(page.getByText('Terceirizados', { exact: true })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Notícias' })).toBeVisible();
      await semViolacoesAxe(page, `painel ${tela.nome}`);
    });
  });
}
