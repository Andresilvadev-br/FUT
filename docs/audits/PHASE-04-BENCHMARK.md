# Desempenho da Fase 04

## Universo real

O ensaio usa os ZIPs Brasfoot Next 2027.15 do commit de dados `0e8cd437`, seed `world-football-03`, 49 países ativos, 75 divisões, 1.315 clubes, 37.318 atletas iniciais e dez treinadores. A build preserva todos os clubes e elencos da amostra. O pico de 1.516 MiB da Fase 03 é a referência histórica de dez temporadas. A base exata `b3d392b` também foi rodada nesta sessão.

| Medição | Temporadas | Partidas | W.O. | P95 | Pico RSS |
|---|---:|---:|---:|---:|---:|
| Fase 03, estresse de referência | 10 | 244.667 | 0 | 2.510 ms | 1.516 MiB |
| Base exata da Fase 04, ZIP local | 1 | 24.539 | 0 | 2.878 ms | 1.070 MiB |
| Gestão antes do histórico compacto, ZIP local | 1 | 24.539 | 0 | 3.194 ms | 1.181 MiB |
| Gestão antes do histórico compacto, série longa | 10 | 244.669 | 0 | 2.782 ms | 1.481 MiB |
| Build final com histórico compacto, ZIP local | 1 | 24.539 | 0 | 3.236 ms | 1.053 MiB |

A execução de uma temporada na base exata levou 105,8 segundos e iniciou com 38,93 MiB de estado serializado. A implementação inicia com 38,96 MiB. As medições são de processo Node e incluem importação, partidas, imagens e histórico residente. Picos de processos com coleta de lixo em momentos diferentes variam. A build final consumiu 17 MiB menos de pico que a base de uma temporada, mas levou 120,9 segundos e apresentou P95 cerca de 12% maior. A sobreposição com testes e o experimento de dez temporadas impede atribuir a diferença de tempo ou de RSS unicamente ao código. A série longa levou 13 min 43 s, com validação das divisões, copas, saves e agenda em cada temporada. Essa série antecede a compactação de histórico e os últimos ajustes de interface e comissão técnica. O ensaio da build final repetiu uma temporada e a virada com a compactação ativa. A interface WebView2 tem custo adicional.

## Banco interno, 50 temporadas

Seed `management-audit`, Brasil e Argentina, 32 clubes ativos e um treinador. As execuções foram feitas na mesma sessão, com sobreposição parcial entre testes.

| Código | Partidas | W.O. | P95 da rodada | Pico RSS | Tempo |
|---|---:|---:|---:|---:|---:|
| Base b3d392b | 21.578 | 0 | 235 ms | 306 MiB | 195,4 s |
| Gestão anterior à compactação | 21.981 | 0 | 200 ms | 300 MiB | 168,3 s |
| Build final | 21.981 | 0 | 165 ms | 314 MiB | 157,8 s |

## Causas investigadas

- `tvIncome` percorria a folha de toda a divisão ao calcular até um contrato de TV de valor fixo. O caminho fixo e o contrato longo usam apenas a cota. A audiência segue variável no pay-per-view.
- `prepareState` produzia um conjunto de atletas para cada clube, embora muitos clubes da CPU não guardassem escalação manual. O conjunto passou a ser construído quando existe algo para validar.
- Recuperação acima de 92 satura em 100 mesmo com a pior combinação de resistência e reabilitação. A atualização testa o limite antes de recuperar o perfil completo.
- O financeiro evita copiar o mesmo extrato a cada lançamento. A seleção reutiliza índice por semana e invalida-o quando um atleta muda de elenco.
- A leitura IndexedDB começa pela revisão atual. Na falha, lê atual e backup numa nova transação para assegurar uma visão coerente. A validação anterior à gravação continua na transação. Os escudos locais usam decodificação assíncrona, sem alterar o PNG.
- Resultados por jogador, imagens originais e histórico seguem armazenados integralmente. O formato de histórico de partidas rápidas conserva cinco campos por atleta com o mesmo ID e lê o mapa antigo quando ele existe.

A medição do benchmark se limita aos cenários indicados. A Fase 04 não recalibra o motor de jogos. [Perfil e referência da Fase 03](PHASE-03-TESTS.md)

## Tamanho do histórico de partidas

Em cinco rodadas com o banco real, 2.695 partidas rápidas preservaram 63.778 linhas individuais. A soma do JSON dos resultados caiu de 10.953.593 para 8.923.477 bytes (18,5%) ao comparar os mesmos resultados nas duas representações. O teste conserva ID, minutos, condição, gols, assistências e nota e valida a reabertura. Essa medição cobre somente os resultados rápidos.

Reprodução local com `node tools/audit-history.cjs ../world-next-pack 5`.
