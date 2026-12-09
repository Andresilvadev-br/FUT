# Fase 03 — World Football Universe

A Fase 03 iniciou em `d1393fc` e está em homologação no [PR draft #3](https://github.com/Andresilvadev-br/FUT/pull/3). A revisão de referência dos binários é `0295fe61baad5719aea9c53019cb7817b73fd078`. Ela contém a revisão 1.0.5 do Claude, com a retomada de partidas do motor `v2-football-5`, e a revisão 1.0.6 `14c6350`, com escudos e nomes nos cartões dos treinadores e a formação na prancheta de abertura.

## Entrega

- O banco real Brasfoot Next 2027.15 abriu offline uma carreira com 49 países, 75 divisões e 1.315 clubes jogáveis. A configuração mantém as capacidades das divisões e permite escolher qualquer clube das divisões ativas depois de selecionar os países.
- A repescagem aplica duas movimentações distintas. A troca entre divisões acontece quando o desafiante vence e o titular é mantido quando vence. Os dois resultados preservam as vagas.
- O catálogo conserva identidades, estádios com capacidade informada, camisas alternativas e base. Clubes que excedem as vagas da liga continuam disponíveis no catálogo. A reposição mínima na virada de temporada aceita promover um goleiro quando o elenco real importado já excede o teto normal de contratação.
- Fases e edições versionadas cobrem a repescagem alemã, os playoffs da Championship 2026/27, a Recopa e a Copa do Mundo adaptada com até 48 seleções.
- O histórico guarda campeão, tabela final, acessos, rebaixamentos, ordem de elegibilidade continental e recordes sazonais de pontos e gols. A interface exibe a tabela e os movimentos da divisão em que o clube consultado jogou. Registros antigos de campeões continuam legíveis.
- O motor indexa jogos por semana e competição e reutiliza os índices durante a temporada. A montagem interrompe partidas duplicadas na mesma rodada antes da simulação. Os compromissos de clube e seleção ocupam as trilhas de calendário existentes, com uma trilha própria para a Recopa.

## Resultados de homologação

A suíte integrada passou em 73 testes. O banco interno completou 50 temporadas consecutivas no cenário Brasil e Argentina e dez com os dez países ativos, com zero W.O. nos dois ensaios. O banco real completou dez temporadas com os 49 países ativos e 244.667 partidas, com zero W.O. e sem choques de agenda. A série mundial usou a revisão anterior ao chaveamento da Championship. A build final passou no cenário real de uma temporada com 24.539 partidas e no E2E offline de dez treinadores em dez países, incluindo os modos simultâneo e sequencial. A memória alcançou 1.516 MiB na série longa, um limite prático para PCs com pouca RAM.

## Relatórios

- [Matriz de países, divisões e competições](PHASE-03-MATRIX.md)
- [Regulamentos, fontes e limites](PHASE-03-REGULATIONS.md)
- [Compatibilidade de bancos e importação offline](PHASE-03-DATABASE-COMPATIBILITY.md)
- [Testes, desempenho, integridade e build](PHASE-03-TESTS.md)

## Homologação restante

A cobertura das competições é parcial. Regras oficiais de classificação, acesso, formação de chaves e calendários das principais copas continuam pendentes, assim como estaduais e regionais com listas incompletas, Conference League, eliminatórias de seleções e conversão validada do Megapatch 3.0. As competições adaptadas preservam a jogabilidade enquanto essas regras são homologadas.

A equivalência estatística dos dois motores continua como bloqueio pré-lançamento. O último ensaio independente da Fase 02.2 registrou máximos de 13,8 pontos percentuais em vitórias e 0,36 gol por partida. A Fase 03 mantém a versão do motor recebida da integração e não inicia outra calibração. [Homologação do motor na Fase 02.2](PHASE-02.2-REPORT.md)
