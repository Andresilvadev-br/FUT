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

# Adendo · Fase 02.1

A base é `3f24fb3`, e a revisão de homologação é `891fc88`. As comparações usam Node 24 e Linux x64. As medidas de relógio e RSS são amostras de todo o processo e sofrem influência de concorrência e decisões do coletor. Os ensaios de partidas, perfis e estresse rodaram no mesmo ambiente com carga variável. O perfil de cinco temporadas foi capturado sob o mesmo conjunto de opções de instrumentação para ambas as revisões. As amostras de CPU por partida e por rodada ajudam a separar trabalho do processo de espera pelo escalonador.

| Medição | Fase 02 | Fase 02.1 |
|---|---:|---:|
| CPU por partida completa, lote de 8.000 | 159,16 ms | 143,93 ms |
| CPU por partida rápida, lote de 92.000 | 21,46 µs | 19,38 µs |
| P95 de relógio por rodada, ensaio sequencial de 5 temporadas | 228 ms | 170 ms |
| RSS, ensaio sequencial de 5 temporadas | 330 MiB | 271 MiB |
| P95 CPU por rodada, amostras de 5 temporadas | 423 ms | 300 ms |
| Posição e função, amostras de CPU | 14,02% | 1,79% |
| Marcação, amostras de CPU | 12,22% | 12,18% |
| Movimento, amostras de CPU | 12,30% | 16,59% |
| GC, amostras de CPU | 4,71% | 4,57% |
| GC, eventos no perfil de cinco temporadas | 695 | 678 |
| GC, pausas acumuladas no perfil | 2166,70 ms | 2291,78 ms |
| Heap após coleta final do perfil | 17,2 MiB | 13,7 MiB |

A contagem do GC usa os eventos Scavenge e Mark-Compact do V8, inclusive no encerramento do perfil. O heap tem amostragem por alocação. RSS inclui memória externa ao heap, binários, áreas reservadas e páginas que o V8 pode manter após a coleta. A queda do heap observado não basta para atribuir toda diferença do RSS à mesma estrutura. A carga variável impede atribuir as pausas acumuladas exclusivamente ao código.

| Carreira | Partidas | Rodadas | P95 por rodada | RSS observado |
|---|---:|---:|---:|---:|
| Fase 02.1, 50 temporadas Brasil e Argentina | 21.176 | 1528 | 511 ms | 351 MiB |
| Fase 02, 3 temporadas com todos os países | 4.718 | 122 | 1174 ms | 350 MiB |
| Fase 02.1, 3 temporadas com todos os países | 4.754 | 118 | 295 ms | 287 MiB |

Na corrida de 50 temporadas, a nova revisão teve 21.176 partidas, 0 W.O. e 400 mudanças de divisão. Os dez países do catálogo somaram 20 ligas e 160 clubes. Em três temporadas, o calendário e tabelas fecharam com 4.754 partidas, 120 mudanças de divisão e 0 W.O.

O ensaio sequencial de cinco temporadas mediu o relógio após os lotes de partidas. O P95 de 170 ms e o RSS de 271 MiB ocorreram no ensaio curto com carga mais baixa. A corrida atual de 50 temporadas foi concorrente aos lotes estatísticos. A referência de 50 temporadas da Fase 01 era 188 ms de P95 e 296 MiB de RSS. Na corrida atual, os valores foram 511 ms e 351 MiB. O benchmark usa dias de rodada diferentes devido à progressão das copas. A verificação de renderização e hardware Windows real continua separada.

Reprodução do perfil e dos cenários

```bash
node --cpu-prof --heap-prof --trace-gc tools/audit-stress.cjs 5
node tools/audit-stress.cjs 5 bra . --cpu
node tools/audit-stress.cjs 3 all
node tools/audit-stress.cjs 50
node tools/calibrate-football.cjs . 8000 92000 8
node tools/audit-equilibrium.cjs . factor 8
node tools/audit-equilibrium.cjs . league 8
```

# Adendo · Fase 02.2

O benchmark de 50 temporadas foi executado em dois processos Node consecutivos, com os ensaios estatísticos, a suíte e os testes de navegador aguardando o término da segunda medição. A carreira usa Brasil e Argentina, a semente `foundation-stress` e os mesmos controles do ensaio da Fase 02.1. O ambiente hospedado controla outros trabalhos da plataforma.

| Medição | Fase 02.1 | Fase 02.2 |
|---|---:|---:|
| Partidas | 21.176 | 21.398 |
| Completas | 1.006 | 1.027 |
| Rápidas | 20.170 | 20.371 |
| W.O. | 0 | 0 |
| Mudanças de divisão | 400 | 400 |
| P50 de relógio por rodada | 121 ms | 123 ms |
| P95 de relógio por rodada | 150 ms | 153 ms |
| P95 de CPU por rodada | 169 ms | 170 ms |
| RSS máximo observado | 333 MiB | 339 MiB |
| Tempo total de carreira | 137.648 ms | 143.220 ms |

