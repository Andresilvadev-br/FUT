# Fase 04 — Ultimate Football Management

A implementação parte de `b3d392b` e está no [PR draft #4](https://github.com/Andresilvadev-br/FUT/pull/4). A build de homologação corresponde ao código `31f3e0299784dd56beb320d3bb1b052dde4b4ac4` e mantém a versão de aplicativo 1.0.6 recebida da Fase 03.

## Gestão entregue

| Área | Base auditada | Evolução |
|---|---|---|
| Mercado | Busca e fichas, ofertas aleatórias ao treinador, negociações entre humanos, compra da CPU e empréstimos simples. | Observação persistente por clube, janelas por país no calendário do jogo, livres, pré-contratos, opções de compra, salário negociado levado até a confirmação entre humanos, e negócios entre clubes da CPU. |
| Contratos | Contratos anuais, renovação automática e manual, salários e saída por vencimento. | Negociação de salário, luvas, bônus por partida, multa executável, rescisão com compensação e promessa de minutos com insatisfação observável. Livres mantêm identidade após saírem. |
| Economia | TV, patrocínio, bilheteria, premiações, salários, estádio, base e empréstimos bancários. | Projeção de caixa com receitas recorrentes e parcelas, colateral excluindo atletas recebidos por empréstimo, e limites de caixa e folha para as compras da CPU. |
| Base e evolução | Peneira, investimento, potencial, promoção, reposição e aposentadoria. | Nacionalidade do clube para juniores e reposições geradas, progressão anual com minutos, estatísticas de gols e assistências arquivadas, recorde sazonal e contagem de lesões. |
| Comissão e treinador | Preparação via treino, diretoria, reputação, vagas, demissões e finanças. | Níveis de departamento médico e preparação física com despesa de folha separada e impacto entre partidas. As telas de Mercado, Finanças, Base e Treino são as entradas dos fluxos novos. |
| Mundo e saves | Índices de calendário e revisões de save com cópia de recuperação. | TV fixa deixa de recalcular audiência, preparação evita recriar estruturas táticas vazias, energia saturada deixa de calcular atributos desnecessários, cadastro de atleta e seleção se atualiza após mudança de elenco, a leitura só carrega o backup em caso de falha no save atual e os resultados rápidos arquivam as linhas individuais em formato compacto e reversível. |

Versões anteriores preservam a janela livre até o fim da temporada em andamento. A temporada seguinte adota as janelas da Fase 04. Negócios de clube revalidam jogador, destinatário, vaga, prazo e dinheiro na execução. A recuperação do save mantém o backup anterior e o teste de concorrência confirma o bloqueio de revisões obsoletas.

## Evidências

A revisão da build passou em 81 testes e no E2E offline de gestão e multiplayer. A série econômica controlada concluiu 50 temporadas. No Brasfoot Next 2027.15, as dez temporadas reuniram 49 países, 75 divisões e 244.669 partidas, sem W.O. ou colisões de calendário. A série longa usou a implementação de gestão anterior à compactação. A build final repetiu uma temporada com os mesmos 49 países. A compactação reduziu 18,5% do JSON da amostra de resultados rápidos, mantendo a leitura de todas as linhas individuais. O P95 mundial da build ficou acima da base na comparação de uma temporada.

## Cobertura e pendências

- Janelas do jogo são frações da temporada, com configurações para Brasil, Argentina e Inglaterra e perfil genérico para os demais. As datas oficiais e as exceções de inscrição permanecem fora desta homologação.
- Observação registra alvos e usa os filtros da busca. A análise por departamento de scouting, agentes, bônus condicionais de conquista e um histórico individual completo por clube ainda têm cobertura parcial.
- A economia ainda acumula caixa no longo prazo. O clube mediano do cenário interno termina décadas de simulação com caixa muito acima da folha. O ensaio não comprova sustentabilidade para todos os estratos do banco real.
- O perfil mundial sobreviveu com o mesmo tamanho de catálogo e ainda exige memória expressiva. O limite é detalhado no benchmark.
- A equivalência estatística dos motores e a homologação dos regulamentos internacionais, estaduais e regionais permanecem requisitos de lançamento. [Fase 02.2](PHASE-02.2-REPORT.md) · [Fase 03](PHASE-03-REPORT.md)

[Economia](PHASE-04-ECONOMY.md) · [Benchmark](PHASE-04-BENCHMARK.md) · [Testes](PHASE-04-TESTS.md)
