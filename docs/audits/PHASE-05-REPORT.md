# Fase 05 — Local Multiplayer Excellence

Branch `claude/local-multiplayer`, criada a partir de `codex/football-management` (`b3d392b`, que já inclui a 1.0.6). Escopo: multiplayer local (hot seat) de 1 a 10 treinadores. Ficaram fora do escopo o multiplayer online, a economia e a gestão (Fase 04) e a calibração do motor. Nenhum arquivo de `vendor/` nem `src/engine.js` foi alterado.

## Resumo

O motor de turnos e de rodada estava correto. Os testes novos confirmam que:

- a ordem de criação dos treinadores é preservada;
- a rodada só começa na última confirmação;
- confrontos diretos são simulados uma única vez;
- a retomada é determinística.

Os problemas estavam na rodada ao vivo da interface:

- intervenções simultâneas se perdiam ou viravam janelas compartilhadas;
- qualquer treinador podia mexer no time de outro;
- a fila pendente não era salva;
- a simulação, a renderização e o temporizador estavam acoplados.

Todos foram corrigidos, testados em Node e validados em E2E offline no Chromium.

## Erros encontrados

| # | Gravidade | Onde | Erro |
|---|---|---|---|
| 1 | Alta | `app.js` · `liveTick` | Quando dois jogos humanos chegavam ao intervalo, ou tinham expulsão ou lesão no mesmo quadro, só o primeiro abria a janela. O laço fazia `break` e os jogos seguintes do quadro deixavam de ser verificados até o próximo passo. A expulsão ou lesão de um segundo time no mesmo quadro era perdida, porque `checkedEvents` era atualizado antes do `find`, que só devolvia o primeiro alerta. |
| 2 | Alta | Janela de substituições | No confronto direto, os dois lados ficavam editáveis na mesma janela. Pelo botão do cartão, um treinador abria e alterava o time de outro treinador humano. `decide()` só verificava se o lado era humano. |
| 3 | Média | Persistência | O save guardava só `subs`. Com uma queda durante uma sequência de janelas, as pendências seguintes (outro treinador no intervalo, uma lesão) não voltavam. |
| 4 | Média | Pausa | Fechar a janela de substituições sempre retomava a partida, mesmo quando o treinador tinha pausado antes de abri-la. |
| 5 | Média | Desempenho | `setInterval(liveTick, 100)` simulava e redesenhava no mesmo callback, fora do quadro do monitor. Com a aba oculta, o intervalo continuava agendado e o desenho competia com animações e arraste. |
| 6 | Baixa | Interface | Nada indicava qual treinador estava com a vez, quem já tinha confirmado e quem esperava, tanto na rodada quanto na passagem de vez antes dela. |
| 7 | Baixa | Interface | A tela dividida não destacava gols nem jogos esperando decisão. |
| 8 | Baixa | Acessibilidade | O movimento reduzido existia só pela preferência do Windows, sem opção dentro do jogo. |
| 9 | Baixa | Interface | A coluna central da janela de substituições cortava o texto do botão de confirmação. |

## Correções

**Fila de intervenções** (`queueIntervention`, `openIntervention` e `closeSubs` em `app.js`):

- O quadro não sai mais no primeiro alerta: todos os jogos avançam até o relógio do painel.
- Intervalos, prorrogação, expulsões e lesões de cada lado humano entram numa fila ordenada pelo índice de criação do treinador, depois pela partida.
- Uma lesão e o intervalo no mesmo lado viram uma janela só, que mantém o motivo do intervalo.
- A rodada fica parada até a última confirmação.
- O botão mostra o próximo treinador (*Confirmar · vez de Fulano*) ou *Confirmar e voltar ao jogo*.

**Isolamento:**

- A janela abre para um lado (`live.actor`). Só esse lado é editável, e `decide()` recusa outro lado com "Só o treinador da vez mexe neste time.".
- Cada lado de um cartão ou de uma linha abre para o próprio treinador (`índice|lado`).
- No confronto direto aberto manualmente, há um botão para cada treinador. O lado do outro aparece apagado, com "vez de outro treinador".

