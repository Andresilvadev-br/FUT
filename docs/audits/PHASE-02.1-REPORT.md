# Fase 02.1 · Operation Equilibrium

## Revisões e integração

A base de comparação é a Fase 02 em `3f24fb3`. A integração no PR existente inclui a ponta do Claude `1bf5b8e` e seus cinco commits anteriores desde `6363901`. Conferi as três áreas em conflito, escalação e rodada ao vivo, motor de carreira e estilos. O histórico de merge mantém os dois pais. [PR #2](https://github.com/Andresilvadev-br/FUT/pull/2)

| Área do Claude | Integração |
|---|---|
| Mercado | Mantidos os filtros de faixa de overall e os ajustes de frequência de propostas. |
| Escalação | MC e MEI contam como posições secundárias na nova revisão. A escolha em campo vazio reaproveita as vagas predefinidas. |
| Partida ao vivo | Nota dos atletas, vagas livres e controles avançados coexistem. A movimentação da grade aguarda a confirmação da gravação. |
| Interface e versão | Mantidos o ajuste de rolagem do elenco, o contraste do retrato do técnico, o changelog e os metadados 1.0.3 da branch integrada. |

## Simulação e desempenho

O motor completo preserva os lances, posicionamento e decisões por segundo. O rápido mantém a simulação em blocos. Ambos passam a usar leitura de elenco por setor, termos de vantagem, interações de pressão, largura e condição e a mesma função de resolução de uma finalização. O completo estima a oportunidade pela geometria do lance. O rápido aproxima a geração de chances e amostra bloqueios, chutes no alvo e gols condicionados à qualidade. Nenhuma regra usa o placar final ou o campeão como entrada.

O primeiro lote ainda apresentou excesso de finalizações no rápido. Na segunda calibração, a taxa inicial de oportunidades por time e bloco passou a 2,04 no Brasil, 1,76 na Inglaterra, 1,82 na Alemanha e 1,96 na referência neutra. Essa taxa entra antes de amostrar bloqueios, acertos e gols. Rodadas já iniciadas com a projeção anterior preservam as respectivas regras.

O efeito de posse dependia também do desenho em campo. No ensaio espelhado com elencos equivalentes da revisão de base, mudar apenas o estilo para posse produziu 4,7 pontos percentuais de diferença entre os motores. Mudar apenas a formação para 4-3-3 produziu 4,1 pontos. A combinação produziu 17,8 pontos, com intervalo de confiança nominal de 95% de 12,5 a 23,0 pontos. O recorte original de 57% contra 32,1% misturava adversários e perfis específicos. No código, o completo dá peso às rotas de progressão e à posição de recepção, enquanto o rápido antigo resumia a tática coletiva em um ajuste estreito de eficiência. A interação entre espaço pelos lados e circulação curta passou a entrar no modelo compartilhado. Passes em profundidade no completo também passaram a considerar a possibilidade de interceptação ao longo do trajeto.

O perfil de CPU apontou repetição do encaixe atleta–posição, movimentação e marcação. O otimizador ainda faz a atribuição húngara, reutilizando vetores para vagas da mesma posição. A compatibilidade de função fica em cache apenas para atributos imutáveis. Os perfis do elenco acompanham a vida do objeto do atleta. Nas partidas rápidas, o fechamento conserva condições de entrada e guarda os cobradores elegíveis apenas quando há empate no agregado. A marcação descarta candidatos fora do alcance antes de calcular distância e preserva a ordem de desempate.

## Regressões e cobertura

A busca por uma lista separada da Fase 01.1 no repositório e no histórico do PR não retornou itens. Os testes reavaliaram as pendências registradas da Fase 01 aplicáveis ao motor, aos saves e à interface. [Pendências da Fase 01](REMAINING-WORK.md)

| Pendência da base | Situação nesta revisão |
|---|---|
| Prorrogação e decisões | Regra de competição, disputa por elegíveis e decisões gravadas são exercitadas pela suíte. |
| Compatibilidade de saves | As 12 referências do motor original permanecem idênticas. Um save em andamento da Fase 02.0 é reproduzido com as regras antigas. A rodada seguinte usa a revisão nova. Também foi verificada a reprodução de uma rodada iniciada com a primeira projeção da Fase 02.1. |
| Multiplayer offline | O domínio exercita de um a dez treinadores. O navegador abriu dez painéis em modo simultâneo e dez entradas no sequencial, sem requisições externas. Com dois treinadores, verificou o ciclo completo, inclusive mudança para vaga livre, recarga e consolidação da rodada. |
| Armazenamento indisponível | O navegador abriu o menu e exibiu a falha de armazenamento sem exceção. A matriz de duas janelas sem IndexedDB e sem Web Locks permanece pendente. |
| Importação e regulamentos | Os fixtures de base e patch permanecem na suíte. A carreira com todos os países do catálogo verifica seus calendários e classificações. Bancos externos e todos os regulamentos oficiais ainda dependem de validação específica. |
| Windows e hardware | A automação cobre lançador, atualização, migração e fallback na imagem Windows hospedada. Instalação real com fechamento forçado, diferentes PCs e frame pacing dependem de máquina de homologação. |
| Funcionalidade que exige escopo próprio | Adaptador Megapatch, editor de banco, desinstalador registrado e narração permanecem na lista da fase anterior. |

## Build

Versão de homologação Windows x64 do commit `891fc88f53bd3b5224dc294aaee35bcff4c96aa3`. O ZIP contém lançador, instalador, página offline e manifesto. Perfil local separado e atualização pública desativada. A suíte, o teste nativo e o empacotamento de homologação passaram no GitHub Actions. SHA-256 do ZIP `e377a1e7a13159a35f887f705de753fd5df7130d2abc9c71c6bcd2ecd2de264d`. [Execução Windows](https://github.com/Andresilvadev-br/FUT/actions/runs/48273411623)

## Resultados

- **64 testes passaram**, incluindo determinismo, saves das duas revisões anteriores e o movimento de atletas por vaga. O Chromium offline registrou 11 resultados na rodada de dois treinadores, três decisões gravadas e zero requisições externas.
- **100.000 partidas por revisão**, com 8.000 completas e 92.000 rápidas. A maior diferença de gols passou de 0,57 para 0,14 por partida no lote amplo. A maior diferença de taxa de vitória passou de 8,7 para 8,1 pontos percentuais no lote amplo.
- A combinação posse com 4-3-3 passou de 17,8 [12,5, 23,0] para 15,6 [9,9, 21,3] pontos percentuais de diferença no ensaio espelhado. O intervalo permite avaliar a meta de 5 pontos.
- **200 temporadas controladas por revisão** com distribuição de pontos e posições. No teste de carreira, foram 50 temporadas, 21.176 partidas e zero W.O. Todos os dez países também rodaram juntos por três temporadas.
- No ensaio sequencial de cinco temporadas, o P95 de relógio caiu de 228 para 170 ms, e o RSS de 330 para 271 MiB. No ensaio instrumentado, a CPU P95 por rodada caiu de 423 para 300 ms. Em 50 temporadas, o P95 de relógio foi 511 ms e o RSS chegou a 351 MiB. A referência da Fase 01 foi 188 ms e 296 MiB.

A meta de 0,15 gol foi alcançada pela estimativa pontual do lote amplo. Os ensaios isolados ainda mostram desvios acima das duas metas. A equivalência entre os motores e a validação de custo nas máquinas de homologação seguem abertas. Os dois relatórios apresentam as amostras, intervalos e resultados por cenário e por fator. O P95 de 511 ms da corrida longa foi medido enquanto os ensaios estatísticos rodavam no mesmo ambiente.

- [Calibração estatística](STATISTICAL-CALIBRATION.md)
- [Benchmark e perfis](ENGINE-BENCHMARK.md)

Reprodução da interface offline em dois e em dez treinadores

```bash
npm run build
CHROMIUM=/caminho/chromium node tools/audit-browser.cjs
CHROMIUM=/caminho/chromium node tools/audit-browser.cjs --ten
```
