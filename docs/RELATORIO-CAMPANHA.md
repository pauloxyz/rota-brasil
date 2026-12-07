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
