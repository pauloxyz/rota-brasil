import { writeFileSync, mkdirSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';
import { capturar, fundarEmpresa, irPara, semViolacoesAxe, test } from '../e2e/apoio';

/**
 * Joga 100 semanas pela interface como um jogador cuidadoso. Todas as decisões vêm do que a tela mostra
 * (previsões, ofertas, recomendações). O save só é lido para registrar a evolução no diário.
 */

const SEMANAS = 100;
const PERFIL = process.env.PERFIL === 'ousado' ? 'ousado' : 'cauteloso';
/** Cidade da sede: define a dificuldade. Curitiba é o padrão; CIDADE=Recife joga o começo mais duro. */
const CIDADE = process.env.CIDADE ?? 'Curitiba';
const SEMENTE = process.env.SEMENTE ?? '7';
const SUFIXO = `${PERFIL}${CIDADE === 'Curitiba' ? '' : `-${CIDADE.toLowerCase()}`}${SEMENTE === '7' ? '' : `-s${SEMENTE}`}`;
const ETAPA = `etapa-11/${SUFIXO}`;
/** Cauteloso: só financia com folga grande. Ousado: reserva menor e arrenda quando não dá para financiar. */
const RESERVA = PERFIL === 'ousado' ? 60_000 : 180_000;
const FOLGA_COMPRA = PERFIL === 'ousado' ? 0 : 70_000;
const INTERVALO_COMPRA = PERFIL === 'ousado' ? 2 : 3;

const moeda = (t: string) => {
  const neg = /-|−/.test(t);
  const n = Number(t.replace(/[^\d]/g, ''));
  return neg ? -n : n;
};

interface Diario {
  semana: number;
  caixa: number;
  nivel: string;
  conjuntos: number;
  rotas: number;
  filiais: number;
  motoristas: number;
  resultado: number;
  aviso: string;
  msTurno: number;
  acoes: string[];
  piores?: string;
  diagnosticos?: string;
}

async function estado(page: Page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem('rota-brasil:save')!).estado);
}

async function caixa(page: Page) {
  return moeda(await page.locator('.topo-status div', { hasText: 'Caixa' }).locator('dd').innerText());
}

async function aviso(page: Page) {
  const s = page.getByRole('status');
  return (await s.count()) ? (await s.first().innerText()).trim() : '';
}

/** Segue a consultora: executa a ação principal do primeiro alerta que faça sentido. */
async function seguirConsultora(page: Page, semana: number, acoes: string[]) {
  await irPara(page, 'Consultora');
  for (let i = 0; i < 4; i++) {
    const itens = page.getByRole('list', { name: 'Diagnósticos' }).getByRole('listitem');
    const n = await itens.count();
    let feito = false;
    for (let k = 0; k < n; k++) {
      const item = itens.nth(k);
      const titulo = (await item.getByRole('heading').first().innerText()).trim();
      const botao = item.locator('button.botao-principal');
      if (!(await botao.count())) continue;
      const rotulo = (await botao.innerText()).trim();
      // Rota nova perde dinheiro enquanto amadurece: não fecha nem retira nas primeiras semanas.
      if (/Fechar a rota|Retirar/i.test(rotulo) && semana < 20) continue;
      if (/^(Ver|Ir|Abrir a aba|Colocar em uma rota)/i.test(rotulo)) continue;
      // Rescindir só quando o contrato não tem caminhão e não há compra à vista (o cauteloso prefere sair)
      if (/^Rescindir/.test(rotulo) && PERFIL === 'ousado' && semana < 20) continue;
      await botao.click();
      acoes.push(`consultora: ${titulo} → ${rotulo} (${await aviso(page)})`);
      if (!(await page.getByRole('heading', { name: 'Consultora', level: 1 }).count())) await irPara(page, 'Consultora');
      feito = true;
      break;
    }
    if (!feito) break;
  }
}

