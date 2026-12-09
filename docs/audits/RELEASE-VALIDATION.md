# Validação pré-lançamento do núcleo integrado

A build de homologação corresponde a `e48f28aa1e80b1dac8a12ec46938199d1c160fd6` na branch `codex/integrated-core`. A referência anterior é `15d09c8`. O [checkpoint de integração](INTEGRATION-REPORT.md) contém o histórico das cinco fases e o ensaio econômico comparativo.

A [auditoria de posições](ROSTER-POSITIONS.md) cobre a revisão posterior do importador, da grade tática e das penalidades de encaixe.

## Regulamento e integridade

- A Série B de 2026 usa a edição `CBF-2026/serie-b` em novos calendários com duas divisões brasileiras de 20 clubes e a configuração de pontos corridos compatível. São 380 jogos, dois acessos diretos e dois acessos por playoff. Os confrontos são 3º × 6º e 4º × 5º, em ida e volta. O 3º e o 4º decidem em casa e avançam quando o agregado termina empatado. A tabela usa confronto direto em empate duplo, cartões e sorteio com a semente da carreira. O saldo de amarelos zera no início do playoff e as suspensões são mantidas. [REC CBF, arts. 11–14](https://stcbfsiteprdimgbrs.blob.core.windows.net/img-site/cdn/REC_Brasileiro_Serie_B_2026_85d55b9f72.pdf#page=9)
- A carreira guarda o regulamento, os emparelhamentos, a disciplina e o placar da ida. O cenário de regressão reabriu o save após a primeira mão e testou a classificação tanto pelo empate no agregado quanto por vitória da equipe de pior campanha. Foram preservados os 20 clubes de cada divisão após a virada.
- A revisão `v2-football-6` retira o bônus de atributos concedido ao lado humano contra a CPU. Escalações e decisões táticas continuam sendo aplicadas pela rota normal. Uma rodada interrompida na revisão 5 ainda reproduz o resultado, incluindo os eventos, no SHA-256 obtido de `15d09c8`. A campanha volta a usar a revisão atual ao iniciar uma nova rodada.
- O rápido registra a condição em campo ao montar as estatísticas de quem realmente atuou. A lista de elegíveis para uma disputa de pênaltis só é materializada quando o confronto exige o desempate. O completo monta os pares de marcação diretamente no laço. Os hashes dos resultados completos coincidiram nas cinco repetições pareadas do microbenchmark de CPU.

## Cobertura automatizada

- **90 de 90 testes da suíte**, incluindo migração e recuperação de saves, conflitos de gravação, determinismo, mercado, calendários e as 12 referências evento a evento do motor original.
- **50 temporadas do banco interno** com Brasil e Argentina, semente `foundation-stress`. Foram 21.524 jogos, dos quais 1.009 no completo e 20.515 no rápido. Nenhum W.O. e 400 mudanças de divisão. O ensaio verificou os tamanhos das tabelas, a contagem de jogos por liga, a integridade dos saves e a composição dos elencos a cada temporada.
- **15 de 15 cenários de navegador**, com um a dez treinadores, confrontos entre humanos, rodada dividida e sequencial, intervalo, substituições, táticas, 17 rodadas acompanhadas, 247 decisões gravadas e dois reinícios após encerramento forçado. Um teste adicional importou 24 ZIPs do Brasfoot Next com a rede desativada e confirmou na interface as duas posições de acesso direto, quatro de playoff e quatro de rebaixamento. A negociação entre humanos fechou com contraproposta de R$ 175.000 e luvas de R$ 20.000, preservando o turno e a contabilização. Um teste independente retomou a partida pausada manualmente com o treinador correto habilitado para editar.

- **10 temporadas com os 49 países ativos**, Brasfoot Next 2027.15 no commit de dados `0e8cd437110adfa79252732a0e6f2f300dab6ac0`. A carreira iniciou com 75 ligas, 1.315 clubes, 37.318 profissionais, 244 clubes de reserva fora das ligas e dez treinadores. De 2026 a 2035 foram 244.673 partidas, sem W.O. ou choque de calendário. O ensaio verificou as 75 divisões, a conclusão das copas e a validação dos saves em cada virada. O pico amostrado foi 1.554 MiB e o P95 ficou em 3.680 ms sob carga concorrente.

## Pendências de lançamento

Na simulação rápida, as posses são amostradas por lado em blocos e os corredores usam perfis agregados. No completo, a corrida altera quem chega à bola, a movimentação posiciona opções de passe e a pressão pode encerrar uma posse antes que o mesmo ataque seja registrado. A fórmula de finalização é compartilhada. A criação de oportunidades ainda traduz ganho de território em volume de chutes de forma diferente. O passo arquitetural é testar uma política compartilhada de progressão e perda de posse por zona e estado de transição, com posições observadas no completo e estados agregados no rápido. A aceitação depende dos intervalos de confiança nos ensaios controlados e do custo por rodada no universo integral.

A matriz de regulamentos mantém pendentes as edições oficiais da Série A, Série C, fases de liga da UEFA, eliminatórias de seleções e a cobertura de estaduais, regionais e demais copas. O banco de referência tem 24 clubes cadastrados na terceira divisão brasileira. Aplicar ali outra topologia exige validar a lista de participantes, as vagas e as transições de acesso. O [relatório de regulamentos](PHASE-03-REGULATIONS.md) registra as demais limitações e as fontes.

O pico mundial precisa continuar sendo medido em carreiras longas. RSS inclui heap, memória externa e capacidade que o runtime mantém reservada. Reduções de alocação no ciclo de jogo precisam de comparação em carga equivalente antes de serem atribuídas à gravação, importação, marcação ou coleta de lixo.

## Compilação Windows

Os lançadores local e instalável são PE32+ x64. O ZIP de homologação passou por verificação de integridade ZIP e SHA-256. O workflow recompilou o mesmo commit, reexecutou a suíte, conferiu o manifesto e testou o lançador e a atualização em `windows-latest`. O job de homologação passou e o job de publicação oficial foi ignorado. SHA-256 do ZIP entregue `6c2870d4aadc8bfe39a3fcedbe544f2bc12ab3f0263f85599ddeed6afdc666b4`. [Execução no GitHub Actions](https://github.com/Andresilvadev-br/FUT/actions/runs/48342905132)

## Verificação geral dos modelos

Lote com seed `20261214`, oito cenários de força, mando e perfis, 1.600 jogos completos e 81.600 rápidos. As médias abaixo são por partida, exceto as proporções de resultados e a posse. As amostras incluem elencos equivalentes e vantagens de 8 ou 16 pontos para cada mando.

| Métrica | Completo | Rápido |
|---|---:|---:|
| Gols | 3,195 | 3,333 |
| Vitórias em casa | 38,75% | 40,03% |
| Empates | 20,69% | 19,36% |
| Vitórias fora | 40,56% | 40,62% |
| Finalizações | 26,681 | 24,323 |
| Finalizações no alvo | 10,215 | 9,780 |
| xG | 3,089 | 3,476 |
| Posse do mandante | 50,304% | 50,025% |
| Faltas | 27,855 | 23,537 |
| Escanteios | 12,429 | 12,503 |
| Amarelos | 5,478 | 4,410 |
| Vermelhos | 0,249 | 0,199 |
| Pênaltis | 0,099 | 0,219 |
| Lesões em partida | 0,434 | 0,329 |

O desvio médio de 0,138 gol por jogo agregado convive com 0,652 gol entre equipes fortes equivalentes e 0,389 quando o mandante tem 16 pontos a mais. A paridade de 0,15 deve ser verificada por cenário, incluindo o intervalo de confiança. O ensaio amplo também mostrou diferenças de xG, faltas, amarelos e pênaltis que ainda importam para a carreira.

```sh
node tools/calibrate-football.cjs . 1600 81600 3 20261214
node tools/audit-equilibrium.cjs . focus 5 1 '' 20261213
node tools/audit-equilibrium.cjs . league 4 1 '' 20261215
node tools/audit-stress.cjs 50 internal . --cpu
node tools/audit-world.cjs ../world-next-pack 10 --zip
```

## Paridade por estratégia

A amostra independente usou a seed `20261213`, 12 elencos-base equivalentes, campo neutro, IA tática desligada e 600 pares espelhados por cenário. O teste de velocidade adiciona 18 pontos ao atributo do lado observado, preserva a escalação e limita o atributo a 99. As diferenças são completo menos rápido. O intervalo é de 95% por pares de seed, condicionado aos elencos avaliados.

| Cenário | Vitórias no completo | Vitórias no rápido | Diferença em p.p. (IC 95%) | Diferença em gols/jogo (IC 95%) |
|---|---:|---:|---|---|
| 3-4-3 | 49,17% | 38,25% | +10,92 [7,45; 14,39] | −0,490 [−0,654; −0,326] |
| 4-3-3 | 46,17% | 39,42% | +6,75 [3,16; 10,34] | −0,207 [−0,369; −0,044] |
| 4-2-3-1 | 36,92% | 38,67% | −1,75 [−4,27; 0,77] | −0,123 [−0,327; 0,080] |
| Posse | 38,50% | 30,42% | +8,08 [4,22; 11,94] | −0,052 [−0,201; 0,096] |
| Posse + 4-3-3 | 47,50% | 28,92% | +18,58 [14,88; 22,29] | +0,128 [−0,020; 0,275] |
| Pressão | 32,58% | 32,17% | +0,42 [−3,37; 4,20] | +0,401 [0,256; 0,546] |
| Velocidade | 61,50% | 41,83% | +19,67 [15,96; 23,37] | −0,099 [−0,267; 0,069] |

O lote teve 1.200 partidas por modelo em cada cenário. Somado ao ensaio geral, foram 100.000 partidas na revisão atual, 10.000 completas e 90.000 rápidas. Os dois lotes usaram seeds distintas. Em 4-2-3-1 e pressão, o intervalo de vitórias coube dentro de ±5 p.p. Nenhum cenário teve os dois intervalos contidos simultaneamente nos limites de aceitação. A pressão mostrou diferença no volume final de gols mesmo com vitória equilibrada.

## Ligas controladas

Foram simuladas 200 ligas de quatro clubes em ida e volta, 2.400 partidas adicionais por modelo na seed `20261215`. As táticas variaram entre ligas e foram mantidas iguais entre modelos em cada confronto. Os dois motores representam a hierarquia de força, com maior dispersão de pontos e mais títulos do elenco mais forte no completo. Em 96 das 200 ligas, os campeões coincidiram.

| Nível do elenco | Pontos médios no completo | Pontos médios no rápido | Títulos no completo | Títulos no rápido |
|---|---:|---:|---:|---:|
| 60 | 3,325 | 4,635 | 4 | 7 |
| 64 | 7,010 | 7,145 | 16 | 16 |
| 68 | 10,135 | 9,365 | 47 | 56 |
| 72 | 13,085 | 12,240 | 133 | 121 |

Os percentis 10, 50 e 90 de pontos por clube foram 2, 8 e 15 no completo e 3, 8 e 14 no rápido. A referência `15d09c8` repetiu as 83.200 partidas do lote geral com a mesma seed. Resultados, contagens e estatísticas agregadas coincidiram, com diferenças de até 0,00000000008 na soma bruta de xG atribuíveis à ordem da soma nos workers. A remoção do bônus afeta a rota da carreira que adicionava atributos a um treinador humano. O lote controlado chama diretamente a simulação com os mesmos elencos nos dois commits.

## Economia em 50 temporadas

A repetição de `node tools/audit-management.cjs 50 .` usou a mesma seed `management-audit` do checkpoint. A contabilidade implantada na integração continua em uso. A revisão atual teve 21.725 partidas, zero W.O., 5.435 aposentadorias acumuladas e 941 profissionais ativos no fim do ensaio.

| Resultado ao fim de 50 temporadas | Antes da correção financeira | Checkpoint integrado | Revisão atual |
|---|---:|---:|---:|
| Mediana de caixa líquido, todos os clubes | R$ 273.569.395 | R$ 164.213.051 | R$ 162.046.798 |
| Mediana de caixa líquido, clubes da 2ª divisão inicial | R$ 217.687.982 | R$ 137.881.170 | R$ 152.431.716 |
| Clubes com caixa negativo no fechamento | 0 | 0 | 0 |
| Salário mediano | R$ 16.500 | R$ 16.400 | R$ 17.200 |

A mediana atual de caixa é 40,8% menor que a referência anterior à correção financeira e começou em R$ 8.170.000. Nenhum dos 50 fechamentos da revisão atual apresentou clubes com caixa negativo. O caixa ainda cresce ao longo do cenário. O ensaio é restrito ao catálogo interno de Brasil e Argentina.