Os dez países do catálogo, com 20 ligas e 160 clubes, rodaram juntos por 10 temporadas. A validação fechou 15.768 partidas, 0 W.O. e 400 mudanças de divisão. Nesse ciclo, o P95 foi 863 ms e o RSS chegou a 334 MiB. Esse teste ocorreu em paralelo aos lotes estatísticos.

| CPU unitária no lote amplo | Fase 02.1 | Fase 02.2 |
|---|---:|---:|
| Completo | 135,25 ms | 144,19 ms |
| Rápido | 20,43 µs | 60,75 µs |

O rápido passou a percorrer sequências de progressão por posse. A diferença de CPU unitária mede o custo desse trabalho adicional. O benchmark de carreira reflete também o número de partidas completas, condições de jogo e calendário que cada revisão produziu.

```bash
node tools/audit-stress.cjs 50 bra /caminho/base --cpu
node tools/audit-stress.cjs 50 bra . --cpu
node tools/audit-stress.cjs 10 all . --cpu
node tools/calibrate-football.cjs . 9600 90400 7 20270117
node tools/audit-equilibrium.cjs . focus 7 1 3-4-3,4-3-3,4-2-3-1,posse,pressao,velocidade,posse\ +\ 4-3-3 20270219
```

## Validação do núcleo integrado

O ambiente usou Node 24 em Linux x64. A referência foi `15d09c8` e a revisão foi `e48f28a`. Foram usados o mesmo banco Brasfoot Next 2027.15 e dez treinadores no ensaio mundial. Os testes e os lotes de partidas compartilharam o ambiente e afetam o tempo de parede. As mudanças de acesso e a retirada do bônus do humano alteram os participantes em etapas posteriores da carreira.

| Medição | Referência | Núcleo integrado |
|---|---:|---:|
| Save inicial do universo completo, JSON | 38,957 MiB | 38,966 MiB |
| Primeira temporada mundial, partidas | 24.539 | 24.543 |
| Pico de RSS amostrado na primeira temporada | 1.227 MiB | 1.111 MiB |
| RSS das seis rodadas com profiling | 591 MiB | 582 MiB |
| Heap usado amostrado nas seis rodadas | 370 MiB | 358 MiB |
| Amostras de CPU em `assignMarking`, acumuladas | 2.588 ms | 2.339 ms |
| Tempo de pausa do GC no log, incluindo importação | 1.419 ms | 892 ms |
| Mediana de CPU por partida, microbenchmark com 32 seeds | 145,4 ms | 151,3 ms |

No microbenchmark, foram cinco repetições com a ordem alternada, após aquecimento. Cada repetição teve hash idêntico de resultados para os dois motores completos. A diferença de CPU variou de −13,4 ms a +15,1 ms por jogo entre as repetições. A mediana aumentou nesse recorte. As seis rodadas com profiling tiveram menos amostras de marcação e pausas menores. Com o ambiente compartilhado, os ensaios permitem confirmar a remoção de objetos intermediários e observar a pressão de memória, mas não atribuir uma melhora de latência de carreira a essa mudança.

As duas carreiras internas usaram a semente `foundation-stress` e Brasil e Argentina ativos. A referência completou 21.682 partidas e o núcleo integrado completou 21.524. Ambas tiveram zero W.O. e 400 mudanças de divisão.

| Carreira interna de 50 temporadas | Referência | Núcleo integrado |
|---|---:|---:|
| P95 por rodada, relógio | 229 ms | 329 ms |
| P95 por rodada, CPU | 239 ms | 252 ms |
| Pico de RSS amostrado | 332 MiB | 336 MiB |

A carga concorrente durante a execução do núcleo integrado foi maior. O P95 de CPU e o RSS também aumentaram nesse ensaio. A meta histórica de 188 ms e 296 MiB da Fase 01 ainda exige validação pareada em ambiente isolado.

### Dez temporadas mundiais

No Brasfoot Next 2027.15, 49 países e dez treinadores, o núcleo integrado concluiu 244.673 partidas entre 2026 e 2035. O pico amostrado de RSS chegou a 1.554 MiB na oitava temporada. O P95 de rodada foi 3.680 ms e a duração total foi 915.358 ms. O pico da primeira temporada foi de 1.111 MiB. A Fase 04 registrou 1.481 MiB e P95 de 2.782 ms num ensaio histórico de dez temporadas, em outro commit e sob outra carga. A redução do pico na primeira temporada frente a `15d09c8` não se sustentou como meta de memória ao longo da carreira. Os números não comprovam uma melhora de latência mundial.
