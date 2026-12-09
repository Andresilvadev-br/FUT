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
