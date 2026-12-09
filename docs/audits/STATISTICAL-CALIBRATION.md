# Calibração estatística

## Amostra simulada

Foram executadas 100.000 partidas por revisão, 2.400 completas e 97.600 rápidas. São 200.000 no total para a comparação, com 300 completas e 12.200 rápidas por cenário em cada revisão. Elencos de 22 jogadores foram recriados deterministicamente com as mesmas entradas, atributos, rodízio de perfis e sementes a partir de `20261208`. Cada cenário alternou 14 confrontos direcionais, com as atribuições de perfil espelhadas. Os motores compartilham sementes no segmento comum de 2.400 jogos. Os dois times de nível equivalente têm elencos sorteados separadamente, portanto seus atributos reais podem diferir. Os dados históricos de campeonato balizam as médias, enquanto os elencos simulados permitem estudar a resposta do motor às condições controladas.

## Referências reais

| Competição | Jogos | Gols/jogo | Casa / empate / fora | Chutes / no alvo | Faltas | Amarelos / vermelhos | Escanteios |
|---|---:|---:|---|---|---:|---|---:|
| Premier League 2023/24 | 380 | 3,28 | 46,1% / 21,6% / 32,4% | 27,58 / 9,87 | 22,09 | 4,17 / 0,15 | 10,84 |
| Bundesliga 2023/24 | 306 | 3,22 | 43,8% / 26,5% / 29,7% | 27,18 / 9,90 | 22,42 | 4,14 / 0,18 | 9,89 |
| Brasileirão Série A 2024 | 380 | 2,45 | 47,4% / 26,6% / 26,1% | — | — | — | — |

