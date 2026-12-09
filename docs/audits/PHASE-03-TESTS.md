# Testes e desempenho da Fase 03

## Regressão, saves e offline

A revisão integrada `0295fe61` passou os 73 testes de `BRASFC_ORIGINAL=../BRASFC-original npm test`. A suíte abrange eventos do motor original, retomada de rodadas em revisões anteriores, determinismo, acesso e repescagem, seis classificados na Championship, transações e cópias de segurança de saves, limite de treinadores e importação de ZIP.

No navegador Chromium fora de rede, a mesma revisão concluiu o turno inicial, retomou uma rodada com três decisões gravadas, computou os 11 resultados da rodada e avançou para a liga. Foram verificadas as resoluções 1024×600, 1280×720 e 1920×1080. O teste com dez treinadores abriu dez painéis simultâneos e dez entradas sequenciais. O ensaio de armazenamento rejeitou exclusão obsoleta e duas escritas inseguras, preservando somente uma escrita concorrente. Os testes E2E tiveram zero requisições externas e zero exceções. O mesmo teste com os ZIPs reais importou 49 países e 75 divisões no navegador offline, salvou GER/3, ARG/2, BRA/3, CHI/2, KOR/2, SCO/2, ESP/3, FRA/3, ENG/4 e ITA/2, confirmou os dez turnos e abriu dez painéis nos dois modos.

## Ensaio de temporadas

| Cenário | Temporadas | Partidas | W.O. | Acessos e rebaixamentos | P95 da rodada | Pico RSS |
|---|---:|---:|---:|---:|---:|---:|
| Banco interno, Brasil e Argentina | 50 | 21.530 | 0 | 400 | 206 ms | 299 MiB |
| Banco interno, dez países simultâneos | 10 | 15.688 | 0 | 400 | 263 ms | 377 MiB |
| Brasfoot Next, estresse prolongado, 49 países | 10 | 244.667 | 0 | — | 2.510 ms | 1.516 MiB |
| Brasfoot Next, revisão da build, 49 países | 1 | 24.539 | 0 | — | 3.081 ms | 1.414 MiB |

Os ensaios do banco interno usaram a mesma seed do protocolo anterior `foundation-stress`, rodaram durante o desenvolvimento e sobrepuseram outros testes. Os totais se referem à revisão de simulação da Fase 03 e não medem aceleração isolada em relação à Fase 02.2. O relatório anterior serve como referência histórica. [Benchmark anterior](ENGINE-BENCHMARK.md)

A simulação mundial usa o Brasfoot Next 2027.15 e a seed `world-football-03`, 49 países, 75 divisões, 1.315 clubes, dez treinadores e 37.318 atletas no início, incluindo reservas gerados para cobrir posições com lacunas no banco. O importador abriu o pacote real em 3,8 segundos pelo caminho local de ZIP e o primeiro estado serializado ocupou 38,9 MiB. A medição inclui a criação das ligas, elencos, seleções e agenda. O primeiro ensaio encontrou uma exceção quando um clube importado com mais de 35 atletas precisava promover um goleiro na virada. O caso foi reproduzido, corrigido e incluído nos testes.

O teste da revisão da build executou a primeira temporada integral e gravou a virada. O estresse de dez temporadas com os ZIPs reais rodou na revisão de motor imediatamente anterior à inclusão da nova chave da Championship. Executou 2026 a 2035, com 244.667 partidas em 13 min 18 s. A revisão da build repete integralmente a primeira temporada com duas partidas adicionais por causa da eliminatória inglesa, além do teste específico dos sete jogos de acesso.

As verificações por temporada passaram sem clube agendado duas vezes na mesma semana, com todas as copas concluídas, saves válidos e quantidade estável de clubes por divisão. Tempo e RSS de um universo grande incluem importação, imagens e preparação de partidas. Um save completo com 49 países utiliza mais armazenamento que o banco interno e exige IndexedDB com espaço disponível.

Em um microbenchmark do calendário com os mesmos 21.732 jogos, `humanPlays` consultou 12.672 semanas por amostra. Cinco repetições alternadas deram mediana de 952 ms na base `d1393fc` e 319 ms na revisão da Fase 03. Ambas reconheceram 2.944 consultas com compromissos do treinador por amostra. A segunda coleta, já pelo comando reproduzível abaixo, mediu 912 ms e 327 ms, com as mesmas 2.944 respostas positivas. A redução de 64% a 66% mede apenas a consulta de agenda. O pico de 1.414 MiB no ensaio da build mostra que a memória da carreira mundial ainda requer trabalho.

Um perfil local de CPU e alocações na revisão da build observou as primeiras seis rodadas do mesmo banco, com dez treinadores e 2748 partidas. Após a importação e criação da carreira, `assignMarking` e `movePlayers` acumularam 1.751 ms e 1.150 ms de tempo próprio amostrado. O coletor de lixo respondeu por 609 ms dos 11.734 ms amostrados. A amostra do heap, com intervalo de 64 KiB, atribuiu 24,2 MiB a `generateAttributes` e 11,6 MiB a `simulateQuick`. O índice resolve o custo das buscas de agenda, enquanto marcação, movimentação e atributos seguem como os principais alvos de CPU e memória observados.

## Reproduzir

```sh
BRASFC_ORIGINAL=../BRASFC-original npm test
node tools/audit-stress.cjs 50
node tools/audit-stress.cjs 10 all
node tools/audit-world.cjs ../world-next-pack 10
node tools/audit-world.cjs ../world-next-pack 1 --zip
node tools/audit-world.cjs ../world-next-pack 0 --calendar-baseline ../world-baseline
CHROMIUM=/caminho/para/chromium node tools/audit-browser.cjs
CHROMIUM=/caminho/para/chromium node tools/audit-browser.cjs --ten
CHROMIUM=/caminho/para/chromium node tools/audit-browser.cjs --storage
CHROMIUM=/caminho/para/chromium node tools/audit-browser.cjs --world ../world-next-pack
```

## Windows

O ZIP Windows x64 é da revisão `0295fe61baad5719aea9c53019cb7817b73fd078`, no canal isolado de homologação. Checksums internos, estrutura ZIP e executáveis PE32+ x64 foram verificados. O pipeline passou no Windows nativo com WebView2 e testes de atualização em servidor local. O job de homologação publicou o ZIP como artefato do workflow. O job de release foi ignorado. SHA-256 do ZIP `84b7c113e227a87ac6b8874ad3d2167878391eb82a818249069ffa92c247f05b`. [Workflow de validação Windows](https://github.com/Andresilvadev-br/FUT/actions/runs/48326697691)
