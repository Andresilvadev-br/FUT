# Testes da Fase 02

## Reprodução

Execute a partir da raiz, com Node 24 e Python 3. O valor de `BRASFC_ORIGINAL` aponta para o repositório de origem na revisão `b5cda9155a2acc795d19a58dd54b7937251e75c7`.

```bash
npm ci
BRASFC_ORIGINAL=/caminho/BRASFC npm test
npm run build
CHROMIUM=/caminho/chromium node tools/audit-browser.cjs
node tools/calibrate-football.cjs . 2400 97600 7
node tools/audit-stress.cjs 50
```

O ensaio pareado da revisão anterior extrai os mesmos arquivos de entrada com `git archive 830b04c src`, reaproveita o script atual e passa a pasta extraída no primeiro argumento de `calibrate-football.cjs`.

## Cobertura

A suíte passou com 62 de 62 testes, incluindo os 55 da Fase 01 e os sete novos. A execução de calibração concluiu 100.000 partidas para cada revisão. A carreira de estresse concluiu 50 temporadas, 21.334 partidas e 400 mudanças de divisão na Fase 02, com zero W.O.

| Teste | Evidência |
|---|---|
| Regressão da Fase 01 | Calendários, rodadas, transferências, treino, importação, falta de espaço, revisões de save e encerramento atômico. A suíte também preserva as mesmas 12 partidas de referência do BRASFC original, evento por evento. |
| Formação, descanso e preparo | A pré-escalação da CPU produz pelo menos cinco desenhos na base de 32 clubes e verifica redução de condição de atletas sobrecarregados ou em retorno. |
| Informação e isolamento | O plano da CPU fica idêntico quando muda a instrução prévia privada do humano. Aplicar uma ordem ao humano preserva as instruções do time oposto. Uma função para atleta do adversário é rejeitada. |
| Estratégias e força | Confrontos espelhados cobrem os sete perfis (4.200 partidas rápidas). O teste obriga todos os perfis a perder parte dos jogos e limita a taxa de vitória máxima no recorte. Outros 1.800 jogos verificam favoritismo, existência de zebras, hierarquia das estatísticas e determinismo. |
| Lesões, expulsões e suspensões | Cobertura de indisponibilidade, recuperação, suspensão por competição e geração de eventos no rápido. O ensaio contínuo também percorre janelas congestionadas e rodadas com liga e copa. |
| Prorrogação e disputa | Partida comum termina em 90 minutos. A partida empatada no agregado habilita os dois tempos extras com intervalo, relógio e aplicação de função. A disputa limita e alterna cobradores conforme elegibilidade e reproduz o resultado com a mesma semente. |
| Local de um a dez | Cada quantidade é exercitada no teste de turnos, com serialização durante a rodada, validação de cada partida única e rejeição de consolidação duplicada. O confronto humano direto permanece na suíte. |
| Simultâneo, sequencial e retomada | Chromium offline abriu dois treinadores em ligas distintas, passou de tela dividida para modo sequencial, gravou formação e linha defensiva no intervalo antes de recarregar e concluiu a rodada com 11 resultados. Depois gravou compactação na tela de escalação. |
| Interface offline | 26 segundos no ensaio Chromium, zero requisições externas e zero exceções de página. Verificado em 1280×720, 1024×600 e 1920×1080. |
| Save legado | Rodada original foi retomada com regras originais. Rodadas novas registram a revisão de simulação. Os fixtures em execução são deriváveis dos dados do save, e as decisões são reaplicadas nos ticks gravados. |
| Paridade entre motores | O lote de partidas e os testes de domínio encontraram diferenças de eficiência entre formações. Os valores aparecem na [calibração](STATISTICAL-CALIBRATION.md). |

## Windows

Lançador e instalador são executáveis PE32+ x86-64. O pacote de homologação foi empacotado com `BRASFC_HOMOLOGATION=1`, e a integridade do ZIP, manifesto e arquivos foi conferida com SHA-256. A [primeira execução Windows no GitHub](https://github.com/Andresilvadev-br/FUT/actions/runs/48204550940) aprovou os testes do motor e a integridade do pacote. O teste do lançador baixou a release pública 1.0.3 ao iniciar a variante que deveria abrir a versão embutida e falhou. O workflow foi corrigido para usar a variante com atualização em localhost nessas verificações. O ZIP entregue usa o canal de homologação com atualização pública desativada.

A auditoria independente deve repetir os cenários com mais elencos e combinações táticas. O teste visual cobriu dois treinadores, enquanto um a dez foi validado no domínio. O pacote ainda precisa ser exercitado nas máquinas de homologação.

Na [segunda execução](https://github.com/Andresilvadev-br/FUT/actions/runs/48205019210), abrir offline e atualizar o HTML a partir do servidor local passou. O arquivo antigo do executável continuou presente na reabertura. O binário baixado ainda apontava para a release pública. O candidato foi trocado por uma variante com o mesmo servidor localhost e hash próprio, mantendo a verificação de troca e limpeza.

Na [terceira execução](https://github.com/Andresilvadev-br/FUT/actions/runs/48205582947), passaram a suíte de motor, a verificação dos binários e o teste nativo de lançamento, atualização, limpeza do executável anterior, migração do perfil Edge e fallback. Os commits entre a build entregue e essa execução alteram exclusivamente o workflow de teste.
