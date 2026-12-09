# Inventário de bugs da Fase 01

P0 indica risco imediato de perda de dados ou de distribuição comprometida. P1 indica quebra de um fluxo principal. P2 indica comportamento incorreto com alternativa de uso. P3 indica documentação ou acabamento.

| Gravidade | Causa encontrada | Tratamento e verificação |
| --- | --- | --- |
| P0 | A interface anunciava várias ações antes da gravação. A falha deixava a carreira alterada em memória. | Ações persistentes esperam a transação. Validação, versão anterior e rollback restauram o estado confirmado. Teste de quota e falha de transação no navegador. |
| P0 | A publicação aceitava um arquivo existente com o nome esperado. O baixador aceitava um prefixo ou tamanho plausível. | Conferência da tag, commit e bytes de cada arquivo na publicação. O lançador verifica SHA-256 no pacote da versão específica antes de instalar. A CI inclui o cenário de divergência. |
| P1 | Saves com referências incompletas podiam chegar à renderização e à simulação. | Validação antes do carregamento e da gravação com testes de entradas malformadas, recuperação e formato futuro. |
| P1 | Escritas de duas janelas usavam índices locais antigos. Cliques rápidos confirmavam estado em transição. | Revisões por carreira, índice transacional e bloqueio durante ações. A segunda escrita recebe erro de revisão. Exercitado em testes de concorrência e no navegador. |
| P1 | Um elenco reduzido travava o motor completo ou entrava no rápido com menos de onze. | Ambos os motores exigem onze jogadores distintos. A rodada registra W.O. e mantém o calendário em andamento. |
| P1 | Reabrir uma rodada usava um único relógio global. Mais de um intervalo podia ser consumido no mesmo quadro. | O save registra o andamento individual e a janela aberta. Testes de retomada determinística e reabertura no meio do jogo. |
| P1 | Encerrar de novo a última rodada usava o mesmo ano e semana. | O motor rejeita fechamento em temporada concluída. Testado com 1 a 10 treinadores, incluindo recarga entre turnos. |
| P1 | Posição detalhada ausente acionava recursão no fallback da interface. | Fallback direto para o setor do jogador. O save antigo recebe posição detalhada na migração. |
| P1 | Calendários de copa por intervalo da primeira versão perderam seu próximo jogo na migração para datas. | Converte intervalos em datas. Save do commit `0603177` passou pela migração e disputou oito partidas de copa. |
| P1 | Venda podia deixar um goleiro só. Taxas de empréstimo e termos de contrato fora da faixa podiam alterar o estado. | Cobertura mínima compartilhada e validação antes da movimentação. Testes de elenco, valores inválidos e duplicação de transação. |
| P2 | Ratings de liga e copa podiam usar os mesmos jogadores na disputa de pênaltis. Recuperação semanal neutralizava o desgaste do modelo rápido. | Escalação e força por partida, recuperação por carga e condição inicial ajustada em partidas próximas na mesma semana. Teste de liga e copa com suspensão independente. |
| P2 | A agenda só mostrava o jogo de copa da semana atual. | As fases já sorteadas incluem futuros jogos confirmados. Fases sem confronto definido mantêm o calendário da competição. |
| P2 | O leitor de ZIP aceitava entradas estruturalmente divergentes e o mesmo caminho com arquivos diferentes. | Restrições de diretório, limites de recursos e verificação de duplicidade. Testes de arquivo truncado e CSV inválido. |
| P2 | A abertura do HTML consultava atualizações mesmo sem interação. O loop da cena podia deixar um quadro marcado após ser encerrado. | Consulta manual no HTML, pausa da rodada com janela oculta e cancelamento do quadro pendente. E2E offline observou zero requisições externas. |
| P2 | O cache de rodadas por liga mantinha referências a carreiras anteriores. | Cache por carreira em um WeakMap. A agenda continua se atualizando ao trocar de temporada ou de save. |
| P2 | A abertura saía antes do mínimo de sete segundos no perfil Premium. | A transição automática começa depois de sete segundos. As novidades aparecem uma vez por versão. |
| P2 | Restrições de armazenamento podiam abortar a abertura do HTML antes do menu. | O menu permite acessar as demais opções e informa a falha local ao tentar ler as carreiras. |
| P2 | Atletas muito acima da idade prevista podiam sobreviver com sucessivos adiamentos ou empréstimo. | A aposentadoria de veteranos tem teto ao fim da temporada. O teste de estresse observou idade máxima de 38 anos após as viradas de ano. |
| P3 | Números de treinadores e modo de janela divergiam do código no inventário anterior de paridade. | A tabela de paridade registra o limite verificado de dez, WebView2, fallback e a retirada de estaduais e regionais da interface. |

A diversidade da IA já existia na base da versão 1.0.2. A suíte cobre pelo menos cinco perfis e quatro formações diferentes na carreira de teste. Os casos anteriores de primeira rodada e alternância passaram no conjunto original. A falha reproduzida nesta fase surgia quando uma gravação falhava durante a troca de turno.