/** Abre a melhor rota sugerida para o primeiro conjunto ocioso. */
async function abrirMelhorRota(page: Page, acoes: string[]): Promise<boolean> {
  await irPara(page, 'Rotas');
  const tabela = page.getByRole('table', { name: /Melhores rotas para: .*\(ocioso\)/ });
  if (!(await tabela.count())) return false;
  const linha = tabela.getByRole('row').nth(1);
  // Colunas: carga, distância, lucro na 1ª semana, fica positiva em, consome até virar, lucro maduro, acumulado, ação.
  const consome = moeda(await linha.getByRole('cell').nth(4).innerText());
  const acumulado = moeda(await linha.getByRole('cell').nth(6).innerText());
  if (acumulado / 26 < (PERFIL === 'ousado' ? 0 : 800)) return false;
  // O caminhão parado custa de qualquer jeito: só não abre a rota se o buraco até virar não couber no caixa.
  const caixa = (await estado(page)).caixa;
  if (consome > Math.max(0, caixa - RESERVA)) return false;
  await linha.getByRole('button', { name: /^Abrir/ }).click();
  acoes.push(`rota: ${await aviso(page)} (acumulado previsto ${Math.round(acumulado)} em 26 semanas, consome ${Math.round(consome)})`);
  return true;
}

/** Compra um conjunto completo se a saída de caixa respeitar a reserva; o ousado arrenda quando não dá para financiar. */
async function comprarConjunto(page: Page, implemento: string, acoes: string[]) {
  await irPara(page, 'Frota');
  const cx = await caixa(page);
  await page.getByRole('button', { name: new RegExp(`^Conjunto com ${implemento.toLowerCase()}`) }).click();
  const dlg = page.getByRole('dialog', { name: `Comprar conjunto com ${implemento.toLowerCase()}` });
  await dlg.getByRole('radio', { name: /Financiar/ }).check();
  await dlg.getByLabel('Prazo').selectOption('208');
  const saida = moeda(await dlg.locator('dt:has-text("Sai do caixa agora") + dd').innerText());
  const confirmar = dlg.getByRole('button', { name: 'Confirmar' });
  if (cx - saida < RESERVA + FOLGA_COMPRA) {
    if (PERFIL !== 'ousado' || cx < RESERVA) {
      await dlg.getByRole('button', { name: 'Cancelar' }).click();
      return false;
    }
    await dlg.getByRole('radio', { name: /Arrendar/ }).check();
  }
  if (await confirmar.isDisabled()) {
    acoes.push(`compra recusada: ${(await dlg.getByRole('alert').allInnerTexts()).join(' ')}`);
    await dlg.getByRole('button', { name: 'Cancelar' }).click();
    return false;
  }
  await confirmar.click();
  acoes.push(`compra: ${await aviso(page)}`);
  return true;
}

/** Aceita ofertas que pagam pelo menos o spot e cabem num conjunto. */
async function avaliarOfertas(page: Page, acoes: string[]): Promise<number> {
  await irPara(page, 'Rotas');
  let aceitas = 0;
  const ofertas = page.locator('li.oferta');
  for (let k = (await ofertas.count()) - 1; k >= 0; k--) {
    const o = ofertas.nth(k);
    const preco = (await o.locator('dt:has-text("Preço") + dd').innerText()).split('(spot hoje:');
    const precisa = await o.locator('dt:has-text("Precisa de") + dd').innerText();
    const nome = (await o.getByRole('heading').innerText()).trim();
    const ok = moeda(preco[0]!) >= moeda(preco[1]!) && /~1 conjunto com carreta/.test(precisa);
    await o.getByRole('button', { name: ok ? /^Aceitar/ : /^Recusar/ }).click();
    const semCaminhao = page.getByRole('dialog', { name: 'Aceitar sem caminhão livre?' });
    let aceitou = ok;
    if (ok && (await semCaminhao.count())) {
      // O cauteloso desiste quando o jogo avisa que falta caminhão; o ousado aceita e compra depois
      aceitou = PERFIL === 'ousado';
      await semCaminhao.getByRole('button', { name: aceitou ? 'Aceitar mesmo assim' : 'Cancelar' }).click();
      if (!aceitou) await o.getByRole('button', { name: /^Recusar/ }).click();
    }
    acoes.push(`${aceitou ? 'aceitou' : 'recusou'} contrato: ${nome} (${preco.join(' vs spot ').replace(/\s+/g, ' ')}, ${precisa})`);
    if (aceitou) aceitas++;
  }
  return aceitas;
}