**Persistência:**

- `liveLog` passa a gravar `actor`, `forced` e `queue`, validados em `saves.js`.
- Na retomada, a janela aberta e a fila voltam como estavam.
- Saves antigos que só têm `subs` abrem a janela para o primeiro treinador da partida.
- Decisões continuam gravadas na hora, e o sistema transacional de saves não mudou.

**Pausa:** a janela aberta pelo treinador guarda o estado de pausa e o restaura ao fechar. As janelas obrigatórias retomam a partida depois da última confirmação, como antes.

**Simulação e renderização:**

- `liveFrame` roda em `requestAnimationFrame` com um acumulador de passos fixos de 100 ms (`SIM_STEP`), no mesmo ritmo de antes (90 ticks por segundo em 1x).
- Há no máximo 8 passos por quadro. Em PC lento, o acumulador zera em vez de acumular atraso.
- A tela só é desenhada no quadro em que a simulação mudou (`live.dirty`). O desenho segue a taxa real do monitor, de 60 a 500 Hz.
- O relógio e a barra de progresso deslizam por CSS entre os passos.
- Com a aba ou janela oculta, o navegador suspende o `requestAnimationFrame` e nada roda.
- O temporizador é cancelado em `stopLive`.

**Interface e Ultra Motion X**, dentro do visual simples do Brasfoot e sem atrasar a partida:

- **Janela do treinador da vez:** personagem (`coachFace`), nome, clube, motivo da parada e entrada de 320 ms. Abaixo, a fila da parada: ✓ confirmado, ● agora, ○ aguardando.
- **Lado da vez:** fica aceso com a cor do clube.
- **Passagem de vez antes da rodada:** personagem e escudo de quem joga, e a fila de todos os treinadores (pronto, na vez, aguarda).
- **Tela dividida:**
  - cartão com borda âmbar quando o jogo espera decisão;
  - cartão aceso com o selo **GOL** por alguns segundos de jogo depois de um gol.
- **Movimento:** a opção **Reduzido** em Gráficos e animações (`data-calm`) desliga animações e transições da rodada e as cenas do UMX, junto com a preferência do sistema.
- **Coluna central:** passou a 232 px, e o botão quebra linha.

## Testes executados

### Node (`tests/local-multiplayer.test.cjs`, 6 testes novos)

1. Carreiras com **1 a 10 treinadores em 10 países**, duas rodadas cada, testadas com os seguintes passos e verificações:
   - confirmação de vez na ordem de criação;
   - recusa de confirmação repetida e de rodada sobre rodada em andamento;
   - save serializado e revalidado entre turnos;
   - intervalo simultâneo de todos os jogos humanos;
   - substituição e mentalidade por treinador;
   - verificação de que a decisão de um não altera o time do outro;
   - fechamento da rodada;
   - um resultado por partida, sem IDs duplicados e tabelas coerentes;
   - recusa de fechar a mesma rodada duas vezes.
2. **Fechamento inesperado** nos minutos 30, 50 e 80 com 4 treinadores. O save é refeito, `resumeRound` reaplica as decisões no mesmo tick, e placares e eventos ficam idênticos aos da rodada sem queda, sem duplicar resultados.
3. **Confronto direto** entre dois treinadores na mesma divisão. A partida é única, não há vantagem do treinador entre humanos, e a formação de um lado no intervalo não muda o outro lado. O resultado é gravado uma vez.
4. **Treinadores em divisões diferentes**, **demitido sem clube** (o ex-clube volta para a CPU) e **contratado entre turnos**: a confirmação é mantida e o novo clube joga ao vivo.
5. **Virada de temporada** com três treinadores: turnos reiniciados e ordem preservada.
6. **Treinador de clube e de seleção** na Copa do Mundo com outro treinador na mesma rodada. A seleção joga uma vez, ao vivo, e o resultado é persistido.

