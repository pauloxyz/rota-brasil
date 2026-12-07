# Balanceamento

> Gerado por `src/sim/balanceamento.test.ts` (`npm test`). Não edite à mão: mude os números em `src/sim/balance.ts` e rode os testes.

Três robôs jogam 182 semanas (3,5 anos) a partir de Curitiba, com 8 sementes cada. As campanhas são determinísticas: mesma semente, mesmo resultado. Tempo total: 18,1 s.

## Metas

| Meta | Medido | |
|---|---|:-:|
| Sensato chega a Nacional por volta do ano 3 (mediana entre as semanas 104 e 182) | semana 143 | ✅ |
| Pelo menos 50,0% das campanhas do sensato chegam a Nacional | 87,5% | ✅ |
| Sensato nunca vai à falência | 0 falências | ✅ |
| Margem mediana do sensato entre 5,0% e 8,0% | 6,7% | ✅ |
| Imprudente quebra entre as semanas 65 e 124 (mediana) | semana 99 | ✅ |
| Imprudente quebra em todas as campanhas | 8 de 8 | ✅ |
| Passivo estagna: não quebra, não cresce, fica Regional | estagnado | ✅ |

## Os robôs

- **Sensato** — segue a consultora (sem fechar rota com menos de 20 semanas), aceita contratos que consegue cumprir e que pagam perto do frete spot, ocupa conjuntos ociosos pela previsão da rota madura, compra conjunto quando a previsão passa de R$ 1.500/semana mantendo 6 semanas de custo fixo em caixa (financia com 20,0% de entrada ou arrenda), contrata motoristas próprios e abre filial em região nova a cada 6 conjuntos.
- **Imprudente** — cresce sem olhar margem: compra um conjunto de implemento aleatório sempre que sobra R$ 140.000 além da entrada (prazo curto), aceita contratos a qualquer preço até 1 por conjunto, escolhe rotas pela receita, contrata o motorista mais barato, roda tudo com jornada irregular e excesso de peso, toma capital de giro sempre que o caixa aperta e abre filiais ao acaso.
- **Passivo** — coloca o conjunto inicial na melhor rota e não faz mais nada.

## Níveis

| Nível | Conjuntos | Receita em 12 semanas | Patrimônio líquido | Regiões | Margem mínima |
|---|---:|---:|---:|---:|---:|
| Estadual | 6 | R$ 1.100.000 | R$ 1.000.000 | 1 | 3,0% |
| Nacional | 25 | R$ 6.000.000 | R$ 2.500.000 | 3 | 4,0% |

## Sensato

| Semente | Estadual | Nacional | Recuperação | Falência | Margem | Margem por ano | Conjuntos no fim | Patrimônio líquido no fim |
|---:|---:|---:|---:|---:|---:|---|---:|---:|
| 1 | 48 | 122 | — | — | 6,7% | 10,4% · 3,5% · 9,8% | 80 | R$ 8.700.516 |
| 2 | 65 | 145 | — | — | 7,7% | 5,1% · 7,3% · 7,6% | 64 | R$ 7.044.444 |
| 3 | 50 | 119 | — | — | 7,3% | 8,4% · 8,5% · 9,9% | 97 | R$ 10.321.617 |
| 4 | 99 | 178 | — | — | 4,7% | -2,6% · 5,9% · 7,9% | 25 | R$ 2.570.243 |
| 5 | 116 | — | — | — | 5,7% | -2,8% · 3,6% · 4,5% | 18 | R$ 2.352.424 |
| 6 | 32 | 101 | — | — | 6,6% | 6,1% · 6,8% · 6,4% | 72 | R$ 8.756.542 |
| 7 | 69 | 141 | — | — | 6,3% | 3,1% · 6,7% · 7,4% | 59 | R$ 5.808.883 |
| 8 | 96 | 149 | — | — | 8,0% | 0,3% · 6,7% · 10,0% | 53 | R$ 6.015.534 |

## Imprudente

| Semente | Estadual | Nacional | Recuperação | Falência | Margem | Margem por ano | Conjuntos no fim | Patrimônio líquido no fim |
|---:|---:|---:|---:|---:|---:|---|---:|---:|
| 1 | — | — | 105 | 121 | -24,2% | -15,0% · -26,7% | 2 | R$ 42.286 |
| 2 | — | — | 81 | 91 | -29,9% | -18,4% | 2 | R$ 120.983 |
| 3 | — | — | 32 | 43 | -53,4% | — | 2 | R$ 254.718 |
| 4 | — | — | 160 | 170 | -21,4% | -12,7% · -7,8% · -38,1% | 1 | R$ -64.208 |
| 5 | — | — | 60 | 78 | -27,5% | -26,1% | 2 | R$ 71.719 |
| 6 | — | — | 89 | 106 | -25,5% | -18,2% · -27,2% | 2 | R$ 98.915 |
| 7 | — | — | 31 | 39 | -66,0% | — | 2 | R$ 240.841 |
| 8 | — | — | 149 | 180 | -16,5% | -11,8% · -16,5% · -15,6% | 2 | R$ 19.387 |

## Passivo

| Semente | Estadual | Nacional | Recuperação | Falência | Margem | Margem por ano | Conjuntos no fim | Patrimônio líquido no fim |
|---:|---:|---:|---:|---:|---:|---|---:|---:|
| 1 | — | — | — | — | 5,1% | -3,5% · 1,1% · 12,4% | 1 | R$ 906.205 |
| 2 | — | — | — | — | 2,7% | 10,5% · -3,5% · 8,3% | 1 | R$ 848.956 |
| 3 | — | — | — | — | 9,9% | 15,5% · 12,0% · 3,4% | 1 | R$ 1.023.970 |
| 4 | — | — | — | — | 13,3% | 18,3% · 12,2% · 14,7% | 1 | R$ 1.096.976 |
| 5 | — | — | — | — | 7,5% | 6,3% · 3,6% · 11,4% | 1 | R$ 964.171 |
| 6 | — | — | — | — | 14,9% | 12,7% · 20,2% · 12,2% | 1 | R$ 1.137.598 |
| 7 | — | — | — | — | 5,4% | 7,7% · 6,4% · 4,9% | 1 | R$ 912.380 |
| 8 | — | — | — | — | 8,0% | 8,5% · 19,0% · 11,5% | 1 | R$ 970.713 |

## Leitura

- O começo é a parte mais dura: rota nova tem pouca carga até amadurecer, e o primeiro ano do sensato fica perto do zero. Quem compra rápido demais nessa fase entra no cheque especial.
- A dispersão entre sementes é grande de propósito: mercado, quebras, rivais e chuva mudam o ritmo. A meta usa medianas.
- O arrendamento tem limite de crédito (R$ 6.000/semana mais 12,0% da receita média semanal), o que freia o crescimento só com dívida.
