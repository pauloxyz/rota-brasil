# Relatório da campanha de 100 semanas pela interface

Joguei duas campanhas completas pela interface. As duas partem da sede em Curitiba, com a semente 7, numa tela de 1440 px; o fim da campanha também foi conferido em 390 px. Quem joga é o script `e2e-campanha/campanha.spec.ts`, e todas as decisões saem do que a tela mostra: a tabela de previsão das rotas, os cartões de oferta, as recomendações da consultora e o caixa no topo. O save só é lido para escrever o diário (`docs/campanha/diario-*.json`). As capturas estão em `docs/capturas/etapa-11/`.

Para repetir as campanhas:

```
PERFIL=cauteloso npx playwright test -c playwright.campanha.config.ts
PERFIL=ousado    npx playwright test -c playwright.campanha.config.ts
```

| | Cauteloso | Ousado |
|---|---|---|
| Estilo | segue a consultora; aceita contrato que paga pelo menos o spot e cabe em 1 carreta; só compra financiando com mais de R$ 450 mil em caixa | reserva de R$ 60 mil; financia ou arrenda; abre rota pela melhor previsão |
| Fim | **falência na semana 83**, com 1 conjunto | semana 100, **Regional**, 4 conjuntos e 3 veículos sem par |
| Resultado acumulado | −R$ 532 mil | −R$ 305 mil |
| Turno (clique → tela atualizada) | mediana de 35 ms, máximo de 56 ms | mediana de 36 ms, máximo de 58 ms |
| Erros de console / violações do axe | 0 / 0 | 0 / 0 |

Para comparar: o robô sensato chega a Estadual entre as semanas 44 e 176 (`docs/BALANCE.md`). As duas campanhas "humanas" foram muito piores, e o motivo está nas falhas abaixo.

## Pontos fortes

- **Explicação do resultado.** A aba Semana mostra de onde vem cada real: rotas, multas, quebras, pessoal, estrutura, frota e juros. Também mostra o caixa que não entra no resultado (amortização) e o que aconteceu na semana. Nas campanhas, toda semana de prejuízo grande ficou explicada nessa tela: IPVA, assalto, revisão.
- **A previsão de rota é a melhor ferramenta do jogo.** As colunas "agora", "madura" e "se um rival atacar" permitem decidir só pela tela, e o script fez exatamente isso.
- **Os eventos têm consequência visível.** Os ataques de rivais aparecem no cartão da rota, com a queda de volume e preço, e o recuo do rival vira notícia. Chuva, assalto e quebra entram nas notícias e no resumo da semana.
- **Desempenho e estabilidade.** Cem turnos com cerca de 35 ms, nenhum erro de console, axe limpo nas seis abas nas semanas 50 e 100, na falência e no celular.
- **A falência foi justa e avisada.** A faixa "Situação financeira" e a contagem das semanas até a falência apareceram antes.

## Falhas

Estão em ordem de gravidade.

1. **A consultora não vê rotas paradas com contrato.** Na campanha cautelosa, contratos aceitos sem caminhão livre geraram de R$ 3,2 mil a R$ 11 mil por semana de multa por 70 semanas, e a consultora não disse nada. Em `diagnosticarRota`, uma rota sem conjunto retorna `null`. É a causa principal da falência.
2. **Não existe saída de um contrato.** "Fechar rota" fica desativado enquanto há contrato. Se o caminhão não pode ir até a rota, o jogador fica preso à multa até o fim, às vezes por 52 semanas. Falta a opção "rescindir pagando multa".
3. **Não existe compra de conjunto.** O cavalo e o implemento são comprados separadamente. Na campanha ousada, o arrendador aprovou o cavalo e recusou a carreta logo depois. Sobraram 3 cavalos arrendados sem par, pagando parcela, e o Painel continuou dizendo "Nada a corrigir agora": a consultora pula veículos sem par quando eles são arrendados, porque arrendado não se vende. Falta sugerir a devolução e avisar, antes da compra, se o conjunto inteiro cabe no limite.
4. **A consultora recomenda o que não dá para fazer.** "Contratar Fulano" apareceu por semanas seguidas com o caixa insuficiente, e o clique só respondia "Caixa insuficiente para os custos de contratação". A recomendação deveria levar o caixa em conta, ou mostrar o motivo e ficar desativada.
5. **O começo é duro demais para quem joga pela tela.**
   - Um conjunto novo consome cerca de R$ 200 mil de entrada, dois terços do caixa inicial de R$ 300 mil.
   - Na semana 2, nenhuma rota nova dava lucro no cenário "agora" com o conjunto recém-comprado. Ele ficou 7 semanas parado até chegar um contrato.
   - O robô sensato sobrevive porque avalia centenas de rotas por semana. A pessoa não consegue fazer o mesmo.
6. **Custos grandes de uma vez, sem aviso.**
   - IPVA anual: R$ 66 mil numa só semana, com 4 conjuntos.
   - Franquia de assalto de R$ 25 mil.
   - Revisão de R$ 19 mil logo na semana 2, recomendada pela consultora.

   Nenhum desses custos aparece antes em "próximas despesas".
7. **Achar uma boa rota é trabalhoso.** Só se vê a previsão de um par origem–destino por vez, entre 34 cidades e 3 cargas. Sem uma lista "melhores rotas para este conjunto", a pessoa joga no escuro ou testa dezenas de combinações.
8. **Recusas de leasing sem contexto.** Depois da recusa, nada indica quanto de receita falta para liberar o próximo arrendamento.