Regressão completa: `npm test` com **79/79** aprovados (73 anteriores e 6 novos).

### E2E offline (`tools/audit-multiplayer.cjs`, Chromium com Playwright)

Cada execução cria a carreira pela interface e confirma a vez de cada treinador com clique duplo no **Jogar**, verificando que a vez anda uma só vez e que a janela de passagem está correta. Depois joga a rodada ao vivo em 8x. Em cada janela obrigatória, o harness:

- verifica que só um lado está editável;
- faz uma substituição por cliques;
- troca a mentalidade;
- arrasta um titular para uma vaga livre do campo, uma vez por rodada.

Ao fim, confere:

- a ordem de criação dentro de cada parada;
- o fechamento com clique duplo em **Continuar**, sem rodada nem resultado duplicado;
- `liveLog` removido;
- a vez de volta ao primeiro treinador;
- o temporizador encerrado;
- nenhuma rolagem horizontal;
- **zero requisições externas** (rede desligada e qualquer `http(s)` bloqueado);
- **zero exceções**.

Com `--crash`, o processo da página é derrubado (`Page.crash`) depois da primeira parada. O jogo é reaberto por **Continuar** e o harness confirma que relógio e decisões voltam iguais aos do save.

**15 de 15 cenários aprovados**, com zero falhas, zero requisições externas e zero exceções.

| Treinadores | Cenário | Modo | Resolução | Rodadas ao vivo | Paradas (janelas por parada) | Intervenções | Decisões gravadas | Queda e retomada | Motivos |
|---:|---|---|---|---:|---|---:|---:|---|---|
| 1 | países diferentes | dividida | 1366x768 | 1 | [1] | 1 | 3 | — | — |
| 2 | países diferentes | dividida | 1366x768 | 1 | [2, 1] | 3 | 7 | — | — |
| 3 | países diferentes | dividida | 1366x768 | 1 | [3, 1] | 4 | 9 | — | Intervalo 3, Cartão vermelho 1 |
| 4 | países diferentes | dividida | 1366x768 | 1 | [4] | 4 | 9 | — | Intervalo 4 |
| 5 | países diferentes | dividida | 1366x768 | 1 | [5, 1] | 6 | 13 | — | Intervalo 5, Cartão vermelho 1 |
| 6 | países diferentes | dividida | 1366x768 | 1 | [1, 5] | 6 | 13 | — | Intervalo 6 |
| 7 | países diferentes | dividida | 1366x768 | 1 | [7] | 7 | 15 | — | Intervalo 7 |
| 8 | países diferentes | dividida | 1366x768 | 1 | [4, 4, 1] | 9 | 19 | — | Intervalo 8, Cartão vermelho 1 |
| 9 | países diferentes | dividida | 1366x768 | 1 | [1, 8, 1, 1] | 11 | 23 | — | Intervalo 9, Cartão vermelho 2 |
| 10 | países diferentes | dividida | 1366x768 | 1 | [3, 7, 1] | 11 | 23 | — | Intervalo 10, Cartão vermelho 1 |
| 10 | mesma divisão (Brasil) | sequencial | 1920x1080 | 2 | [2, 4, 1, 1, 4, 1] / [2, 4, 4] | 23 | 48 | — | Intervalo 20, Cartão vermelho 3 |
| 10 | divisões diferentes | dividida | 2560x1440 | 1 | [1, 9] | 10 | 21 | tick 3033 → 3033, 21 decisões | Intervalo 10 |
| 6 | países diferentes | sequencial | 1280x720 | 1 | [1, 1, 1, 1, 1, 1, 1, 1] | 8 | 17 | tick 3033 → 3033, 3 decisões | Intervalo 6, Cartão vermelho 2 |
| 4 | países diferentes · movimento normal | dividida | 3840x2160 | 1 | [4, 1] | 5 | 11 | — | Intervalo 4, Cartão vermelho 1 |
| 3 | países diferentes | dividida | 1024x768 | 2 | [3, 1] / [1, 1, 2] | 8 | 18 | — | Intervalo 6, Cartão vermelho 2 |

