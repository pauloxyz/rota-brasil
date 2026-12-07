# Estudo: por que "nenhuma carga dá lucro" e o que mudou

Dezembro de 2026. O estudo partiu de duas queixas: **começar numa cidade difícil não dá lucro em
nenhuma carga** e **não dá para ver qual é a rota mais lucrativa**. As medições estão abaixo; foram
feitas com a simulação direto, sem interface, com a semente 7 e o conjunto inicial (cavalo + carreta).

## O que foi medido

Para cada cidade inicial, todas as rotas que o primeiro conjunto poderia abrir a partir da sede. A
"melhor rota" de cada cidade é a de maior resultado acumulado em 26 semanas, e a curva de cada uma
foi simulada semana a semana, com a maturidade subindo e a sazonalidade do calendário correndo junto.

| Cidade (dificuldade) | Rotas possíveis | Com lucro **na 1ª semana** | Com lucro **com a rota madura** | Melhor rota madura |
|---|---:|---:|---:|---:|
| São Paulo (fácil) | 257 | **2** | 132 | R$ 2.680/sem |
| Curitiba (normal) | 256 | **1** | 123 | R$ 2.970/sem |
| Rio Verde (difícil) | 132 | **0** | 39 | R$ 2.537/sem |
| Recife (muito difícil) | 66 | **0** | 23 | R$ 2.906/sem |

A primeira conclusão contraria a queixa, e é pior do que ela: **o problema não era a cidade difícil**.
Em nenhuma cidade havia rota nova que desse lucro na primeira semana — em São Paulo, a mais fácil,
eram 2 rotas em 257.

A causa é a maturação. Uma rota nova entregava só 8% do mercado daquele trecho
(`MERCADO.fatiaInicial`) e sobe até 32% ao longo de meses; o frete de retorno também começa pela
metade. O caminhão, porém, tem a capacidade inteira desde o primeiro dia, e os custos fixos —
motorista, estrutura, seguro, depreciação: R$ 4.404 por semana — não esperam a rota amadurecer.

A rampa, na melhor rota de cada cidade:

| Cidade | Lucro na 1ª semana | Vira positiva na | Caixa que consome | Acumulado em 26 semanas |
|---|---:|---:|---:|---:|
| São Paulo | +R$ 119 | 1ª semana | R$ 0 | +R$ 73.398 |
| Curitiba | −R$ 541 | 2ª semana | −R$ 541 | +R$ 72.501 |
| Rio Verde | −R$ 2.385 | 5ª semana | −R$ 5.333 | +R$ 62.891 |
| Recife | −R$ 2.690 | 6ª semana | −R$ 7.441 | +R$ 67.592 |

Ou seja: as rotas **eram** lucrativas, e muito — R$ 63 mil a R$ 73 mil em meio ano, até na cidade
mais difícil. O jogo só nunca contou isso. A tela mostrava o lucro de uma semana isolada — quase
sempre vermelho — e a coluna "rota madura", que ninguém sabia como alcançar nem em quanto tempo. Quem
jogava via o vermelho e concluía, com razão, que nada dava lucro.

## O que mudou

### 1. A entrada no mercado ficou menos lenta

`MERCADO.fatiaInicial` passou de 8% para 14%. A fatia máxima (32%) e a constante de maturação
(12 semanas) não mudaram: a rota madura rende o mesmo de antes, só o começo deixou de ser um poço.

| Cidade | Lucro na 1ª semana | Vira positiva na | Caixa que consome | Acumulado em 26 semanas |
|---|---|---|---|---|
| São Paulo | +R$ 119 → **+R$ 744** | 1ª → 1ª | R$ 0 → R$ 0 | 73.398 → **74.023** |
| Curitiba | −R$ 541 → **−R$ 102** | 2ª → 2ª | −R$ 541 → **−R$ 102** | 72.501 → **78.904** |
| Rio Verde | −R$ 2.385 → **−R$ 495** | 5ª → **2ª** | −R$ 5.333 → **−R$ 495** | 62.891 → **70.073** |
| Recife | −R$ 2.690 → **−R$ 1.027** | 6ª → **3ª** | −R$ 7.441 → **−R$ 1.517** | 67.592 → **75.469** |

Quem mais ganhou foram as cidades difíceis, que é onde doía: em Recife o buraco de entrada caiu de
R$ 7.441 para R$ 1.517 e a rota passa a se pagar na terceira semana em vez da sexta. E o número de
rotas que já nascem no azul subiu de 2 para 9 em São Paulo e de 1 para 6 em Curitiba; em Rio Verde e
Recife continua zero — a diferença entre as cidades continua de pé, e é isso que a dificuldade
deveria significar.