## Melhorias propostas

Nesta ordem, se você concordar:

1. **Consultora:** diagnosticar rota parada com contrato, com a causa e a ação ("Colocar conjunto" ou "Rescindir contrato"). Diagnosticar veículo arrendado sem par (com a ação "Devolver" e a multa). Não oferecer ação que vai falhar.
2. **Rescisão de contrato:** pagar algumas semanas de multa para sair do contrato, com confirmação.
3. **Comprar conjunto em um passo** na Frota: cavalo + implemento, com uma cotação única e a checagem do caixa e do limite de leasing antes de comprar qualquer peça.
4. **"Melhores rotas para este conjunto"** na aba Rotas: as 5 melhores previsões a partir das filiais, com o botão "Abrir".
5. **Calendário de despesas** em Finanças (IPVA, fim de contratos e de arrendamentos) e um alerta da consultora 4 semanas antes. Opcionalmente, parcelar o IPVA, como nos estados brasileiros.
6. **Começo menos punitivo:**
   - menor entrada mínima no primeiro ano, ou um caixa inicial um pouco maior;
   - ou uma primeira oferta de contrato garantida, perto da sede, para o primeiro caminhão novo.

   Qualquer mudança nesse sentido precisa passar pelo teste de balanceamento.
7. Depois das mudanças, rodar as duas campanhas de novo e comparar com este relatório.

---

# Depois da etapa 12

Rejoguei as duas campanhas com a mesma semente e o mesmo estilo de jogo. O script agora usa os recursos novos como uma pessoa usaria: compra o conjunto completo, abre a rota pela tabela "Melhores rotas novas", deixa a consultora resolver contratos parados e recebe a confirmação ao aceitar contrato sem caminhão livre.

| | Cauteloso antes | Cauteloso agora | Ousado antes | Ousado agora |
|---|---|---|---|---|
| Fim | falência na semana 83 | 100 semanas, Regional | 100 semanas, Regional | 100 semanas, **Estadual (semana 49)** |
| Conjuntos no fim | 0 | 3 | 4 (+3 veículos sem par) | 24, com 5 filiais |
| Resultado acumulado | −R$ 532 mil | −R$ 34 mil | −R$ 305 mil | **+R$ 1,62 milhão** |
| Caixa no fim | falido | R$ 289 mil | R$ 63 mil | R$ 938 mil |
| Turno (mediana / máximo) | 35 / 56 ms | 43 / 79 ms | 36 / 58 ms | 65 / 166 ms |
| Erros de console / axe | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |

## O que foi feito, por falha

1. **Consultora cega a rota parada com contrato** → corrigida. Ela agora alerta "Contrato de X sem caminhão", com a multa semanal e o total até o fim. A ação é colocar um conjunto ocioso ou rescindir.
2. **Sem saída de contrato** → rescisão pagando 6 semanas de multa do volume cheio. Há botão no cartão da rota (com confirmação) e ação na consultora.
3. **Compra em duas etapas** → nova seção "Comprar conjunto completo", tudo ou nada. Caixa e limite do arrendador são checados para o par inteiro. Os robôs usam a mesma compra.
4. **Recomendação que falha** → toda ação da consultora é testada antes de virar botão. Se falharia, o alerta mostra o motivo no lugar do botão. Veículo arrendado sem par ganha a ação "Devolver ao arrendador", e a revisão mostra quanto custa.
5. **Começo duro**:
   - contrato de partida garantido na sede (26 semanas, preço cheio, do tamanho de um caminhão);
   - entrada mínima de 10% no financiamento;
   - tabela "Melhores rotas novas" com as 5 melhores rotas para cada conjunto, inclusive um conjunto hipotético antes de comprar.
6. **Custos grandes sem aviso**:
   - IPVA em 3 parcelas mensais;
   - agenda das próximas 12 semanas em Finanças (IPVA, fim de contratos, de arrendamentos e de carência);
   - aviso da consultora 4 semanas antes do IPVA, urgente se o caixa não cobre.
7. **Extra:**
   - aceitar contrato sem caminhão livre pede confirmação, mostrando a multa semanal;
   - o mapa do Painel passa a mostrar as filiais.

## Balanceamento (robôs), depois das mudanças

Todas as metas continuam batendo (`docs/BALANCE.md`):
- o sensato chega a Nacional na mediana da semana 147, com 87,5% das campanhas chegando lá;
- a margem mediana do sensato é 6,6%;
- o imprudente quebra na mediana da semana 77;
- o passivo estagna.

## O que ainda pode melhorar

- **O ousado agora cresce mais rápido que o robô sensato.** Chegou a Estadual na semana 49; o robô fica entre as semanas 44 e 176. O robô é conservador de propósito. Se o jogo ficar fácil demais para quem joga bem, os candidatos a apertar são:
  - o limite do arrendamento;
  - a meta de Nacional.
- **O cauteloso estagna:** 3 conjuntos e um leve prejuízo em 100 semanas. É o comportamento esperado para quem guarda R$ 250 mil de reserva, mas um alerta da consultora do tipo "caixa parado demais" ajudaria esse jogador.
- **A aba Rotas fica longa com muitas rotas**, com uma previsão completa por cartão. Um modo compacto (tabela) ajudaria a partir de 10 rotas.
- **A abertura de filial pesa no resultado da semana** (cerca de −R$ 130 mil numa semana). Está correto contabilmente, mas assusta no resumo; dá para destacar como investimento.