## Métricas de desempenho

Medido no Chromium headless (60 Hz, CPU do contêiner de desenvolvimento, com outros testes rodando), rodada em 8x: 72 ticks de jogo por passo de 100 ms em cada partida humana.

| Treinadores | Resolução | Passos | Simulação média/passo | Máx./passo | Desenhos | Desenho médio | Quadros | Heap final | Temporizadores após fechar |
|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 1366x768 | 85 | 4.31 ms | 29.8 ms | 86 | 2.28 ms | 571 | 22 MiB | 0 |
| 2 | 1366x768 | 86 | 6.83 ms | 63.5 ms | 87 | 1.64 ms | 624 | 22 MiB | 0 |
| 3 | 1366x768 | 86 | 8.54 ms | 46.1 ms | 87 | 1.94 ms | 644 | 35.6 MiB | 0 |
| 4 | 1366x768 | 86 | 11 ms | 66.9 ms | 87 | 2.43 ms | 647 | 35.6 MiB | 0 |
| 5 | 1366x768 | 86 | 13.8 ms | 84.6 ms | 87 | 2.77 ms | 690 | 22 MiB | 0 |
| 6 | 1366x768 | 86 | 15.37 ms | 67.3 ms | 87 | 3.28 ms | 672 | 24.8 MiB | 0 |
| 7 | 1366x768 | 86 | 17.76 ms | 78.5 ms | 87 | 3.77 ms | 681 | 26.3 MiB | 0 |
| 8 | 1366x768 | 86 | 19.63 ms | 75.4 ms | 87 | 3.87 ms | 729 | 33.5 MiB | 0 |
| 9 | 1366x768 | 86 | 21.83 ms | 99.4 ms | 87 | 4.47 ms | 758 | 24.8 MiB | 0 |
| 10 | 1366x768 | 88 | 24.02 ms | 66 ms | 89 | 4.7 ms | 714 | 24.8 MiB | 0 |
| 10 | 1920x1080 | 172 | 8.97 ms | 62.5 ms | 173 | 2.09 ms | 1387 | 14.5 MiB | 0 |
| 10 | 1920x1080 | 343 | 8.8 ms | 62.5 ms | 345 | 2.04 ms | 2704 | 14.5 MiB | 0 |
| 10 | 2560x1440 | 44 | 24.53 ms | 56.7 ms | 45 | 7.32 ms | 194 | 16.3 MiB | 0 |
| 6 | 1280x720 | 469 | 3.36 ms | 44.3 ms | 470 | 1.95 ms | 3043 | 24.8 MiB | 0 |
| 4 | 3840x2160 | 86 | 12.9 ms | 83.8 ms | 86 | 2.91 ms | 386 | 29.8 MiB | 0 |
| 3 | 1024x768 | 86 | 9.65 ms | 53.7 ms | 87 | 2.14 ms | 661 | 26.3 MiB | 0 |
| 3 | 1024x768 | 172 | 9.24 ms | 53.7 ms | 174 | 2.07 ms | 1310 | 26.3 MiB | 0 |

Leitura:

- O custo por passo cresce com o número de partidas humanas simultâneas, porque cada uma roda o motor completo, e não com a renderização.
- O desenho fica em poucos milissegundos por quadro desenhado, pois só as partes alteradas da tela dividida são trocadas.
- O máximo por passo aparece nos passos de intervalo e de fim de partida, quando o motor fecha estatísticas.
- O heap volta ao patamar inicial entre rodadas, e o temporizador fica em zero depois de **Continuar**.

Listeners globais continuam registrados uma única vez no carregamento: não há `addEventListener` por pintura.

## Limitações e pendências