/** Com dois ou mais conjuntos parados, usa o distribuidor em vez de abrir rota a rota. */
async function distribuirOciosos(page: Page, acoes: string[]) {
  await irPara(page, 'Rotas');
  const botao = page.getByRole('button', { name: /^Distribuir os \d+ conjuntos$/ });
  if (!(await botao.count())) return false;
  await botao.click();
  const dlg = page.getByRole('dialog');
  const abrir = dlg.getByRole('button', { name: /^Abrir (a rota|as \d+ rotas)$/ });
  if (await abrir.isDisabled()) {
    await dlg.getByRole('button', { name: 'Cancelar' }).click();
    acoes.push('distribuição recusada pelo jogo');
    return false;
  }
  await abrir.click();
  acoes.push(`distribuiu: ${await aviso(page)}`);
  return true;
}

/** Coloca conjuntos ociosos nas rotas paradas (contratos). */
async function ocuparRotasParadas(page: Page, acoes: string[]) {
  await irPara(page, 'Rotas');
  // A partir de 6 rotas a aba abre na lista compacta: o script joga sempre pelos cartões, como nas etapas anteriores.
  const cartoes = page.getByRole('radio', { name: 'Cartões' });
  if ((await cartoes.count()) && !(await cartoes.isChecked())) await cartoes.check();
  const paradas = page.locator('section.cartao-rota', { hasText: 'Rota parada' });
  for (let k = 0; k < (await paradas.count()); k++) {
    const b = paradas.nth(k).getByRole('button', { name: /^Colocar/ });
    if (await b.count()) {
      await b.click();
      acoes.push(`ocupou rota parada: ${await aviso(page)}`);
    }
  }
}

