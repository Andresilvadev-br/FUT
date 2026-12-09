# BRASFC V2 · Auditoria da Fase 01

A Fase 01 corrigiu falhas de persistência, retomada da rodada, escalação, mercado, importação e distribuição Windows. O jogo mantém o motor do BRASFC original e as duas formas de exibir a rodada local da versão 1.0.2.

| Referência | Commit ou destino |
| --- | --- |
| Ponto de partida informado na auditoria anterior | 0603177 |
| Commit em que a revisão de código começou | f87b57c |
| Base integrada da versão 1.0.2 | 6363901bb1f0a54a44aa1d9f2e856f0580edabdf |
| Código da build de homologação | 9b3362033a57c3edac6cd04683541dbb4e3c8ac0 |
| Entrega dos relatórios | Cabeça do PR na branch `codex/operation-foundation` |
| Revisão independente | Pendente |

## O que mudou

- Gravação de carreira em uma transação do IndexedDB com revisão, atualização do índice, backup anterior e verificação das referências. Falhas recuperam o estado confirmado em memória. O armazenamento alternativo usa uma operação de gravação por atualização e Web Locks quando o navegador oferece a API.
- O log da rodada registra o relógio de cada partida, pausas, painel em andamento e decisões táticas. O jogo espera a gravação para confirmar ações, inclusive ao passar o turno. O encerramento repetido da última rodada é rejeitado.
- O motor fecha partida sem onze jogadores por W.O. com registro na agenda. Liga e copa usam suspensões, escalações e condições próprias. A recuperação distingue semanas com e sem partida. O mercado preserva cobertura por setor e valida salário, prazo e taxas antes de mover jogadores.
- A agenda mostra jogos de copa já definidos, incluindo voltas, e mantém as fases futuras dependentes de resultado na tela de competições. Saves da versão anterior com copa baseada em intervalo de semanas recebem datas equivalentes durante a migração.
- A importação confere estrutura e CRC do ZIP, limites de tamanho e contagem, arquivos divergentes com o mesmo caminho, CSV, PNG e SHA-256 dos pacotes oficiais. A carreira já criada usa o próprio banco. [Inventário de bugs](BUG-INVENTORY.md)
- O cache de datas pertence à carreira que o criou. A abertura Premium respeita sete segundos antes da transição e o modo de movimento reduzido continua disponível.
- O Windows usa o SHA-256 do ativo antes de substituir HTML ou executável. O empacotamento registra versão, commit e hashes. A homologação usa pasta e atalhos próprios, com atualização automática desativada. A publicação confere a tag e compara os bytes antes de marcar uma release como aprovada.

## Arquivos e verificação

| Área | Arquivos principais |
| --- | --- |
| Carreira e simulação | `src/engine.js`, `src/saves.js` |
| Interface e movimento | `src/app.js`, `src/cinema.js`, `src/index.html` |
| Importação | `src/packs.js` |
| Builds e atualização | `tools/build.mjs`, `tools/windows-build.sh`, `tools/windows-package.py`, `tools/windows-imports.py`, `windows/launcher.c`, `.github/workflows/windows.yml` |
| QA | `tests/foundation.test.cjs`, `tools/audit-stress.cjs`, `tools/audit-browser.cjs` |

Os 12 jogos de referência do motor continuam idênticos aos resultados da implementação TypeScript original do BRASFC, evento por evento. A simulação de estresse percorreu 50 temporadas e 21.430 partidas. O teste E2E exercitou a primeira rodada offline, uma falha de persistência e a retomada no meio da partida em Chromium. Veja os detalhes em [Resultados dos testes](TEST-RESULTS.md) e [Desempenho](PERFORMANCE-REPORT.md).

A Fase 01 segue aberta para [revisão e trabalho restante](REMAINING-WORK.md).
