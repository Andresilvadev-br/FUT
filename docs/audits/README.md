# BRASFC V2 · Índice geral da auditoria

A revisão integrada de código é [`208e93f`](https://github.com/Andresilvadev-br/FUT/commit/208e93fef644329ed4eee0b167d8027e0cf88c05). Ela reúne as cinco fases, o checkpoint de integração, a revisão das regras da Série B de 2026 e a correção de posições e saves. [Histórico de commits da branch integrada](https://github.com/Andresilvadev-br/FUT/commits/codex/integrated-core/)

| Trabalho | Referência de origem | Relatórios |
|---|---|---|
| Fase 01 · Operation Foundation | [`830b04c`](https://github.com/Andresilvadev-br/FUT/tree/830b04cfb93e29761d624eb73b6d6c6c211e81f9) · [PR #1](https://github.com/Andresilvadev-br/FUT/pull/1) | [Auditoria](PHASE-01-REPORT.md), [inventário de falhas](BUG-INVENTORY.md), [testes](TEST-RESULTS.md), [desempenho](PERFORMANCE-REPORT.md), [pendências da fase](REMAINING-WORK.md) |
| Fase 02 · Football Intelligence e revisões 02.1/02.2 | [`d1393fc`](https://github.com/Andresilvadev-br/FUT/tree/d1393fcb6ef1ef8ca3d81f0e5a4cb60a99c4a7f0) · [PR #2](https://github.com/Andresilvadev-br/FUT/pull/2) | [02](PHASE-02-REPORT.md), [02.1](PHASE-02.1-REPORT.md), [02.2](PHASE-02.2-REPORT.md), [testes](PHASE-02-TESTS.md), [calibração](STATISTICAL-CALIBRATION.md), [táticas](TACTICAL-INTELLIGENCE.md), [benchmark](ENGINE-BENCHMARK.md) |
| Fase 03 · World Football Universe | [`b3d392b`](https://github.com/Andresilvadev-br/FUT/tree/b3d392b84d0291f7aacf983609d22bf69583ce60) · [PR #3](https://github.com/Andresilvadev-br/FUT/pull/3) | [Implementação](PHASE-03-REPORT.md), [países e divisões](PHASE-03-MATRIX.md), [regulamentos](PHASE-03-REGULATIONS.md), [compatibilidade dos bancos](PHASE-03-DATABASE-COMPATIBILITY.md), [testes](PHASE-03-TESTS.md) |
| Fase 04 · Football Management | [`6414270`](https://github.com/Andresilvadev-br/FUT/tree/641427035a3656883c900422b7c8ebf6110c9a35) · [PR #4](https://github.com/Andresilvadev-br/FUT/pull/4) | [Gestão](PHASE-04-REPORT.md), [economia](PHASE-04-ECONOMY.md), [benchmark](PHASE-04-BENCHMARK.md), [testes](PHASE-04-TESTS.md) |
| Fase 05 · Multiplayer local | [`27f3a3b`](https://github.com/Andresilvadev-br/FUT/tree/27f3a3be0ee2b5bf8edee2dbd27396abf1a89393) | [Implementação e testes](PHASE-05-REPORT.md) |
| Núcleo integrado | [`5141437`](https://github.com/Andresilvadev-br/FUT/commit/5141437dbf6f7afae183f59582c3e2a48ce4383f) | [Checkpoint, economia e regressões](INTEGRATION-REPORT.md) |
| Validação pré-lançamento | [`e48f28a`](https://github.com/Andresilvadev-br/FUT/commit/e48f28aa1e80b1dac8a12ec46938199d1c160fd6) | [Regras, paridade, desempenho e testes](RELEASE-VALIDATION.md) |
| Posições, escalação e migração de saves | [`208e93f`](https://github.com/Andresilvadev-br/FUT/commit/208e93fef644329ed4eee0b167d8027e0cf88c05) | [Auditoria do banco, da grade e dos saves](ROSTER-POSITIONS.md) |

## Trilha separada

A camada visual premium e a afinidade tática do Claude estão no GitHub em [`claude/premium-interface` no commit `a47616b`](https://github.com/Andresilvadev-br/FUT/tree/a47616b19b75d7727ddebe82aad471daf2c53974). Os [três commits exclusivos dessa trilha](https://github.com/Andresilvadev-br/FUT/compare/codex/integrated-core...claude/premium-interface) ficam fora da build integrada usada na auditoria de posições.

## Material para reproduzir a auditoria

- [Código do jogo](../../src), [código do motor](../../vendor/brasfc-motor), [suíte de testes](../../tests), [scripts de auditoria e compilação](../../tools) e [workflow do Windows](../../.github/workflows/windows.yml).
- [Resultados brutos anexados](evidence/audit-results.zip). O ZIP reúne 58 arquivos de saída de testes, simulações, benchmarks e comparações, organizados da Fase 01 à correção de posições. Inclui SHA-256 de cada arquivo. Cada saída é histórica e deve ser lida junto do respectivo relatório. A seleção cobre execuções de entrega e comparações citadas, com rascunhos de desenvolvimento fora do pacote. SHA-256 do ZIP `d99b222eaf986bac0420b6bd35bb4fa8b93bf0546b5c0fe903ade94ee200743f`.
- Builds Windows de homologação em GitHub Actions. [Checkpoint integrado](https://github.com/Andresilvadev-br/FUT/actions/runs/48339639435), [validação pré-lançamento](https://github.com/Andresilvadev-br/FUT/actions/runs/48342905132) e [correção de posições](https://github.com/Andresilvadev-br/FUT/actions/runs/48347795630). Os relatórios históricos apontam para as execuções das demais fases.
- Os bancos externos usados nos ensaios são referenciados pelo projeto e pelo commit da fonte. A [compatibilidade de bancos](PHASE-03-DATABASE-COMPATIBILITY.md) documenta formatos, dados de referência e ensaios.
