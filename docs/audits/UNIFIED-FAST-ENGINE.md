# Motor rápido unificado · BRASFC V2

A revisão `v2-football-8` usa `FastMatch` para partidas acompanhadas, resultados imediatos e confrontos entre clubes da CPU. A mesma rotina amostra progressões, finalizações, posse e ocorrências por minuto. A partida acompanhada avança o relógio e apresenta os eventos já simulados. Uma intervenção passa a valer na próxima janela de processamento, com as operações de intervalo aplicadas na ordem já prevista. O resultado imediato avança o mesmo estado até o apito final.

Os lances alimentam as estatísticas ao vivo, as notas e o resultado persistido. O motor original segundo a segundo é empregado na reprodução das revisões anteriores. O caminho rápido histórico também permanece para recompor as outras partidas dessas rodadas salvas. Nenhuma rodada nova precisa comparar placares, probabilidades ou estatísticas de dois motores.

A interface premium e o indicador de afinidade foram incorporados do commit `a47616b` do Claude. O CSS premium é idêntico ao dessa revisão. A afinidade afeta só o lado administrado por treinador humano. Conhecimento de formação e estilo acompanha o treinador. Coesão do clube e minutos dos jogadores na formação ficam no elenco. A preparação recalcula a vantagem quando o treinador muda o esquema, o estilo ou os jogadores em campo. O limite de +3,25 pontos aos atributos e os efeitos de execução coletiva, bolas paradas e funções seguem a implementação do Claude. O antigo bônus fixo permanece disponível na reconstrução de partidas que o usavam.

A transição preserva os resultados já gravados. Uma rodada ativa em formato anterior retoma com a revisão registrada e o próximo início de rodada entra em `v2-football-8`. Os calendários, formatos adaptados, vagas de acesso e critérios de desempate permanecem os definidos na branch integrada. Os benchmarks anteriores de paridade medem as revisões em que havia dois simuladores de carreira.

## Verificação focal

- Comparação exata de eventos, placar, notas, estatísticas e tempo final com a mesma seed e as mesmas decisões em resultado imediato e nas velocidades 1×, 2×, 4× e 8×.
- Alteração tática, substituição e reabertura do save no meio da partida com igualdade de estado e do resultado até o fim.
- Conhecimento, entrosamento, exclusividade do treinador humano, compatibilidade de posições, partidas de referência legadas e regulamentos existentes.

```sh
npm run motor
npm run build
node --test tests/fast-match.test.cjs tests/football-intelligence.test.cjs tests/tactic-affinity.test.cjs tests/local-multiplayer.test.cjs tests/roster-positions.test.cjs tests/integration-checkpoint.test.cjs tests/motor.test.mjs tests/engine.test.cjs tests/world-football.test.cjs
```

A execução focal passou em **51 testes**, incluindo as 12 partidas de referência do motor original. Os dois testes de navegador offline com dez treinadores passaram. O modo dividido avançou uma rodada com retomada após fechamento forçado. O sequencial avançou duas rodadas com intervenções individuais. Nenhuma campanha extensa ou calibração histórica foi reexecutada nesta alteração.