O número foi escolhido rodando o teste de balanceamento com vários valores. É o maior que mantém
todas as metas dos robôs:

| fatia inicial | Sensato chega a Nacional | Imprudente quebra | Metas |
|---|---|---|---|
| 0,08 (antes) | semana 147 | semana 77 | todas ✅ |
| **0,14 (agora)** | **semana 150, 100% das campanhas** | **semana 69** | **todas ✅** |
| 0,16 | semana 161 | semana 49 | ❌ (imprudente sobrevive pouco demais) |
| 0,18 | semana 168 | semana 57 | ❌ |

Acima de 0,14 o robô imprudente quebra **antes**, não depois: com rota nova rendendo mais, ele compra
mais caminhão, mais cedo, e afunda mais rápido. O limite não é de generosidade, é de consistência.

Esse limite tem um segundo lado, medido com os mesmos robôs. Rodando as oito campanhas do sensato
com as duas fatias, o patrimônio líquido somado vai de R$ 42,3 milhões para R$ 46,7 milhões (+10%) e
o sensato passa a chegar a Nacional em 8 de 8 campanhas em vez de 7 de 8 — mas semente a semente a
variação vai de −55% a +226%. O jogo é caótico em relação às decisões: mudar um número de entrada
reembaralha a campanha inteira. A conclusão sincera é que **o efeito no jogo longo não é mensurável
com essas amostras**; o que é mensurável é que o começo deixou de ser um poço. A investigação está em
`docs/RELATORIO-CAMPANHA.md`, na seção da etapa 15.

### 2. O planejador de rotas

A aba Rotas agora traz o **Planejador de rotas**, no lugar da antiga lista de melhores rotas. Para
cada rota candidata ele simula semana a semana as 26 semanas seguintes — com a maturidade subindo e a
sazonalidade do calendário correndo junto — e mostra:

- **Lucro na 1ª semana** — o que a tela mostrava antes, agora como um detalhe, não como veredito;
- **Fica positiva em** — a primeira semana de operação em que a rota dá lucro;
- **Caixa que consome** — o pior ponto da curva acumulada: quanto a rota pede emprestado do caixa
  antes de se pagar;
- **Lucro com a rota madura**;
- **Acumulado em 26 semanas** — a coluna que ordena a tabela e decide a escolha, já descontado o
  prejuízo do começo.

Também mostra quantas rotas existem a partir das suas filiais e quantas dão lucro quando maduras
("66 rotas possíveis a partir das suas filiais; 23 dão lucro com a rota madura"), tem filtro por
carga, funciona para um conjunto que você ainda não comprou, e não repete ida e volta da mesma dupla
de cidades quando as duas rendem igual.

Mostra também o custo do caminhão parado — R$ 4.404 por semana de salário, estrutura, seguro e
depreciação —, porque a comparação certa não é a rota contra zero, é a rota contra o caminhão na
garagem: rota que perde menos que isso ainda é melhor do que não rodar.

A previsão de "Abrir nova rota" ganhou a mesma leitura em uma linha: *"Rodando sempre, esta rota fica
positiva na 2ª semana de operação, consome até R$ 102 de caixa no caminho e acumula R$ 78.904 em 26
semanas."*

## O que ainda não foi feito

- **Cidade difícil continua estagnando quem é conservador.** Uma campanha de 100 semanas a partir de
  Recife, jogada pela interface com perfil cauteloso, termina viva (R$ 272 mil em caixa, 3 conjuntos)
  mas ainda Regional. O caminho para crescer no Nordeste existe — a melhor rota rende R$ 2.906/semana
  madura —, só exige aceitar contratos longos e comprar mais cedo.
- ~~**Otimizar a frota inteira de uma vez.**~~ Feito na etapa 16: o botão "Distribuir os N
  conjuntos" abre a melhor rota livre para cada caminhão parado de uma vez. A regra de corte é a
  mesma régua do planejador: entra a rota que rende mais do que a garagem, e o diálogo mostra os dois
  números lado a lado (em Recife, com seis conjuntos: R$ 16.672 de rampa contra R$ 687.030 parados).
- ~~**Rotas já abertas não entram no planejador.**~~ Feito na etapa 18: cada rota aberta tem
  "Comparar com outros trechos", que põe a rota de hoje — com a maturidade que ela já conquistou —
  ao lado das melhores rotas novas para os mesmos conjuntos, no mesmo horizonte de 26 semanas, e
  troca com um clique quando a diferença é positiva.
