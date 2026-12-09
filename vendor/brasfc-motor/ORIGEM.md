# Motor do BRASFC original

Os módulos de `lib/` partem de
[Andresilvadev-br/BRASFC](https://github.com/Andresilvadev-br/BRASFC) (`src/lib`), versão 0.14.0,
commit `b5cda91`, motor `ENGINE_VERSION = 0.5.3`. `lib/domain/squad.ts` contém o tipo
`SquadPlayer`, usado pela escalação do V2. A Fase 02 estende `lib/engine/match.ts`,
`types.ts` e `stats.ts` por regras opcionais. O caminho original reproduz as 12 partidas
de referência com placares, eventos e estatísticas idênticos. A Fase 02.1 também reutiliza a
matriz de encaixe em `lib/domain/lineup-optimizer.ts`, preservando a atribuição ótima e a ordem
dos desempates.

| Arquivo | Papel |
|---|---|
| `engine/match.ts` | simulação segundo a segundo (22 atletas, bola, decisões, faltas, cartões, lesões, substituições) |
| `engine/attributes.ts` | 27 atributos, overall por posição, arquétipos e geração |
| `engine/tactics.ts`, `engine/instructions.ts`, `engine/roles.ts` | mentalidade, estilo, instruções avançadas e funções |
| `engine/ai-coach.ts` | treinador automático (trocas, ajustes no jogo, perfis de IA) |
| `engine/stats.ts`, `engine/narration.ts` | estatísticas e notas a partir dos eventos; narração |
| `domain/quick.ts` | modelo rápido legado e pênaltis |
| `domain/lineup-optimizer.ts` | "melhor 11" (algoritmo húngaro) e banco |
| `domain/tactical.ts` | domínio tático (formação, estilo, instruções, entrosamento) |

`v2-football.ts` concentra as regras de competição, o modelo rápido por finalizações e a disputa
de pênaltis com os atletas elegíveis. `equilibrium.ts` compartilha leitura de elenco,
projeção de vantagem, interações táticas e probabilidade de finalização. `index.ts` reexporta os módulos para o jogo. `tools/bundle-motor.mjs` empacota tudo em `src/motor-brasfc.js` (IIFE,
global `BRASFC_MOTOR`), que é o arquivo usado pelo jogo. Para atualizar o motor: compare as mudanças da origem com as extensões
do V2, rode `npm run motor` e `npm test` (o teste de equivalência compara o
pacote com o código original quando o repositório do BRASFC está disponível).

A partir de `v2-football-8`, `fast-match.ts` usa a amostragem de `v2-football.ts` para toda
partida nova. A classe reaproveita o relógio, as regras de substituição e o estado tático de
`Match`. A rotina segundo a segundo é mantida para reprodução de saves antigos e partidas
históricas. Consulte [a validação da revisão unificada](../../docs/audits/UNIFIED-FAST-ENGINE.md).
