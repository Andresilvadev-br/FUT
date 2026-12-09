# Benchmark do motor

## Condições

Node 24, Linux x64, sete workers para a amostra de partidas e um processo para a carreira. Use os comandos de [reprodução](PHASE-02-TESTS.md). A referência é `830b04c` e o motor de homologação é `1f0022fc`. A amostra desconsidera a construção das equipes no tempo de CPU de cada motor. RSS é a maior amostra observada, considerando todo o processo. O relógio de parede inclui inicialização e concorrência. Os lotes foram executados junto de outras verificações, com carga de fundo variável.

## Comparação pareada

| Métrica | Fase 01 | Fase 02 |
|---|---:|---:|
| Partidas completas | 2400 | 2400 |
| Partidas rápidas | 97600 | 97600 |
| CPU por partida completa, média | 161,26 ms | 134,57 ms |
| CPU por partida rápida, média | 1,19 µs | 15,53 µs |
| Relógio total | 59,55 s | 73,32 s |
| RSS do processo | 1830 MiB | 1679 MiB |

## Carreira por 50 temporadas

Uma carreira, Brasil e Argentina, mesma semente `foundation-stress`. Cada revisão roda suas próprias ligas, copas, acesso e rebaixamento. Os placares alteram quem avança e a duração da carreira. Os números abaixo são carga observada de carreira, sem pareamento partida a partida.

| Métrica | Fase 01 | Fase 02 |
|---|---:|---:|
| Temporadas | 50 | 50 |
| Total de partidas | 21430 | 21334 |
| Completas | 962 | 983 |
| Rápidas | 20468 | 20351 |
| W.O. | 0 | 0 |
| Mudanças de divisão | 400 | 400 |
| Semanas | 1564 | 1540 |
| Tempo de rodada P50 | 145 ms | 163 ms |
| Tempo de rodada P95 | 188 ms | 296 ms |
| RSS do processo | 296 MiB | 405 MiB |
| Duração da carreira | 162364 ms | 223073 ms |

Dos 41685 registros de tática por lado controlado pela CPU, as frequências foram 4-3-3 39,0%, 4-4-2 21,6%, 3-4-3 13,4%, 4-2-3-1 11,3%, 3-5-2 7,2%, 5-3-2 6,4%, 4-2-2-2 1,1%. A contagem reflete o catálogo e o conjunto de partidas jogadas nesse ensaio.

O custo de CPU por jogo completo caiu 16,5%. O rápido passou a modelar finalizações, disciplina, condição e ocorrências. O tempo P95 da rodada e o RSS aumentaram no ensaio de carreira, que também inclui preparar táticas, calendários e aplicar efeitos persistentes. Essa regressão de custo de carreira ainda exige avaliação nas máquinas de homologação.
