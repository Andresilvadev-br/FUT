# BRASFC V2 — Integration Checkpoint

A branch `codex/integrated-core` integra `6414270` da Fase 04 e `27f3a3be0ee2b5bf8edee2dbd27396abf1a89393` do multiplayer local. A árvore da build corresponde ao merge `5141437dbf6f7afae183f59582c3e2a48ce4383f`, com os dois históricos como pais. O jogo contém as cinco fases na mesma árvore e o motor de partidas distribuído continua na revisão `v2-football-5`.

A [validação pré-lançamento do núcleo integrado](RELEASE-VALIDATION.md) acompanha a revisão posterior e detalha as pendências de paridade, regulamentos e desempenho.

## Integração

| Área | Resultado |
|---|---|
| `app.js` | Os fluxos de mercado e contratos coexistem com a fila de intervenções por treinador, a tela dividida e o modo sequencial. A janela manual salva sua abertura e conserva a pausa anterior ao reabrir. A janela obrigatória conserva também o motivo. |
| `saves.js` | As validações de histórico compacto, agentes livres, contratos e comissão convivem com as da fila multiplayer. Os campos adicionais são opcionais em saves anteriores. |
| `cinema.js` e `styles.css` | A opção de movimento reduzido e os ajustes de apresentação da Fase 05 foram incorporados. |
| Competição e partida | O calendário, as fases de clubes e seleções, e os sistemas de oportunidades e finalizações continuam integrados. A mudança econômica se aplica no encerramento da liga e na virada do ano. |
| Git | O Git conciliou os arquivos sem conflito textual. A revisão verificou os fluxos de venda entre treinadores, passagem de vez, gravação, recuperação e finalização única da rodada. |

## Economia

A revisão anterior pagava um crédito de R$ 1,2 milhão na elite e R$ 700 mil nas demais divisões na virada, separado das receitas da competição. Também multiplicava a verba de premiação pela duração do calendário global, incluindo semanas de copas, seleções e outras ligas. Na amostra de 50 temporadas, os créditos fixos somaram R$ 1,490 bilhão nos 32 clubes ativos. A rubrica de premiações, que inclui ligas e copas, somou R$ 7,261 bilhões.

A correção altera a origem e a distribuição do dinheiro. A premiação passou a contar só as datas da própria liga e a usar parcela comum de 24% da cota por data, mais até 12 pontos percentuais por colocação. O crédito fixo da virada foi retirado. Folha, manutenção, bilheteria, patrocínios, receitas contratadas de TV, empréstimos e demais despesas continuam no orçamento. A carreira iniciada em versão anterior conclui a temporada com o critério de premiação anterior e adota a regra nova no calendário seguinte. Saldos e lançamentos já gravados são preservados.

| Medição | Base 6414270 | Integrado |
|---|---:|---:|
| Partidas em 50 temporadas | 21.981 | 21.823 |
| W.O. | 0 | 0 |
| Caixa líquido mediano ao final da temporada 10 | R$ 43,47 mi | R$ 24,44 mi |
| Caixa líquido mediano ao final da temporada 50 | R$ 273,57 mi | R$ 164,21 mi |
| Caixa líquido mediano final dos clubes que começaram na elite | R$ 423,13 mi | R$ 210,63 mi |
| Caixa líquido mediano final dos clubes que começaram na segunda divisão | R$ 217,69 mi | R$ 137,88 mi |
| Clubes ativos com caixa negativo nos encerramentos anuais | 0 | 0 |
| P95 da rodada no ensaio | 216 ms | 217 ms |
| Pico RSS durante o ensaio | 307 MiB | 337 MiB |

Mesmo universo inicial, seed `management-audit`, 32 clubes ativos do Brasil e da Argentina e um treinador. Os testes rodaram com concorrência parcial de outros ensaios. O caixa final mediano ficou aproximadamente 40% abaixo da base. O saldo ainda cresce, e as observações de solvência se limitam aos encerramentos anuais no banco interno. Na primeira temporada, os clubes que começaram na segunda divisão terminaram com mediana de R$ 3,35 milhões, ante R$ 3,96 milhões na base. A redução de receita atinge os dois níveis. A comparação não estabelece proteção para todo clube, save ou regulamento importado.

## Validação

- Os 89 testes da suíte combinada passaram, incluindo os testes de premiação por calendário doméstico e migração da política econômica.
- Os 15 cenários E2E offline da Fase 05 passaram, com 18 rodadas e 253 decisões gravadas. Nos dois testes de queda, a retomada reproduziu o mesmo tick persistido. A matriz cobre um a dez treinadores, os dois modos de rodada, 1024×768 a 3840×2160, filas, trocas, arraste, encerramento de rodada e recuperação após queda.
- Um E2E separado concluiu uma transferência entre dois treinadores com contraproposta de R$ 175 mil e R$ 20 mil de luvas. Conferiu saldos, salário, multa, bônus, destino do atleta e preservação do turno. Outro reabriu a janela manual com o treinador correto e verificou a pausa ao fechar.
- O ensaio adicional com o Brasfoot Next abriu 49 países e 75 divisões e concluiu uma temporada com 24.539 partidas e zero W.O. O P95 foi de 2.363 ms e o pico RSS foi de 1.096 MiB no processo Node. A medição de uma temporada não substitui a referência de dez temporadas e não isola o desempenho de outras cargas concorrentes.
- A suíte de gestão e armazenamento exercitou os fluxos de mercado, compras, comissão, recuperação, limite de espaço e concorrência. Os cenários offline bloquearam conexões externas.
- A build Windows x64 integra o lançador e o instalador PE32+. O ZIP e os SHA-256 internos foram conferidos. Compilação, abertura nativa em WebView2, atualização local de teste e publicação do artefato de homologação no workflow passaram. Hash do ZIP `5acf5d3688b10bd94434ea4d7071fbc91ac622e005dad95abc0ddce43a0c3743`. [Workflow Windows](https://github.com/Andresilvadev-br/FUT/actions/runs/48339639435)

Reprodução local. O Playwright precisa estar disponível para o audit de multiplayer. `CHROMIUM` permite selecionar um executável local, inclusive em ambiente sem rede.

```sh
BRASFC_ORIGINAL=../BRASFC-original npm test
git worktree add --detach ../integration-baseline 6414270
node tools/audit-management.cjs 50 ../integration-baseline
node tools/audit-management.cjs 50
npm run build
CHROMIUM=/caminho/chromium node tools/audit-multiplayer-matrix.cjs
CHROMIUM=/caminho/chromium node tools/audit-multiplayer.cjs --transfer --coaches 2 --mode same
CHROMIUM=/caminho/chromium node tools/audit-multiplayer.cjs --manual-reload --coaches 1 --mode same
```

## Pendências de lançamento

- Regulamentos completos das competições, estaduais e regionais com amostras válidas, eliminatórias de seleções e homologação do Megapatch 3.0. [Fase 03](PHASE-03-REPORT.md)
- Paridade estatística dos motores completo e rápido nas bandas definidas na Fase 02.2. [Fase 02.2](PHASE-02.2-REPORT.md)
- Uso de memória e P95 com o universo de 49 países e custo de rodar dez partidas completas no mesmo quadro. [Benchmark da Fase 04](PHASE-04-BENCHMARK.md)
- Validação da renderização em monitores de 500 Hz e cobertura E2E de lesões em simultâneo com intervalo. [Fase 05](PHASE-05-REPORT.md)
