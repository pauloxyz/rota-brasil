# Balanceamento

> Gerado por `src/sim/balanceamento.test.ts` (`npm test`). Não edite à mão: mude os números em `src/sim/balance.ts` e rode os testes.

Três robôs jogam 182 semanas (3,5 anos) a partir de Curitiba, com 8 sementes cada. As campanhas são determinísticas: mesma semente, mesmo resultado. Tempo total: 12,8 s.

## Metas

| Meta | Medido | |
|---|---|:-:|
| Sensato chega a Nacional por volta do ano 3 (mediana entre as semanas 104 e 182) | semana 154 | ✅ |
| Pelo menos 50,0% das campanhas do sensato chegam a Nacional | 62,5% | ✅ |
| Sensato nunca vai à falência | 0 falências | ✅ |
| Margem mediana do sensato entre 5,0% e 8,0% | 5,9% | ✅ |
| Imprudente quebra entre as semanas 65 e 124 (mediana) | semana 113 | ✅ |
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
| 1 | 70 | 151 | — | — | 5,2% | 0,5% · 7,6% · 4,3% | 44 | R$ 4.516.166 |
| 2 | 104 | 156 | — | — | 6,5% | -1,9% · 3,9% · 10,2% | 38 | R$ 3.995.644 |
| 3 | 51 | 144 | — | — | 7,2% | 6,9% · 2,7% · 10,7% | 60 | R$ 6.438.674 |
| 4 | 93 | 146 | — | — | 7,6% | -1,4% · 9,3% · 9,8% | 60 | R$ 6.462.367 |
| 5 | 153 | — | — | — | 2,7% | -7,5% · 4,6% · 8,6% | 7 | R$ 1.106.648 |
| 6 | 44 | 100 | — | — | 6,6% | 5,1% · 8,2% · 7,1% | 83 | R$ 9.423.084 |
| 7 | 155 | — | — | — | 5,4% | -6,8% · 2,9% · 4,2% | 18 | R$ 2.173.243 |
| 8 | 176 | — | — | — | 2,4% | -11,5% · 5,4% · -0,2% | 10 | R$ 1.197.857 |

## Imprudente

| Semente | Estadual | Nacional | Recuperação | Falência | Margem | Margem por ano | Conjuntos no fim | Patrimônio líquido no fim |
|---:|---:|---:|---:|---:|---:|---|---:|---:|
| 1 | — | — | 105 | 120 | -24,3% | -15,0% · -26,7% | 2 | R$ 53.791 |
| 2 | — | — | 107 | 128 | -19,9% | -18,4% · -17,6% | 2 | R$ 14.994 |
| 3 | — | — | 40 | 50 | -42,4% | — | 2 | R$ 154.495 |
| 4 | — | — | 160 | 170 | -21,4% | -12,7% · -7,8% · -38,1% | 1 | R$ -64.718 |
| 5 | — | — | 60 | 78 | -27,5% | -26,2% | 2 | R$ 76.670 |
| 6 | — | — | 89 | 105 | -24,5% | -18,2% · -26,8% | 2 | R$ 145.019 |
| 7 | — | — | 31 | 39 | -66,0% | — | 2 | R$ 240.729 |
| 8 | — | — | 149 | 180 | -16,5% | -11,8% · -16,5% · -15,6% | 2 | R$ 17.674 |

## Passivo

| Semente | Estadual | Nacional | Recuperação | Falência | Margem | Margem por ano | Conjuntos no fim | Patrimônio líquido no fim |
|---:|---:|---:|---:|---:|---:|---|---:|---:|
| 1 | — | — | — | — | 5,1% | -3,5% · 1,1% · 12,4% | 1 | R$ 905.936 |
| 2 | — | — | — | — | 2,7% | 10,5% · -3,5% · 8,3% | 1 | R$ 848.684 |
| 3 | — | — | — | — | 9,9% | 15,5% · 12,0% · 3,4% | 1 | R$ 1.023.695 |
| 4 | — | — | — | — | 13,3% | 18,3% · 12,2% · 14,7% | 1 | R$ 1.096.705 |
| 5 | — | — | — | — | 7,5% | 6,3% · 3,6% · 11,4% | 1 | R$ 963.898 |
| 6 | — | — | — | — | 14,9% | 12,7% · 20,2% · 12,2% | 1 | R$ 1.137.325 |
| 7 | — | — | — | — | 5,4% | 7,7% · 6,4% · 4,9% | 1 | R$ 912.109 |
| 8 | — | — | — | — | 8,0% | 8,5% · 19,0% · 11,5% | 1 | R$ 970.446 |

## Leitura

- O começo é a parte mais dura: rota nova tem pouca carga até amadurecer, e o primeiro ano do sensato fica perto do zero. Quem compra rápido demais nessa fase entra no cheque especial.
- A dispersão entre sementes é grande de propósito: mercado, quebras, rivais e chuva mudam o ritmo. A meta usa medianas.
- O arrendamento tem limite de crédito (R$ 6.000/semana mais 12,0% da receita média semanal), o que freia o crescimento só com dívida.
