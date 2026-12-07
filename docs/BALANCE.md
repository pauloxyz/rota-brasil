# Balanceamento

> Gerado por `src/sim/balanceamento.test.ts` (`npm test`). Não edite à mão: mude os números em `src/sim/balance.ts` e rode os testes.

Três robôs jogam 182 semanas (3,5 anos) a partir de Curitiba, com 8 sementes cada. As campanhas são determinísticas: mesma semente, mesmo resultado. Tempo total: 17,2 s.

## Metas

| Meta | Medido | |
|---|---|:-:|
| Sensato chega a Nacional por volta do ano 3 (mediana entre as semanas 104 e 182) | semana 147 | ✅ |
| Pelo menos 50,0% das campanhas do sensato chegam a Nacional | 87,5% | ✅ |
| Sensato nunca vai à falência | 0 falências | ✅ |
| Margem mediana do sensato entre 5,0% e 8,0% | 6,6% | ✅ |
| Imprudente quebra entre as semanas 65 e 124 (mediana) | semana 77 | ✅ |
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
| 1 | 64 | 144 | — | — | 7,0% | 4,1% · 5,5% · 9,1% | 54 | R$ 6.017.194 |
| 2 | 65 | 121 | — | — | 8,0% | 6,1% · 12,1% · 8,0% | 93 | R$ 10.837.183 |
| 3 | 89 | 148 | — | — | 7,4% | 4,5% · 6,8% · 9,1% | 55 | R$ 5.782.816 |
| 4 | 65 | 146 | — | — | 6,3% | 5,0% · 4,6% · 7,8% | 47 | R$ 5.104.377 |
| 5 | 87 | 174 | — | — | 6,0% | 5,2% · 1,8% · 7,2% | 28 | R$ 3.492.262 |
| 6 | 71 | — | — | — | 3,6% | 4,7% · 2,5% · 6,0% | 21 | R$ 2.307.749 |
| 7 | 47 | 143 | — | — | 5,1% | 6,7% · 3,5% · 7,8% | 37 | R$ 4.058.470 |
| 8 | 99 | 152 | — | — | 7,0% | -4,2% · 6,0% · 10,8% | 47 | R$ 4.713.800 |

## Imprudente

| Semente | Estadual | Nacional | Recuperação | Falência | Margem | Margem por ano | Conjuntos no fim | Patrimônio líquido no fim |
|---:|---:|---:|---:|---:|---:|---|---:|---:|
| 1 | — | — | 43 | 64 | -24,5% | -22,1% | 3 | R$ 257.729 |
| 2 | — | — | 88 | 100 | -30,3% | -18,4% | 2 | R$ 201.212 |
| 3 | — | — | 34 | 58 | -29,1% | -25,8% | 3 | R$ 163.311 |
| 4 | — | — | 71 | 90 | -25,7% | -24,5% | 2 | R$ 101.229 |
| 5 | — | — | 117 | 132 | -20,3% | -14,8% · -11,7% | 2 | R$ 109.855 |
| 6 | — | — | 32 | 43 | -46,2% | — | 2 | R$ 211.317 |
| 7 | — | — | 41 | 55 | -39,3% | -38,0% | 2 | R$ 147.294 |
| 8 | — | — | 109 | 126 | -27,4% | -9,6% · -31,1% | 2 | R$ 81.502 |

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