- **Intervalos em quadros diferentes:** partidas com acréscimos diferentes chegam ao intervalo em quadros diferentes. Elas formam paradas separadas, e cada parada respeita a ordem de criação. A ordem global entre paradas segue o relógio de cada jogo.
- **Expulsões e lesões:** nos E2E houve 13 janelas de expulsão, inclusive em paradas com várias janelas na mesma fila. Não houve janelas de lesão, porque o assistente faz as trocas por padrão e, nesse caso, a lesão não pausa a partida, como antes. A fusão de lesão com intervalo no mesmo lado está no código, mas não foi exercitada no navegador. O projeto não tem gancho para forçar um evento num minuto escolhido, porque o motor é determinístico por semente.
- **Hot seat:** os treinadores dividem a mesma tela. O isolamento garante que cada janela altera só o time do treinador da vez, mas não oculta informações entre jogadores sentados juntos, como no Brasfoot.
- **Desempenho do motor:** o custo por passo com 10 partidas completas simultâneas em 8x é dominado pelo motor (marcação e movimentação, já apontados na Fase 03). A calibração e a otimização do motor ficaram fora desta fase.
- **Taxa de 500 Hz:** o desenho segue o `requestAnimationFrame` do navegador. A taxa acima de 240 Hz não foi verificada em hardware real: o Chromium headless roda a 60 Hz.
- **Build Windows:** gerada pelo workflow existente via `workflow_dispatch` na branch, na [execução 48335362403](https://github.com/Andresilvadev-br/FUT/actions/runs/48335362403), sem publicar release. Os jobs `windows` (testes, compilação e empacotamento) e `teste-windows` (lançador num Windows real) passaram. O artefato `BRASFC-V2-Windows-x64` (2,7 MB) traz o `.exe`, o instalador, o ZIP e o `SHA256SUMS`. Os jobs de homologação e publicação foram pulados porque a branch não é `main` nem tag.
- **Novidades:** não há entrada no `changelog.js`, para não conflitar com a Fase 04. A entrada deve ser escrita na integração, junto com a versão.

## Conflitos possíveis com a Fase 04

| Arquivo | O que a Fase 05 mudou | Risco |
|---|---|---|
| `src/app.js` | Bloco da rodada ao vivo (`liveTick`, `startLive`, `stopLive`, `paintLive`, `subsSide`, `subsMarkup`, `coachCard`, `teamBar`, `decide`, `recordLiveProgress`); ações `live-subs` e `live-back`; janela `turn` (passagem de vez); `motionEnter`; `reduceMotion` | Médio se a Fase 04 mexer na rodada ao vivo ou na janela de passagem. Nas telas de gestão (elenco, mercado, finanças), o risco é baixo. |
| `src/saves.js` | Só acrescenta validação de `liveLog.actor`, `forced` e `queue` no fim do `if` da rodada ao vivo | Baixo. Se a Fase 04 alterar a mesma expressão, basta juntar as condições. |
| `src/cinema.js` | Opção **Movimento** (`calm`) nas configurações gráficas; `reduced` passou a ser `isReduced()` | Baixo |
| `src/styles.css` | Bloco novo no fim do arquivo e largura da coluna central de `.bf-subs` | Baixo |
| `README.md` | Itens novos em **Rodada ao vivo** | Baixo |
| `src/engine.js`, `vendor/` | Sem alterações | Nenhum |

Ordem sugerida de integração: Fase 04 primeiro, depois rebase ou merge desta branch, `npm test` e `node tools/audit-multiplayer.cjs --coaches 10 --crash`.

## Reproduzir

```bash
npm test
node tools/build.mjs
node tools/audit-multiplayer.cjs --coaches 10 --mode same --layout sequencial --rounds 2
node tools/audit-multiplayer.cjs --coaches 10 --mode mixed --crash --size 2560x1440
```

O harness usa o Playwright e o Chromium do ambiente de desenvolvimento, e não é dependência do projeto.
