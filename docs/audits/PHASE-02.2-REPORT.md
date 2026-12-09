# Fase 02.2 · Unified Football Core

## Base e integração

A comparação parte de `0dae0ea`, a entrega da Fase 02.1. A branch de revisão incorpora `975d107` e `6c48c57` do Claude e mantém o histórico dos dois pais. A versão 1.0.4 inclui a frequência mais baixa de suspensões e de lesões que viram desfalque. O limite de amarelos e o departamento médico acompanham a revisão da rodada salva. O ajuste de equilíbrio da branch do Claude foi integrado pelos mecanismos de progressão e de oportunidade compartilhados, sem reproduzir os dois multiplicadores distintos de força daquela branch. Mercado, formação e interface continuam integrados. [PR #2](https://github.com/Andresilvadev-br/FUT/pull/2)

## Diagnóstico e mudança estrutural

Na Fase 02.1, a simulação completa acumulava o efeito de velocidade na corrida, no tempo de chegada e na chance de receber a bola em profundidade. A simulação rápida praticamente concentrava velocidade na reação a uma linha alta. O aumento de 18 pontos de velocidade tinha uma estimativa de diferença de 26,6 pontos percentuais em apenas 64 jogos por motor. O novo ensaio repete o mesmo tipo de intervenção em doze elencos independentes, com espelhamento e intervalo de confiança por par de partidas.

A vantagem de 3-4-3 e 4-3-3 e a discrepância de posse e pressão alta envolvem criação de chances. O completo gerava chegadas pela geometria dos passes, pela posição dos jogadores e pela recomposição. O rápido sorteava contagens de chutes por bloco, com um ajuste de eficiência para cada lado. A resolução do chute já compartilhava parte da matemática. O desequilíbrio podia surgir antes, na chegada à zona de finalização.

O núcleo territorial em `vendor/brasfc-motor/territory.ts` compartilha a probabilidade da rota, a utilidade de avançar, a pressão da cobertura, a corrida contra o defensor e a expectativa de gol por posição. O completo fornece coordenadas dos atletas e da bola, preserva decisões, eventos, pausas, animação e ação individual. O rápido encadeia até quatro progressões por posse em posições representativas. A conclusão de uma progressão pode levar a outra zona ou a uma finalização, cuja qualidade usa a mesma geometria do completo. Composição de elenco e espaço disponível entram na projeção. A denominação da formação nunca entra como coeficiente.

O piloto de desenvolvimento mostrou posses projetadas demais no rápido. A calibragem corrigiu o volume das posses e o nível comum de xG antes dos ensaios independentes. O modelo continua sorteando posses, rotas e chutes. Placar final e campeão não são entradas. A intensidade muda com o contexto da partida, e o registro da revisão permite reconstruir rodadas anteriores com as regras de origem.

## Integridade das carreiras

- A revisão esperada agora é verificada em gravações e exclusões. Em IndexedDB, a operação consulta e atualiza o registro, o índice e o backup dentro da transação.
- A exclusão iniciada por uma janela antiga é rejeitada depois que outra grava uma revisão nova. Um objeto de versão futura também fica protegido contra escrita ou exclusão por esta versão.
- O fallback usa Web Locks para gravar. Sem transação disponível, preserva leitura e exportação e rejeita mutações, evitando uma atualização perdida entre janelas. Um registro legado com JSON inválido ainda permite tentar o backup por outra chave.
- Logs anteriores com revisão explícita foram cobertos por reexecução e digest. Uma carreira de schema 1 criada diretamente em `6c48c57` avançou para a semana 2 com 19 resultados e passou novamente na validação. Uma rodada antiga sem identificação de motor, como um save de uma distribuição avulsa do Claude, pode carregar o elenco e as decisões, mas o arquivo sozinho não identifica de forma inequívoca o cálculo que produziu cada lance.
- A validação de janela e transação no navegador complementa os testes de quota, reparo do backup e concorrência. A instalação simultânea do executável em PCs reais é um ensaio separado.

## Validação de interface e build

A suíte passou com 66 testes, incluindo os 12 resultados de referência do motor original e os testes de retomada das revisões anteriores. O navegador offline percorreu uma rodada completa com dois treinadores, os modos simultâneo e sequencial e a retomada de decisões gravadas. O ensaio com dez treinadores abriu dez painéis simultâneos e dez entradas no sequencial. Em duas conexões reais de IndexedDB, somente uma gravação concorrente conseguiu usar a revisão anterior. A exclusão com a revisão obsoleta foi rejeitada, e os dois pedidos de mutação sem transação foram bloqueados.

A build integrada Windows x64 corresponde ao commit `20f3b7b59195cd6a6fed739aef548a53c8ee3555`. Os hashes do manifesto e do ZIP foram verificados. O canal de homologação usa dados separados do jogo oficial. SHA-256 do ZIP `ff998bf9cbd5fe885f6805eb1c499bcb75b19060dd6d80738b94d3ca68e9c5ca`. Suíte, lançamento nativo, fallback e pacote passaram no workflow. [Execução Windows](https://github.com/Andresilvadev-br/FUT/actions/runs/48276546469)

```bash
npm run build
CHROMIUM=/caminho/chromium node tools/audit-browser.cjs
CHROMIUM=/caminho/chromium node tools/audit-browser.cjs --ten
CHROMIUM=/caminho/chromium node tools/audit-browser.cjs --storage
```

## Resultados medidos

- **100.000 partidas por revisão** no lote principal, com 9.600 completas. O maior desvio foi 0,36 gol por jogo em mandante +16. A maior diferença de taxas de vitória foi 13,8 pontos percentuais. Na mesma amostra, a Fase 02.1 teve máximos de 0,46 gol e 8,7 pontos percentuais.
- **1.200 partidas por motor em cada tratamento isolado**. Velocidade em 02.1 e 02.2, na nova amostra, ficou em 32,9 [29,8, 36,1] e 23,7 [20,0, 27,3] pontos percentuais de diferença. Nenhum dos sete tratamentos teve os dois intervalos inteiramente dentro das margens de homologação.
- **50 temporadas em sequência no benchmark isolado**. P95 de relógio de 150 para 153 ms e RSS de 333 para 339 MiB. A versão candidata terminou com 21.398 partidas e 0 W.O.
- **Dez temporadas com todos os dez países do catálogo**, 20 ligas e 160 clubes. Foram 15.768 partidas e 0 W.O.

## Limites e alternativas arquiteturais

Os cenários fora dos limites refletem diferenças que permanecem antes da finalização. O modelo por posse representa corredores e fases do ataque em posições típicas, enquanto a animação completa produz marcações, rebotes, erros e interceptações a partir de coordenadas e decisões individuais. Essa diferença pode alterar o valor de pressionar, circular a bola ou povoar o último terço. Em uma carreira, isso pode afetar o desempenho relativo da mesma tática quando a equipe é observada ou simulada em segundo plano.

A diferença de vitórias caiu de 17,3 para 7,7 pontos no 3-4-3 e de 16,8 para 5,3 no 4-3-3. A diferença de gols ficou em 0,49 e 0,25, respectivamente. Na pressão alta, a diferença de vitórias caiu de 7,2 para 1,8 pontos, e a diferença de gols ficou em 0,41. O uso de posse com 4-3-3 passou de 15,7 para 18,3 pontos de diferença de vitórias. O modelo projeta pressão por zona, com apoio típico no entorno. A superioridade numa disputa real de corredor ainda depende de quem chega, de onde vem o passe e de como os demais atletas cobrem o lance.

Uma alternativa é usar o mesmo gerador de posses e eventos nos dois modos, com um estado resumido de posição e cobertura, e projetar o evento em lances animados no modo completo. Isso elimina uma fonte de divergência da criação de chances, mas exige preservar reação a decisões tomadas com a bola em movimento e granularidade de substituições. Outra opção é integrar trajetórias curtas amostradas do motor detalhado durante o jogo rápido. Ela preserva mais interações reais e aumenta o custo de cálculo. A diferença deve ser avaliada nessas camadas, com amostra independente, antes de alterar mais coeficientes.

- [Calibração estatística](STATISTICAL-CALIBRATION.md)
- [Desempenho](ENGINE-BENCHMARK.md)