test(`campanha de 100 semanas pela interface (${SUFIXO})`, async ({ page }) => {
  test.setTimeout(60 * 60_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  mkdirSync(`docs/capturas/${ETAPA}`, { recursive: true });
  await fundarEmpresa(page, CIDADE, 'Transportes Araucária', SEMENTE);
  const diario: Diario[] = [];
  let ultimaCompra = -10;

  for (let s = 0; s < SEMANAS; s++) {
    const acoes: string[] = [];
    let e = await estado(page);
    if (e.encerrada) break;

    const tFase = Date.now();
    if (s > 0) await seguirConsultora(page, s, acoes);
    acoes.push(`t-consultora ${Date.now() - tFase}ms`);
    if (e.ofertas.length) await avaliarOfertas(page, acoes);
    acoes.push(`t-ofertas ${Date.now() - tFase}ms`);

    e = await estado(page);
    const emRota = new Set(e.rotas.flatMap((r: { conjuntos: string[] }) => r.conjuntos));
    const ociosos = e.frota.filter((v: { tipo: string; id: string; acopladoA: string | null }) => v.tipo === 'cavalo' && v.acopladoA && !emRota.has(v.id)).length;
    const paradas = e.rotas.filter((r: { conjuntos: string[] }) => r.conjuntos.length === 0).length;

    // Compra quando sobra caixa além da reserva e a última compra já começou a render
    const cx = await caixa(page);
    if (!e.crise && cx > RESERVA && s - ultimaCompra >= INTERVALO_COMPRA && ociosos === 0) {
      if (await comprarConjunto(page, paradas > 0 ? 'Carreta' : s % 3 === 2 ? 'Bitrem' : 'Carreta', acoes)) ultimaCompra = s;
    }
    if (paradas > 0) await ocuparRotasParadas(page, acoes);
    e = await estado(page);
    const emRota2 = new Set(e.rotas.flatMap((r: { conjuntos: string[] }) => r.conjuntos));
    const parados = e.frota.filter((v: { tipo: string; id: string; acopladoA: string | null }) => v.tipo === 'cavalo' && v.acopladoA && !emRota2.has(v.id)).length;
    if (parados >= 2) {
      if (!(await distribuirOciosos(page, acoes))) await abrirMelhorRota(page, acoes);
    } else if (parados === 1) await abrirMelhorRota(page, acoes);

    // Segunda filial quando a frota passa de 6 conjuntos
    const conj = e.frota.filter((v: { tipo: string; acopladoA: string | null }) => v.tipo === 'cavalo' && v.acopladoA).length;
    if (conj >= 6 * e.filiais.length && (await caixa(page)) > RESERVA + 150_000) {
      await irPara(page, 'Mapa');
      const disponiveis = await page.getByLabel('Cidade', { exact: true }).locator('option').evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value));
      const alvo = ['sao-paulo', 'goiania', 'recife', 'belo-horizonte', 'salvador', 'manaus'].find((c) => disponiveis.includes(c));
      if (alvo) {
        await page.getByLabel('Cidade', { exact: true }).selectOption(alvo);
        await page.getByRole('button', { name: 'Abrir filial' }).click();
        acoes.push(`filial: ${await aviso(page)}`);
      }
    }

    // Fecha a semana
    const data = await page.locator('.topo-status div', { hasText: 'Data' }).locator('dd').innerText();
    const t0 = Date.now();
    await page.getByRole('button', { name: 'Avançar semana' }).click();
    const falenciaTela = page.locator('#t-falencia');
    await expect(page.locator('.topo-status div', { hasText: 'Data' }).locator('dd').filter({ hasNotText: data }).or(falenciaTela)).toBeVisible();
    const msTurno = Date.now() - t0;
    if (await falenciaTela.count()) {
      e = await estado(page);
      diario.push({ semana: e.semana, caixa: Math.round(e.caixa), nivel: e.nivel, conjuntos: 0, rotas: e.rotas.length, filiais: e.filiais.length, motoristas: e.motoristas.length, resultado: 0, aviso: `FALÊNCIA: ${e.encerrada?.motivo}`, msTurno, acoes });
      await semViolacoesAxe(page, 'tela de falência');
      await capturar(page, ETAPA, 'falencia-1440');
      break;
    }
    const txt = await aviso(page);
    e = await estado(page);
    const h = e.historico.at(-1);
    diario.push({
      semana: e.semana,
      caixa: Math.round(e.caixa),
      nivel: e.nivel,
      conjuntos: e.frota.filter((v: { tipo: string; acopladoA: string | null }) => v.tipo === 'cavalo' && v.acopladoA).length,
      rotas: e.rotas.length,
      filiais: e.filiais.length,
      motoristas: e.motoristas.length,
      resultado: Math.round(h ? h.lancamentos.reduce((t: number, l: { resultado: boolean; valor: number }) => t + (l.resultado ? l.valor : 0), 0) : 0),
      aviso: txt,
      msTurno,
      acoes,
      piores: h
        ? Object.entries(
            (h.lancamentos as { categoria: string; valor: number; resultado: boolean }[]).reduce<Record<string, number>>((m, l) => {
              if (l.resultado) m[l.categoria] = (m[l.categoria] ?? 0) + l.valor;
              return m;
            }, {}),
          )
            .sort((a, b) => a[1] - b[1])
            .slice(0, 4)
            .map(([k, v]) => `${k} ${Math.round(v)}`)
            .join(', ')
        : '',
      diagnosticos: await page.locator('.lista-diagnosticos h3, .lista-diagnosticos h4').allInnerTexts().then((t) => t.slice(0, 3).join(' / ')),
    });

    mkdirSync('docs/campanha', { recursive: true });
    writeFileSync(`docs/campanha/diario-${SUFIXO}.json`, JSON.stringify(diario, null, 1));
    if ([1, 25, 50, 75, 100].includes(e.semana)) {
      for (const aba of ['Painel', 'Semana', 'Rotas', 'Finanças', 'Mapa', 'Consultora']) {
        await irPara(page, aba);
        if (e.semana === 50 || e.semana === 100) await semViolacoesAxe(page, `${aba} na semana ${e.semana}`);
        if (e.semana % 50 === 0 || aba === 'Painel') await capturar(page, ETAPA, `s${String(e.semana).padStart(3, '0')}-${aba.toLowerCase().replace('ç', 'c').replace('ã', 'a')}`);
      }
    }
  }
  mkdirSync('docs/campanha', { recursive: true });
  writeFileSync(`docs/campanha/diario-${SUFIXO}.json`, JSON.stringify(diario, null, 1));
  const fim = await estado(page);
  writeFileSync(`docs/campanha/estado-final-${SUFIXO}.json`, JSON.stringify({ semana: fim.semana, caixa: fim.caixa, nivel: fim.nivel, encerrada: fim.encerrada, recuperacao: fim.recuperacao, noticias: fim.noticias.slice(-30) }, null, 1));

  if (fim.encerrada) return;
  // Celular no fim
  await page.setViewportSize({ width: 390, height: 844 });
  for (const aba of ['Painel', 'Rotas', 'Finanças']) {
    await irPara(page, aba);
    await semViolacoesAxe(page, `${aba} no celular, fim da campanha`);
    await capturar(page, ETAPA, `fim-${aba.toLowerCase().replace('ç', 'c').replace('ã', 'a')}-390`);
  }
});
