# Fase 02 · Operation Football Intelligence

**Estado** — implementação em homologação. A equivalência estatística dos motores continua aberta. A aprovação depende de auditoria independente.

## Base e entrega

A Fase 02 parte de `830b04cfb93e29761d624eb73b6d6c6c211e81f9`, a revisão da Fase 01 com a suíte de regressão e a validação Windows concluídas. Os [resultados da Fase 01](https://github.com/Andresilvadev-br/FUT/actions/runs/48199736567) e o [PR da Fase 01](https://github.com/Andresilvadev-br/FUT/pull/1) registram essa base. A branch `codex/football-intelligence` tem a branch da Fase 01 como ancestral e como destino do [PR 2](https://github.com/Andresilvadev-br/FUT/pull/2).

A build Windows x64 de homologação corresponde a `1f0022fc84ca4bb7b25fc38d7a38902400b7368e`. O manifesto contém o commit, o canal e os hashes dos componentes. O SHA-256 do ZIP entregue é `c2c88767daf769cae554523e22c51473817d5bd3e7c2c85d8dea4ceb3b0e6064`. O canal de homologação usa perfil local próprio e atualização pública desativada.

## Mudanças integradas

| Área | Implementação |
|---|---|
| Simulação completa | Mantém o motor original. Refina ocupação de espaços, apoio dos volantes, pressão, linha de impedimento, desgaste, finalização, disciplina e erros na própria área. Os gols saem de decisões e disputas resolvidas durante a partida. |
| Simulação rápida | Usa titulares, construção, marcação, finalização, goleiro, velocidade, desgaste e plano tático. Cada gol é resolvido em uma finalização. Entrega eventos e estatísticas além do placar. |
| Treinadores | Consideram escalação, calendário, tendências públicas, posição na disputa e placar agregado. Usam os sete perfis do motor original. |
| Atletas | Diferencia decisões, compostura, concentração, experiência, carga, confiança, função, entrosamento e adaptação. Condição reduzida e retorno clínico entram na escolha dos titulares e nas ações. |
| Regulamento | UEFA, Mundial de Clubes e Copa do Mundo usam prorrogação quando a partida é decisiva e termina empatada no agregado. A fase ou a competição pode configurar a regra. A disputa usa os atletas elegíveis ao fim do jogo. |
| Interface e saves | Exibe instruções avançadas na Escalação e nos ajustes ao vivo. Mantém o arraste entre posições da grade e o fluxo offline de treinadores locais. Os logs novos indicam a revisão do motor. |
| Desempenho | Linha de impedimento usa duas máximas em percurso único, e a leitura do painel ao vivo é reutilizada dentro do mesmo tick. O temporizador avança a simulação em ticks inteiros independentes do Ultra Motion X. |

A extensão é ativada por partida. Uma rodada antiga já em andamento é reconstruída com o motor e as regras originais até o encerramento. A rodada seguinte usa a revisão atual. Os campos novos de atleta e tática são opcionais nos saves anteriores. Também foi corrigida a perda do elenco de seleções que usam uma propriedade derivada de jogadores.

## Limites registrados

- Em elencos médios comparáveis, a média ficou em 2,68 gols no completo e 3,18 no rápido. Em campo neutro, a combinação posse com 4-3-3 venceu 57,0% no completo e 32,1% no rápido, com os adversários da amostra. Na liga controlada, os motores apontaram o mesmo líder em 1 de 8 edições. A paridade por tática e por campeonato permanece em aberto.
- O modelo rápido trabalha em blocos de 15 minutos. Territorialidade, impedimentos, rebotes, gols anulados e erros individuais aparecem com granularidade de lance no completo. O rápido usa eventos agregados e ainda representa com menos detalhe substituições, o segundo amarelo e mudanças individuais.
- A prorrogação respeita as regras configuradas. A auditoria dos regulamentos de todas as copas do patch continua em aberto.
- Clássicos locais usam a cidade do clube e entram no contexto decisivo. A pressão da torcida é representada indiretamente pelo mando e pela compostura. As amostras de desempenho e de lesão ainda são insuficientes para certificar todas as ligas.
- O P95 de uma rodada passou de 188 para 296 ms, e o RSS amostrado da carreira passou de 296 para 405 MiB. A CPU média do motor completo caiu de 161,26 para 134,57 ms por partida no ensaio isolado.
- A rodada visual foi exercitada com dois treinadores. O teste automatizado do domínio cobre uma carreira com cada quantidade de um a dez. A validação visual simultânea com dez treinadores fica pendente.

## Evidências

- [Motor e desempenho](ENGINE-BENCHMARK.md)
- [Calibração e referências](STATISTICAL-CALIBRATION.md)
- [IA tática e controles](TACTICAL-INTELLIGENCE.md)
- [Testes, reprodução e build](PHASE-02-TESTS.md)
