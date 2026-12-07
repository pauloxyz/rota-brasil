# Balanceamento

> Gerado por `src/sim/balanceamento.test.ts` (`npm test`). Não edite à mão: mude os números em `src/sim/balance.ts` e rode os testes.

Três robôs jogam 182 semanas (3,5 anos) a partir de Curitiba, com 8 sementes cada. As campanhas são determinísticas: mesma semente, mesmo resultado. Tempo total: 15,9 s.

## Metas

| Meta | Medido | |
|---|---|:-:|
| Sensato chega a Nacional por volta do ano 3 (mediana entre as semanas 104 e 182) | semana 150 | ✅ |
| Pelo menos 50,0% das campanhas do sensato chegam a Nacional | 100,0% | ✅ |
| Sensato nunca vai à falência | 0 falências | ✅ |
| Margem mediana do sensato entre 5,0% e 8,0% | 6,9% | ✅ |
| Imprudente quebra entre as semanas 65 e 124 (mediana) | semana 69 | ✅ |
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
| 1 | 82 | 154 | — | — | 6,9% | 1,9% · 6,7% · 9,9% | 39 | R$ 4.417.006 |
| 2 | 66 | 151 | — | — | 6,8% | 6,1% · 6,3% · 9,9% | 45 | R$ 4.902.409 |
| 3 | 99 | 170 | — | — | 6,2% | 3,2% · 5,5% · 7,0% | 31 | R$ 3.660.134 |
| 4 | 63 | 148 | — | — | 8,2% | 5,4% · 6,3% · 8,4% | 65 | R$ 7.207.546 |
| 5 | 64 | 134 | — | — | 7,1% | 4,9% · 5,7% · 11,5% | 68 | R$ 6.954.135 |
| 6 | 46 | 124 | — | — | 7,2% | 6,5% · 5,7% · 9,2% | 67 | R$ 7.532.312 |
| 7 | 47 | 117 | — | — | 6,8% | 7,4% · 8,5% · 8,2% | 84 | R$ 9.078.648 |
| 8 | 117 | 174 | — | — | 6,2% | -4,2% · 4,1% · 9,7% | 26 | R$ 2.994.110 |

## Imprudente

| Semente | Estadual | Nacional | Recuperação | Falência | Margem | Margem por ano | Conjuntos no fim | Patrimônio líquido no fim |
|---:|---:|---:|---:|---:|---:|---|---:|---:|
| 1 | — | — | 24 | 35 | -48,6% | — | 2 | R$ 263.660 |
| 2 | — | — | 68 | 82 | -33,7% | -24,1% | 2 | R$ 165.364 |
| 3 | — | — | 24 | 36 | -53,7% | — | 2 | R$ 237.273 |
| 4 | — | — | 74 | 86 | -31,5% | -20,0% | 2 | R$ 104.425 |
| 5 | — | — | 119 | 132 | -22,9% | -14,5% · -20,1% | 2 | R$ 36.950 |
| 6 | — | — | 31 | 43 | -52,9% | — | 2 | R$ 265.131 |
| 7 | — | — | 44 | 59 | -37,8% | -35,1% | 2 | R$ 82.081 |
| 8 | — | — | 70 | 79 | -38,1% | -9,1% | 2 | R$ 191.780 |

## Passivo

| Semente | Estadual | Nacional | Recuperação | Falência | Margem | Margem por ano | Conjuntos no fim | Patrimônio líquido no fim |
|---:|---:|---:|---:|---:|---:|---|---:|---:|
| 1 | — | — | — | — | 5,1% | -3,5% · 1,1% · 12,4% | 1 | R$ 906.205 |
| 2 | — | — | — | — | 2,8% | 10,6% · -3,5% · 8,3% | 1 | R$ 849.695 |
| 3 | — | — | — | — | 10,0% | 15,7% · 12,0% · 3,4% | 1 | R$ 1.025.736 |
| 4 | — | — | — | — | 13,3% | 18,4% · 12,2% · 14,7% | 1 | R$ 1.097.658 |
| 5 | — | — | — | — | 7,6% | 6,6% · 3,6% · 11,4% | 1 | R$ 966.235 |
| 6 | — | — | — | — | 14,9% | 12,7% · 20,2% · 12,2% | 1 | R$ 1.137.598 |
| 7 | — | — | — | — | 5,5% | 8,0% · 6,4% · 4,9% | 1 | R$ 914.603 |
| 8 | — | — | — | — | 8,1% | 8,7% · 19,0% · 11,5% | 1 | R$ 971.915 |

## Leitura

- O começo é a parte mais dura: rota nova tem pouca carga até amadurecer, e o primeiro ano do sensato fica perto do zero. Quem compra rápido demais nessa fase entra no cheque especial.
- A dispersão entre sementes é grande de propósito: mercado, quebras, rivais e chuva mudam o ritmo. A meta usa medianas.
- O arrendamento tem limite de crédito (R$ 6.000/semana mais 12,0% da receita média semanal), o que freia o crescimento só com dívida.
