# ROTA BRASIL

Jogo de gestão de transportadora rodoviária de cargas. Você começa com 1 caminhão e um pouco de caixa e cresce até virar uma transportadora nacional.

## Comandos

```bash
npm install
npm run dev        # servidor de desenvolvimento
npm test           # testes da simulação (Vitest)
npm run e2e        # Playwright: fluxo, axe (zero violações) e capturas em docs/capturas
```

No ambiente de nuvem, o Chromium pré-instalado é usado com `PW_CHROMIUM=/opt/pw-browsers/chromium npm run e2e`.

Campanhas de 100 semanas jogadas pela interface (relatório em `docs/RELATORIO-CAMPANHA.md`):

```bash
PERFIL=cauteloso                npx playwright test -c playwright.campanha.config.ts
PERFIL=ousado                   npx playwright test -c playwright.campanha.config.ts
PERFIL=cauteloso CIDADE=Recife  npx playwright test -c playwright.campanha.config.ts
```

`SEMENTE=99` repete a campanha com outra semente (o padrão é 7) e grava os arquivos com o sufixo da
semente, para comparar campanhas entre si.

## Regras de arquitetura (verificadas por teste)

- `src/sim` é a simulação pura: não importa React/Zustand/UI, não usa `Math.random` nem `Date.now`; é determinística pela semente (`Rng` com estado no save).
- Todo número de balanceamento fica em `src/sim/balance.ts`. Fora dele, literais numéricos diferentes de 0, 1 e 2 exigem o comentário `// fixo: motivo`.
- Saves têm envelope versionado (`SAVE_VERSION`) e migrações encadeadas em `src/sim/save.ts`.
- Qualquer erro de console reprova os testes E2E.

## Etapas

1. **Fundação** — projeto, balance.ts, RNG, cidades reais, save versionado, criação da empresa. ✅
2. **Frota** — cavalo mecânico + implementos (carreta, bitrem, rodotrem, baú refrigerado); comprar, financiar, arrendar, vender usado; turno semanal com custos da frota. ✅
3. ✅ Rotas, cargas e turno semanal — fretes entre cidades, sazonalidade, maturidade, contratos e spot; previsão de lucro.
4. **Pessoas** — motoristas, jornada pela lei do descanso (padrão, estendida, dupla, irregular), treinamento, rotatividade, terceirizados, notícias. ✅
5. ✅ Custos e eventos — diesel variável, pneus, seguro, IPVA, multas, filiais; greve, chuva, quebra, assalto, fiscalização.
6. ✅ Finanças — crédito, recuperação judicial, falência, metas por nível.
7. ✅ Concorrentes — rivais atacam rotas, resposta no preço, disputa e renovação de contratos.
8. ✅ Consultora — diagnostica prejuízos, aponta a causa e oferece a ação de maior ganho.
9. ✅ Mapa e resumo da semana — rotas por ganho/perda e volume, explorar cidades; resultado separado por rotas, multas, filiais, estrutura e mais.
10. ✅ Robôs de balanceamento e `docs/BALANCE.md` — sensato, imprudente e passivo jogam campanhas fixas; o teste regenera o relatório e confere as metas. Arrendamento com limite de crédito.
11. ✅ Campanha de 100 semanas pela interface e relatório (`docs/RELATORIO-CAMPANHA.md`).
12. ✅ Correções do relatório — consultora atenta a contrato parado e arrendado sem par, rescisão de contrato, compra de conjunto completo, melhores rotas, agenda de despesas e IPVA parcelado, contrato de partida e entrada de 10%.
13. ✅ Começo personalizado — caixa, número de conjuntos e frota nova ou usada na criação da empresa (save v9).
14. ✅ Repaginada visual — tema "estrada à noite": asfalto azulado, faixa amarela de rodovia, tipografia Barlow (letra de placa de estrada) servida pelo próprio site, mapa iluminado e painel reorganizado.
15. ✅ Planejador de rotas e entrada de mercado — estudo em `docs/ESTUDO-ROTAS.md`: nenhuma rota nova dava lucro na primeira semana em nenhuma cidade; a fatia inicial de mercado subiu de 8% para 14% e a aba Rotas ganhou o planejador, que simula 26 semanas de maturação e ordena pelo resultado acumulado.
16. ✅ Distribuir os conjuntos ociosos — um clique abre a melhor rota livre para cada caminhão parado, com a conta inteira antes de confirmar: quanto as rampas consomem de caixa, o que acumulam em 26 semanas e quanto os mesmos conjuntos custariam parados na garagem no mesmo período.
17. ✅ A consultora olha o caixa — alerta de "caixa parado demais" quando a frota toda roda e o dinheiro dorme na conta, custo semanal da garagem no alerta de conjunto parado, e um alerta só para a frota gasta em vez de um por conjunto.
18. ✅ Trocar de trecho — cada rota aberta se compara com as melhores rotas novas para os mesmos conjuntos: a de hoje entra com a maturidade conquistada, as candidatas pagam a rampa, e a troca leva os conjuntos de uma vez. Rota com contrato fica travada até a rescisão.
19. ✅ Lista compacta de rotas — a partir de 6 rotas a aba abre a carteira inteira numa tabela ordenável (maturidade, receita, lucro e margem da semana, situação), com as somas da carteira no rodapé e o cartão completo de qualquer rota a um clique. A escolha entre cartões e lista fica lembrada no navegador.