- CSVs originais em [Premier League](https://www.football-data.co.uk/mmz4281/2324/E0.csv), [Bundesliga](https://www.football-data.co.uk/mmz4281/2324/D1.csv) e [Brasileirão](https://www.football-data.co.uk/new/BRA.csv). A amostra brasileira foi filtrada por temporada 2024. Nas três, o placar mais frequente foi 1 a 1, com 38, 41 e 51 ocorrências, respectivamente. Os mandantes e visitantes marcaram, em média, 1,80 e 1,48 na Inglaterra, 1,81 e 1,41 na Alemanha, e 1,41 e 1,03 no Brasil.
- A soma do xG por clube da Premier League deu aproximadamente 3,36 xG por partida. Os valores por clube foram publicados com duas casas, e as 380 partidas têm 10.524 finalizações no arquivo. [xGTables, arquivo Understat](https://www.xgtables.io/understat-archive/premier-league/2023-24/)
- A Premier League registrou 107 pênaltis marcados em 380 jogos, ou 0,28 por jogo. [Premier League](https://www.premierleague.com/en/news/4029218)
- Nos CSVs ingleses e alemães, definiu-se zebra como vitória da equipe com oito ou mais pontos de desvantagem no retrospecto das oito partidas anteriores, com oito jogos disponíveis para ambas. A amostra teve 21 em 94 jogos na Inglaterra e 12 em 68 na Alemanha. Essa definição classifica retrospecto e não mede os mesmos grupos de diferença de atributos da simulação.
- A revisão de 44 estudos de López-Valenciano e colegas reporta 36 lesões por mil horas de exposição em jogos e predominância de lesões leves. O jogo registra ocorrências que retiram atletas ou afetam disponibilidade, uma população clínica mais estreita. [BJSM](https://doi.org/10.1136/bjsports-2018-099577)
- As fontes agregadas revisadas não forneceram posse por partida. Os valores de posse simulada são examinados entre motores, e a comparação com referência real fica em aberto.

Identificação SHA-256 dos CSVs utilizados

| Arquivo | SHA-256 |
|---|---|
| E0.csv | `b2e057b0ed959f198b0f63d2391c01239f3608e6de5db68edab3f88e04d07ff3` |
| D1.csv | `1de8bc12a133dbbf71bc6ffda62082642f087f61b1b7c15ae9f2d320876fb07e` |
| BRA.csv | `78594918a4f8baa0746444f3b921fd11d2c42401cb9fb24cae7c3f0b955dd296` |

## Gols por partida antes e depois


| Cenário | Completo antes | Completo depois | Rápido antes | Rápido depois | Diferença absoluta depois |
|---|---:|---:|---:|---:|---:|
| BRA, elencos fracos (divisão inferior) | 2,35 | 2,33 | 2,38 | 2,54 | 0,20 |
| ENG, elencos médios | 2,16 | 2,68 | 2,39 | 3,18 | 0,50 |
| GER, elencos fortes | 2,59 | 2,94 | 2,36 | 3,06 | 0,11 |
| BRA, elencos médios em campo neutro | 2,17 | 2,12 | 2,36 | 2,51 | 0,39 |
| ENG, mandante +8 | 2,77 | 2,95 | 3,12 | 3,42 | 0,47 |
| GER, visitante +8 | 2,73 | 3,36 | 2,86 | 3,46 | 0,10 |
| BRA, mandante +16 | 4,08 | 3,36 | 5,59 | 3,52 | 0,16 |
| ENG, visitante +16 | 3,38 | 4,13 | 3,56 | 3,90 | 0,23 |

## Resultados da Fase 02 por cenário

| Cenário | Completo casa / empate / fora | Rápido casa / empate / fora | Posse da casa completo / rápido |
|---|---|---|---|
| BRA, elencos fracos (divisão inferior) | 49,0% / 28,0% / 23,0% | 41,2% / 26,8% / 32,1% | 51,6% / 50,7% |
| ENG, elencos médios | 57,3% / 22,3% / 20,3% | 55,6% / 21,9% / 22,5% | 50,6% / 51,8% |
| GER, elencos fortes | 43,3% / 23,3% / 33,3% | 46,8% / 24,6% / 28,6% | 51,6% / 51,1% |
| BRA, elencos médios em campo neutro | 29,3% / 32,3% / 38,3% | 32,9% / 27,7% / 39,4% | 49,8% / 49,7% |
| ENG, mandante +8 | 65,0% / 24,3% / 10,7% | 67,1% / 18,1% / 14,8% | 52,0% / 53,4% |
| GER, visitante +8 | 7,0% / 14,0% / 79,0% | 13,0% / 17,1% / 69,9% | 52,3% / 45,9% |
| BRA, mandante +16 | 92,7% / 7,3% / 0,0% | 87,0% / 9,5% / 3,6% | 51,1% / 57,7% |
| ENG, visitante +16 | 4,3% / 9,3% / 86,3% | 6,0% / 11,3% / 82,7% | 51,3% / 44,2% |

## Médias por partida nos oito cenários

| Métrica | Completo antes | Completo depois | Rápido depois |
|---|---:|---:|---:|
| Finalizações | 33,23 | 32,70 | 33,06 |
| No alvo | 11,90 | 11,06 | 11,61 |
| xG | 3,15 | 3,38 | 3,26 |
| Faltas | 21,82 | 23,27 | 22,16 |
| Escanteios | 13,41 | 13,49 | 9,77 |
| Amarelos | 4,41 | 4,32 | 4,15 |
| Vermelhos | 0,35 | 0,17 | 0,19 |
| Pênaltis marcados | 0,53 | 0,22 | 0,18 |
| Lesões registradas | 0,37 | 0,38 | 0,33 |
| Posse da casa (%) | 52,46 | 51,28 | 50,56 |

O rápido da Fase 01, na interface usada por este ensaio, retorna placar. Por isso a comparação dos indicadores por lance tem três colunas.

## Distribuição de gols por partida

| Amostra | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7+ |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Premier League | 2,9% | 11,1% | 21,3% | 21,1% | 21,1% | 13,2% | 6,1% | 3,4% |
| Bundesliga | 4,2% | 10,5% | 22,9% | 21,2% | 19,6% | 10,5% | 7,8% | 3,3% |
| Brasileirão | 6,8% | 20,3% | 25,5% | 27,4% | 12,9% | 4,5% | 1,6% | 1,1% |
| Fase 01 completo | 10,9% | 17,7% | 22,5% | 18,7% | 12,5% | 7,9% | 5,0% | 5,0% |
| Fase 01 rápido | 6,4% | 16,3% | 21,7% | 20,1% | 14,7% | 9,1% | 5,4% | 6,3% |
| Fase 02 completo | 7,0% | 17,5% | 22,2% | 18,8% | 14,0% | 9,8% | 5,0% | 5,6% |
| Fase 02 rápido | 4,8% | 13,6% | 20,6% | 21,2% | 17,1% | 11,3% | 6,2% | 5,1% |

## Estilos e desenhos em campo neutro

| Combinação | Completo antes | Completo depois | Rápido depois |
|---|---:|---:|---:|
| equilibrado · 4-2-3-1 | 12/85 (14,1%) | 15/85 (17,6%) | 1407/3485 (40,4%) |
| ofensivo · 3-4-3 | 36/86 (41,9%) | 44/86 (51,2%) | 1248/3486 (35,8%) |
| posse · 4-3-3 | 52/86 (60,5%) | 49/86 (57,0%) | 1118/3486 (32,1%) |
| pragmatico · 4-4-2 | 17/86 (19,8%) | 23/86 (26,7%) | 1271/3486 (36,5%) |
| pressao · 4-2-3-1 | 32/86 (37,2%) | 19/86 (22,1%) | 1267/3486 (36,3%) |
| reativo · 4-2-3-1 | 23/85 (27,1%) | 27/85 (31,8%) | 1135/3485 (32,6%) |
| retranqueiro · 3-5-2 | 18/86 (20,9%) | 26/86 (30,2%) | 1374/3486 (39,4%) |

A maior diferença entre as médias de gols caiu de 1,51 para 0,50 por partida no recorte. O mandante inferior em oito pontos venceu 7,0% no completo e 13,0% no rápido. O visitante inferior em oito pontos venceu 10,7% e 14,8%, respectivamente. Com diferença de 16 pontos, o visitante mais fraco venceu 0 de 300 no completo e 3,6% no rápido. O mandante mais fraco venceu 4,3% e 6,0%. A frequência histórica acima usa uma definição diferente e deve ser comparada apenas como contexto.

As diferenças de estilo ainda são materialmente relevantes. A coluna do completo tem de 85 a 86 observações por plano, e formação e estilo variam juntos. O completo gera mais escanteios e as diferenças de posse chegam a mais de seis pontos percentuais. A equivalência de campeonatos também ficou em aberto no ensaio separado.

## Liga controlada

Foram ranqueados oito clubes da primeira divisão brasileira do catálogo de testes em oito edições de turno e returno, com 56 jogos por edição e 448 por motor. Mantiveram-se as escalações, atributos e táticas iniciais de cada clube, com a carreira de semente `audit-paridade-liga`. Cada jogo teve a mesma semente para os dois motores, derivada de `20261208` com `audit-liga`, índice da edição e índices do mandante e visitante. As tabelas ordenaram por pontos, saldo e ordem inicial do clube. Esse ensaio isola o modelo de partida, sem evolução de elenco ao longo da liga.

Os motores apontaram o mesmo líder em **1 de 8 edições**. A diferença absoluta média foi de **7,47 pontos por clube** em 14 jogos. A correlação média de posições de Spearman foi **−0,10**. Cada edição é curta e contém oito clubes próximos em nível, o que amplifica a influência do acaso. Os resultados evidenciam diferenças na amostra e ainda não certificam equivalência para ligas completas.

## Efeito isolado do mando

Um ensaio adicional clonou o elenco e o plano do clube `bra-1-1` na carreira com semente `audit-mando`. Os identificadores do segundo time foram remapeados e os lados alternaram entre as partidas. Cada condição usou 360 partidas completas e 10.000 rápidas por revisão com a mesma série de sementes. No rápido antigo, os dois lados receberam nota 68. A coluna registra saldo médio de gols da casa, com as diferenças calculadas antes de arredondar.

| Motor | Fase 01 neutro / mando | Fase 02 neutro / mando | Mudança atribuída ao mando na Fase 02 |
|---|---:|---:|---:|
| Completo | −0,09 / +0,35 | +0,03 / +0,10 | +0,07 gol |
| Rápido | 0,00 / +0,38 | −0,01 / +0,24 | +0,24 gol |

O mando alterou também o empate e a distribuição de vitórias. No completo da Fase 02, o saldo entre vitórias do mandante e do visitante passou de −0,8 para +7,5 pontos percentuais. No rápido, foi de −0,1 para +11,9 pontos percentuais. É uma comparação com um elenco clonado, útil para verificar simetria, e com amplitude limitada para generalizar o efeito de mando por liga.

## Parâmetros do motor

| Contexto | Ritmo | Conversão | Disciplina |
|---|---:|---:|---:|
| Inglaterra | 1,05 | 1,04 | 0,98 |
| Alemanha | 1,04 | 1,03 | 1,00 |
| Brasil | 0,95 | 0,94 | 1,12 |
| Referência neutra | 1,00 | 1,00 | 1,00 |

A partir da segunda divisão, o ritmo de referência tem multiplicador 0,97. A simulação completa contrai em 11% a dispersão de atributos após centralizar os níveis, limita a interação pressão e densidade e multiplica o xG por espaço de finalização. O modelo rápido amostra chutes em blocos de 15 minutos, com base 2,36 por time e por bloco, modulada por contexto, placar, instruções, força relativa e condição. Em ambos, 0,78 é a referência de xG para pênalti. O regulamento controla os tempos extras e o critério da disputa. [IFAB, Lei 10](https://www.theifab.com/laws/latest/determining-the-outcome-of-a-match/) · [UEFA Champions League, art. 21](https://documents.uefa.com/r/Regulations-of-the-UEFA-Champions-League-2026/27/Article-21-Knockout-system-extra-time-and-penalty-shoot-outs-Online)

Os demais países e níveis usam a referência neutra e os multiplicadores documentados. A calibração não cobre plantéis reais de todas as divisões, nem separa o efeito de cada instrução das interações com as demais.

# Adendo · Fase 02.1

A comparação parte de `3f24fb3` e usa o motor de `891fc88`. Foram 100.000 partidas em cada revisão, com 8.000 completas e 92.000 rápidas. Cada um dos oito cenários contém 1.000 completas e 11.500 rápidas. Os elencos, o rodízio de estilos e formações, as sementes e a divisão de cenários são iguais nas duas revisões. As referências do futebol real permanecem registradas acima.

| Cenário | Gols F02 completo / rápido | Gols F02.1 completo / rápido | Diferença de gols F02.1 | Diferença de vitória casa F02.1 e IC 95% | Diferença de vitória fora F02.1 e IC 95% |
|---|---:|---:|---:|---:|---:|
| fracos iguais | 2,38 / 2,54 | 2,23 / 2,30 | 0,07 | 2,6 [-0,6, 5,7] | -5,3 [-8,2, -2,5] |
| médios iguais | 2,62 / 3,18 | 2,39 / 2,52 | 0,12 | 4,9 [1,7, 8,1] | -8,1 [-10,7, -5,5] |
| fortes iguais | 2,83 / 3,06 | 2,43 / 2,48 | 0,04 | -4,9 [-8,0, -1,8] | 2,4 [-0,7, 5,4] |
| médios campo neutro | 2,25 / 2,51 | 2,31 / 2,33 | 0,02 | 0,5 [-2,5, 3,5] | -2,0 [-5,1, 1,1] |
| mandante +8 | 3,02 / 3,42 | 2,74 / 2,88 | 0,14 | -3,6 [-6,7, -0,4] | 0,3 [-2,0, 2,6] |
| visitante +8 | 3,38 / 3,46 | 3,00 / 3,11 | 0,11 | -4,3 [-6,0, -2,5] | 4,7 [1,9, 7,5] |
| mandante +16 | 3,42 / 3,52 | 3,40 / 3,48 | 0,08 | 6,6 [4,8, 8,4] | -2,9 [-3,6, -2,2] |
| visitante +16 | 4,14 / 3,90 | 3,50 / 3,39 | 0,10 | -3,5 [-4,7, -2,3] | 5,2 [2,9, 7,6] |

As diferenças de vitória estão em pontos percentuais e são calculadas como completo menos rápido. Os ICs normais nominais tratam os dois lotes como independentes. O ensaio espelhado utiliza diferenças por bloco de sementes e fornece um teste mais específico por fator.

| Medida por jogo | F02 completo | F02 rápido | F02.1 completo | F02.1 rápido |
|---|---:|---:|---:|---:|
| Finalizações | 32,79 | 33,06 | 26,18 | 27,57 |
| No alvo | 11,05 | 11,61 | 9,69 | 10,40 |
| xG | 3,36 | 3,26 | 2,78 | 2,94 |
| Posse da casa (%) | 51,22 | 50,56 | 51,08 | 50,15 |
| Faltas | 23,30 | 22,16 | 24,99 | 23,54 |
| Escanteios | 13,49 | 9,76 | 9,94 | 12,53 |
| Amarelos | 4,33 | 4,15 | 4,68 | 4,41 |
| Vermelhos | 0,18 | 0,19 | 0,21 | 0,20 |
| Pênaltis | 0,21 | 0,18 | 0,17 | 0,22 |
| Lesões | 0,39 | 0,33 | 0,41 | 0,32 |

| Surpresa por diferença nominal de atributos | F02 completo / rápido | F02.1 completo / rápido |
|---|---:|---:|
| Mandante +8 | 14,5% / 14,7% | 15,7% / 15,4% |
| Visitante +8 | 6,8% / 13,0% | 7,7% / 12,0% |
| Mandante +16 | 0,0% / 3,6% | 1,0% / 3,9% |
| Visitante +16 | 3,3% / 6,0% | 3,4% / 6,9% |

| Gols por partida | F02 completo | F02 rápido | F02.1 completo | F02.1 rápido |
|---|---:|---:|---:|---:|
| 0 | 7,1% | 4,8% | 10,2% | 6,7% |
| 1 | 16,3% | 13,6% | 19,2% | 17,4% |
| 2 | 21,9% | 20,6% | 21,7% | 23,4% |
| 3 | 19,6% | 21,2% | 17,9% | 21,3% |
| 4 | 14,6% | 17,1% | 13,5% | 15,1% |
| 5 | 9,6% | 11,3% | 8,9% | 8,7% |
| 6 | 5,5% | 6,2% | 4,5% | 4,3% |
| 7+ | 5,4% | 5,1% | 4,2% | 3,0% |

## Fatores isolados com mando desligado

Quatro elencos equivalentes, com lados sorteados por espelhamento e o mesmo valor de semente nas duas pernas. A referência é 4-2-3-1 vertical equilibrado. Muda-se apenas o fator indicado. Formação reescala o mesmo elenco. Estilo troca o preset. Instrução usa a última opção exposta pelo motor ou a primeira quando a última coincide com o controle. Atributo acrescenta 18 pontos com teto 99 e preserva a escalação. São estimativas locais a esse adversário e ao nível dos elencos. ICs normais de 95% usam a dupla de partidas como unidade, sem ajuste por comparações múltiplas.

| Fator | Valor | Jogos por motor | Vitória F02 completo / rápido | Vitória F02.1 completo / rápido | Diferença F02.1 e IC 95% (pp) | Gols F02.1 e IC 95% |
|---|---|---:|---:|---:|---:|---:|
| formação | 3-4-3 | 320 | 50,9% / 39,4% | 59,1% / 42,8% | 16,2 [8,9, 23,6] | 0,41 [0,12, 0,69] |
| formação | 3-5-2 | 320 | 41,6% / 47,2% | 40,9% / 37,8% | 3,1 [-4,1, 10,3] | 0,24 [-0,03, 0,51] |
| formação | 4-2-2-2 | 320 | 33,8% / 33,1% | 26,2% / 33,8% | -7,5 [-13,9, -1,1] | 0,20 [-0,08, 0,48] |
| formação | 4-2-3-1 | 320 | 33,4% / 35,0% | 34,1% / 33,4% | 0,6 [-4,5, 5,8] | 0,47 [0,13, 0,81] |
| formação | 4-3-3 | 320 | 46,6% / 42,5% | 49,4% / 35,9% | 13,4 [6,4, 20,5] | 0,46 [0,19, 0,73] |
| formação | 4-4-2 | 320 | 39,4% / 40,6% | 31,6% / 31,6% | 0,0 [-6,2, 6,2] | 0,27 [-0,00, 0,55] |
| formação | 5-3-2 | 320 | 45,0% / 47,2% | 39,4% / 33,1% | 6,2 [-0,8, 13,3] | -0,03 [-0,28, 0,22] |
| estilo | bola-longa | 320 | 30,0% / 36,2% | 34,4% / 33,1% | 1,2 [-4,5, 7,0] | 0,56 [0,26, 0,85] |
| estilo | contra-ataque | 320 | 37,2% / 34,1% | 33,8% / 33,8% | 0,0 [-6,4, 6,4] | 0,49 [0,21, 0,77] |
| estilo | laterais | 320 | 33,1% / 39,7% | 31,9% / 39,7% | -7,8 [-14,5, -1,1] | 0,38 [0,12, 0,65] |
| estilo | posse | 320 | 37,8% / 33,1% | 41,9% / 36,2% | 5,6 [-1,1, 12,4] | 0,10 [-0,17, 0,36] |
| estilo | pressao | 320 | 27,2% / 35,0% | 25,6% / 39,1% | -13,4 [-19,9, -7,0] | 0,74 [0,45, 1,03] |
| estilo | tiki-taka | 320 | 33,1% / 38,4% | 30,3% / 36,9% | -6,6 [-13,1, 0,0] | 0,72 [0,44, 1,01] |
| estilo | vertical | 320 | 33,4% / 35,0% | 34,1% / 33,4% | 0,6 [-4,5, 5,8] | 0,47 [0,13, 0,81] |
| combinação | posse + 4-3-3 | 512 | 52,5% / 34,8% | 59,4% / 43,8% | 15,6 [9,9, 21,3] | 0,29 [0,06, 0,53] |
| ordem | abordagem | 64 | 32,8% / 40,6% | 23,4% / 32,8% | -9,4 [-22,2, 3,4] | 0,72 [-0,05, 1,49] |
| ordem | agressividade | 64 | 35,9% / 32,8% | 34,4% / 35,9% | -1,6 [-12,8, 9,6] | 0,00 [-0,73, 0,73] |
| ordem | amplitude | 64 | 34,4% / 39,1% | 31,2% / 40,6% | -9,4 [-25,5, 6,8] | 0,52 [-0,06, 1,09] |
| ordem | aoRecuperar | 64 | 32,8% / 40,6% | 39,1% / 32,8% | 6,2 [-9,5, 22,0] | 0,44 [-0,41, 1,29] |
| ordem | aposPerder | 64 | 45,3% / 40,6% | 34,4% / 32,8% | 1,6 [-12,7, 15,8] | 0,91 [-0,01, 1,82] |
| ordem | bloco | 64 | 29,7% / 40,6% | 34,4% / 32,8% | 1,6 [-12,0, 15,1] | 0,23 [-0,51, 0,98] |
| ordem | compactacao | 64 | 29,7% / 45,3% | 39,1% / 37,5% | 1,6 [-14,6, 17,7] | 0,28 [-0,37, 0,93] |
| ordem | construcao | 64 | 31,2% / 40,6% | 40,6% / 37,5% | 3,1 [-10,7, 17,0] | 0,44 [-0,18, 1,05] |
| ordem | corredor | 64 | 28,1% / 40,6% | 32,8% / 32,8% | 0,0 [-11,6, 11,6] | 0,44 [-0,26, 1,14] |
| ordem | distancia | 64 | 37,5% / 40,6% | 29,7% / 32,8% | -3,1 [-16,3, 10,0] | 1,05 [0,21, 1,88] |
| ordem | laterais | 64 | 31,2% / 37,5% | 26,6% / 31,2% | -4,7 [-20,2, 10,8] | 0,14 [-0,60, 0,88] |
| ordem | linha | 64 | 43,8% / 39,1% | 40,6% / 26,6% | 14,1 [-2,5, 30,7] | 0,81 [0,21, 1,42] |
| ordem | marcacao | 64 | 40,6% / 40,6% | 42,2% / 32,8% | 9,4 [-4,1, 22,9] | 0,61 [-0,10, 1,32] |
| ordem | passe | 64 | 31,2% / 40,6% | 37,5% / 32,8% | 4,7 [-10,8, 20,2] | 0,44 [-0,35, 1,22] |
| ordem | presencaArea | 64 | 29,7% / 43,8% | 51,6% / 43,8% | 7,8 [-8,7, 24,3] | 0,53 [-0,05, 1,12] |
| ordem | pressao | 64 | 37,5% / 42,2% | 42,2% / 39,1% | 3,1 [-10,7, 17,0] | 0,38 [-0,25, 1,00] |
| ordem | profundidade | 64 | 37,5% / 40,6% | 34,4% / 32,8% | 1,6 [-11,3, 14,4] | 0,73 [0,02, 1,45] |
| ordem | ritmo | 64 | 39,1% / 35,9% | 28,1% / 34,4% | -6,2 [-20,0, 7,5] | 0,14 [-0,57, 0,85] |
| atributo | aceleracao | 64 | 34,4% / 40,6% | 28,1% / 32,8% | -4,7 [-16,6, 7,2] | 0,48 [-0,31, 1,28] |
| atributo | agilidade | 64 | 37,5% / 40,6% | 40,6% / 34,4% | 6,2 [-10,6, 23,1] | 0,28 [-0,45, 1,01] |
| atributo | antecipacao | 64 | 40,6% / 46,9% | 51,6% / 37,5% | 14,1 [-1,9, 30,1] | 0,27 [-0,44, 0,97] |
| atributo | cabeceio | 64 | 40,6% / 35,9% | 46,9% / 32,8% | 14,1 [-1,9, 30,1] | 0,41 [-0,35, 1,16] |
| atributo | compostura | 64 | 42,2% / 42,2% | 43,8% / 45,3% | -1,6 [-16,5, 13,3] | 0,05 [-0,65, 0,74] |
| atributo | concentracao | 64 | 39,1% / 40,6% | 37,5% / 40,6% | -3,1 [-17,7, 11,4] | 0,42 [-0,43, 1,28] |
| atributo | cruzamento | 64 | 32,8% / 40,6% | 29,7% / 32,8% | -3,1 [-17,0, 10,7] | 0,66 [-0,06, 1,37] |
| atributo | decisoes | 64 | 53,1% / 45,3% | 32,8% / 40,6% | -7,8 [-22,5, 6,9] | -0,08 [-0,67, 0,51] |
| atributo | defesa | 64 | 42,2% / 39,1% | 37,5% / 37,5% | 0,0 [-13,2, 13,2] | 0,30 [-0,52, 1,12] |
| atributo | desarme | 64 | 34,4% / 43,8% | 34,4% / 40,6% | -6,2 [-22,0, 9,5] | 0,69 [-0,01, 1,38] |
| atributo | dominio | 64 | 39,1% / 40,6% | 29,7% / 40,6% | -10,9 [-24,7, 2,8] | 0,55 [-0,19, 1,28] |
| atributo | drible | 64 | 32,8% / 40,6% | 35,9% / 32,8% | 3,1 [-12,1, 18,3] | 0,45 [-0,27, 1,17] |
| atributo | finalizacao | 64 | 42,2% / 53,1% | 39,1% / 51,6% | -12,5 [-27,7, 2,7] | 0,08 [-0,68, 0,84] |
| atributo | forca | 64 | 37,5% / 40,6% | 43,8% / 32,8% | 10,9 [-4,1, 26,0] | 0,48 [-0,31, 1,28] |
| atributo | impulsao | 64 | 40,6% / 40,6% | 42,2% / 32,8% | 9,4 [-5,5, 24,3] | 0,25 [-0,52, 1,02] |
| atributo | jogoAereo | 64 | 43,8% / 40,6% | 39,1% / 32,8% | 6,2 [-5,2, 17,7] | 0,66 [-0,17, 1,48] |
| atributo | passe | 64 | 32,8% / 53,1% | 37,5% / 42,2% | -4,7 [-20,8, 11,4] | 0,11 [-0,52, 0,74] |
| atributo | posicionamento | 64 | 35,9% / 45,3% | 28,1% / 40,6% | -12,5 [-23,3, -1,7] | 0,09 [-0,53, 0,72] |
| atributo | posicionamentoGol | 64 | 45,3% / 39,1% | 37,5% / 42,2% | -4,7 [-17,4, 8,0] | 0,47 [-0,34, 1,27] |
| atributo | reflexos | 64 | 45,3% / 40,6% | 39,1% / 48,4% | -9,4 [-24,3, 5,5] | 0,23 [-0,53, 1,00] |
| atributo | reposicao | 64 | 43,8% / 40,6% | 37,5% / 32,8% | 4,7 [-8,0, 17,4] | 0,56 [-0,29, 1,42] |
| atributo | resistencia | 64 | 32,8% / 40,6% | 39,1% / 32,8% | 6,2 [-8,2, 20,7] | 0,56 [-0,30, 1,42] |
| atributo | saidas | 64 | 43,8% / 40,6% | 40,6% / 32,8% | 7,8 [-4,7, 20,3] | 0,64 [-0,19, 1,47] |
| atributo | tecnica | 64 | 34,4% / 43,8% | 35,9% / 45,3% | -9,4 [-23,6, 4,8] | 0,17 [-0,50, 0,84] |
| atributo | trabalhoEquipe | 64 | 39,1% / 40,6% | 37,5% / 32,8% | 4,7 [-6,4, 15,8] | 0,59 [-0,33, 1,52] |
| atributo | velocidade | 64 | 67,2% / 45,3% | 59,4% / 32,8% | 26,6 [10,7, 42,4] | 0,17 [-0,54, 0,88] |
| atributo | visao | 64 | 34,4% / 40,6% | 43,8% / 40,6% | 3,1 [-12,7, 19,0] | 0,03 [-0,80, 0,87] |

## Distribuição de pontos em 200 temporadas controladas

Quatro clubes por edição, níveis 60, 64, 68 e 72, 12 partidas em turno e returno, elencos e táticas fixos dentro da edição. Foram 2.400 partidas por motor e por revisão nesse ensaio separado. As formações, estilos e elencos são rodiziados entre edições com a mesma programação nas duas revisões.

| Nível | Pontos F02 completo / rápido | Pontos F02.1 completo / rápido | Títulos F02.1 completo / rápido |
|---|---:|---:|---:|
| 60 | 2,88 / 4,17 | 3,25 / 4,01 | 1,0% / 1,0% |
| 64 | 6,42 / 6,83 | 6,69 / 6,84 | 6,0% / 5,0% |
| 68 | 10,62 / 9,64 | 9,77 / 9,93 | 18,5% / 28,5% |
| 72 | 13,61 / 12,49 | 13,71 / 12,51 | 74,5% / 65,5% |

| Faixa de pontos na tabela | F02 completo | F02 rápido | F02.1 completo | F02.1 rápido |
|---|---:|---:|---:|---:|
| 0–3 | 19,9% | 15,6% | 19,8% | 14,4% |
| 4–6 | 19,8% | 20,4% | 18,2% | 23,4% |
| 7–9 | 18,1% | 24,2% | 19,0% | 22,0% |
| 10–12 | 17,4% | 19,6% | 19,0% | 19,9% |
| 13–15 | 15,0% | 14,0% | 15,4% | 14,2% |
| 16–18 | 9,9% | 6,1% | 8,6% | 6,1% |

Fase 02 teve coincidência de campeão em 89 de 200 edições. A correlação média de posições foi 0,57. O desvio-padrão de pontos agregado por clube foi 4,98 no completo e 4,34 no rápido.

Fase 02.1 teve coincidência de campeão em 113 de 200 edições. A correlação média de posições foi 0,56. O desvio-padrão de pontos agregado por clube foi 4,85 no completo e 4,36 no rápido.

## Leitura das metas

O maior desvio das médias caiu de 0,57 para 0,14 gol por partida no lote amplo. A maior diferença entre taxas de vitória de um lado passou de 8,7 para 8,1 pontos percentuais. As metas de 0,15 gol e 5 pontos percentuais devem ser avaliadas por cenário e fator, com as limitações de amostra da tabela.
Os oito cenários ficaram dentro de 0,15 gol pela estimativa pontual. Em 4 de oito, a diferença nas vitórias da casa e de fora ficou até 5 pontos percentuais. A combinação posse com 4-3-3 teve 61,2% / 32,0% na base e 66,1% / 46,2% na nova revisão, no recorte neutro do lote amplo. No ensaio isolado por formação, estilo ou combinação, 3-4-3 teve o maior desvio pontual de vitórias, com 16,2 [8,9, 23,6] pontos percentuais.
A agregação de força do rápido perde detalhes da geometria, substituições e coberturas do completo. Os regulamentos afetam o contexto compartilhado, e a segunda simulação ainda tem aproximações próprias para criação de chances, disciplina e tempo de pressão. A coincidência de campeões é descritiva. A distribuição de pontos e os ICs por fator dão evidência adicional para decidir se cabe calibrar a projeção de lances ou a dinâmica posicional.

# Adendo · Fase 02.2

As amostras de homologação foram escolhidas antes da execução. O lote amplo usou a semente-base `20270117` tanto para gerar os elencos quanto para sortear partidas. O anterior usava `20261208`. Foram 9.600 partidas completas e 90.400 rápidas por revisão, 200.000 ao todo. Cada cenário teve 1.200 completas e 11.300 rápidas por revisão. A comparação foi pareada entre revisões por entradas e sementes. Os ICs de vitória no lote amplo são aproximações normais nominais.

| Cenário | Gols F02.1 C / R | Gols F02.2 C / R | Diferença F02.2 de gols | Vitória da casa Δ e IC 95% | Vitória de fora Δ e IC 95% |
|---|---:|---:|---:|---:|---:|
| fracos iguais | 2,21 / 2,40 | 3,19 / 3,50 | 0,31 | 0,7 [-2,3, 3,7] | -3,8 [-6,4, -1,1] |
| médios iguais | 2,44 / 2,52 | 3,17 / 3,35 | 0,18 | -8,4 [-11,1, -5,7] | 4,1 [1,1, 7,0] |
| fortes iguais | 2,94 / 2,53 | 3,14 / 3,15 | 0,00 | -1,4 [-4,4, 1,5] | -2,4 [-5,2, 0,4] |
| médios campo neutro | 2,30 / 2,39 | 2,84 / 3,13 | 0,30 | 5,0 [2,0, 7,9] | -7,5 [-10,3, -4,7] |
| mandante +8 | 3,52 / 3,47 | 3,62 / 3,58 | 0,04 | 10,4 [8,2, 12,7] | -7,4 [-8,7, -6,1] |
| visitante +8 | 3,33 / 2,88 | 3,63 / 3,47 | 0,16 | -4,2 [-6,4, -2,0] | 5,5 [2,6, 8,3] |
| mandante +16 | 4,02 / 3,56 | 3,99 / 3,63 | 0,36 | 13,8 [12,2, 15,4] | -6,8 [-7,5, -6,0] |
| visitante +16 | 3,67 / 3,68 | 3,82 / 3,67 | 0,16 | -5,2 [-6,3, -4,2] | 9,4 [7,5, 11,3] |

C é completo e R é rápido. Vitória Δ corresponde a completo menos rápido, em pontos percentuais.

| Indicador médio por jogo | F02.1 C / R | F02.2 C / R |
|---|---:|---:|
| Finalizações | 28,34 / 27,85 | 28,03 / 24,66 |
| No alvo | 10,53 / 10,56 | 10,79 / 9,98 |
| xG | 3,04 / 3,01 | 3,27 / 3,54 |
| Posse da casa (%) | 51,12 / 50,39 | 50,53 / 50,39 |
| Faltas | 24,88 / 23,52 | 27,50 / 23,55 |
| Escanteios | 10,25 / 12,54 | 12,70 / 12,52 |
| Amarelos | 4,68 / 4,41 | 5,37 / 4,43 |
| Vermelhos | 0,20 / 0,20 | 0,26 / 0,20 |
| Pênaltis | 0,18 / 0,22 | 0,11 / 0,22 |
| Lesões em jogo | 0,41 / 0,33 | 0,45 / 0,32 |

## Tratamentos isolados

O ensaio usa doze elencos equiparados novos, com semente `20270219` e 600 pares espelhados por tratamento. São 1.200 partidas por motor para cada um dos sete tratamentos, contra 64 no ensaio anterior de velocidade e 320 nos casos isolados de formação e estilo. O controle é 4-2-3-1 vertical. Mudanças de formação mantêm o mesmo elenco e otimizam o encaixe dos titulares. O aumento de velocidade preserva a escalação. Os intervalos são estimados por par, com 95% nominais.

| Grupo | Estratégia/atributo | Vitória F02.1 C / R | Vitória F02.2 C / R | Δ vitória F02.1 e IC (pp) | Δ vitória F02.2 e IC (pp) | Δ gols F02.2 e IC |
|---|---|---:|---:|---:|---:|---:|
| atributo | velocidade | 68,8% / 35,8% | 64,8% / 41,1% | 32,9 [29,8, 36,1] | 23,7 [20,0, 27,3] | -0,12 [-0,27, 0,03] |
| combinação | posse + 4-3-3 | 56,2% / 40,5% | 50,0% / 31,7% | 15,7 [11,8, 19,5] | 18,3 [14,6, 22,1] | 0,15 [-0,00, 0,30] |
| estilo | posse | 38,9% / 35,4% | 39,9% / 29,8% | 3,5 [-0,0, 7,0] | 10,2 [6,4, 13,9] | -0,04 [-0,18, 0,10] |
| estilo | pressao | 29,3% / 36,5% | 30,8% / 32,6% | -7,2 [-10,8, -3,5] | -1,8 [-5,5, 1,8] | 0,41 [0,26, 0,55] |
| formação | 3-4-3 | 57,1% / 39,8% | 46,4% / 38,8% | 17,3 [13,6, 21,1] | 7,7 [4,3, 11,1] | -0,49 [-0,65, -0,33] |
| formação | 4-2-3-1 | 34,1% / 35,8% | 36,7% / 38,4% | -1,8 [-4,3, 0,8] | -1,8 [-4,2, 0,7] | -0,27 [-0,47, -0,07] |
| formação | 4-3-3 | 51,9% / 35,2% | 43,6% / 38,2% | 16,8 [13,3, 20,2] | 5,3 [1,6, 9,0] | -0,25 [-0,41, -0,08] |

Os intervalos inteiros ficaram dentro das duas margens em 0 de sete tratamentos. Pontos centrais dentro da margem indicam proximidade na amostra. A equivalência exige também precisão suficiente.

No lote amplo independente, o maior desvio de médias foi 0,46 gol na Fase 02.1 e 0,36 na Fase 02.2. A maior diferença de vitórias foi 8,7 e 13,8 pontos percentuais, respectivamente. Essa comparação reaplica a Fase 02.1 aos novos elencos e sementes. Os resultados não alimentaram a calibragem.

## Verificação pré-lançamento do núcleo integrado

A [validação do núcleo integrado](RELEASE-VALIDATION.md) registra 100.000 simulações com seeds independentes da calibração anterior. O painel amplo contém 83.200 partidas e o ensaio espelhado contém 16.800 partidas. As taxas agregadas de resultados são próximas, mas 3-4-3, 4-3-3 com posse, pressão e velocidade isolada continuam com diferenças relevantes. A tolerância de ±5 pontos percentuais nas vitórias e ±0,15 gol por jogo ainda não foi homologada nos cenários controlados.
