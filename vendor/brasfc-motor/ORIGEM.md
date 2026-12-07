# Motor do BRASFC original

Os arquivos de `lib/` são cópias **sem alteração** de
[Andresilvadev-br/BRASFC](https://github.com/Andresilvadev-br/BRASFC) (`src/lib`), versão 0.14.0,
commit `b5cda91`, motor `ENGINE_VERSION = 0.5.3`. A única exceção é `lib/domain/squad.ts`, reduzido ao
tipo `SquadPlayer` (o gerador de elencos do BRASFC 1 depende do banco de clubes dele, que o V2 não usa).

| Arquivo | Papel |
|---|---|
| `engine/match.ts` | simulação segundo a segundo (22 atletas, bola, decisões, faltas, cartões, lesões, substituições) |
| `engine/attributes.ts` | 27 atributos, overall por posição, arquétipos e geração |
| `engine/tactics.ts`, `engine/instructions.ts`, `engine/roles.ts` | mentalidade, estilo, instruções avançadas e funções |
| `engine/ai-coach.ts` | treinador automático (trocas, ajustes no jogo, perfis de IA) |
| `engine/stats.ts`, `engine/narration.ts` | estatísticas e notas a partir dos eventos; narração |
| `domain/quick.ts` | modelo rápido calibrado pelo motor completo, para jogos sem treinador humano; pênaltis |
| `domain/lineup-optimizer.ts` | "melhor 11" (algoritmo húngaro) e banco |
| `domain/tactical.ts` | domínio tático (formação, estilo, instruções, entrosamento) |

`index.ts` só reexporta. `tools/bundle-motor.mjs` empacota tudo em `src/motor-brasfc.js` (IIFE,
global `BRASFC_MOTOR`), que é o arquivo usado pelo jogo. Para atualizar o motor: copie os arquivos
novos do BRASFC para `lib/`, rode `npm run motor` e `npm test` (o teste de equivalência compara o
pacote com o código original quando o repositório do BRASFC está disponível).
