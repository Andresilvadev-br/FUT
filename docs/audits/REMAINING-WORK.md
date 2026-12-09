# Trabalho restante · Fase 01

| Prioridade | Pendência | Situação |
| --- | --- | --- |
| P1 | Revisão independente da persistência, economia, premiações e atualização | A fase permanece aberta até essa revisão. |
| P1 | Homologar em Windows 10 e 11 com instalação real, atalhos, fechamento forçado e dados de uma carreira antiga | A compilação cruzada confirma os binários. O teste hospedado cobre o lançador em uma imagem Windows, e a matriz de versões e hardware segue pendente. |
| P1 | Recuperação em fechamento abrupto durante a atualização do lançador e instalação concorrente | Os arquivos baixados são validados antes da troca e a falha de gravação da versão tenta restaurar a página anterior. A interrupção do processo no meio de uma troca de vários arquivos e a abertura simultânea de lançadores precisam de teste real. |
| P2 | Validar package oficial completo do Brasfoot Next e cada regulamento com bancos reais legalmente disponíveis | Os fixtures ZIP cobriram base, patch e entradas malformadas. A auditoria usou o banco incluído na maior parte da simulação. |
| P2 | Tratar ligas e copas fora das regras simplificadas atuais | Estaduais e regionais saíram da interface da base integrada por falta de dados completos. Classificação continental, Mundial, grupos e playoffs têm regras próprias do projeto e precisam de homologação por país. |
| P2 | Homologar alternância em todos os contextos de partida | A suíte cobre 1 a 10 treinadores no motor. O E2E cobriu dois treinadores, dois modos de rodada e recarga. Confrontos de seleções e 3 a 10 painéis ainda pedem sessão de interface dedicada. |
| P2 | Medir frame pacing, CPU, GPU e RAM em Windows e monitores de 120 a 500 Hz | O teste headless confirma funcionamento. A medição com quadros exibidos depende de hardware real. |
| P2 | Verificar armazenamento do navegador sem IndexedDB e sem Web Locks em duas janelas | A proteção padrão de concorrência usa IndexedDB. No fallback, revisões são verificadas e Web Locks serializa o acesso quando disponível. A ausência de ambas as APIs limita o isolamento entre janelas. |
| P3 | Adaptador para o Megapatch 3.0 e bancos legados do Brasfoot | O importador existente entende o formato ZIP aberto do Brasfoot Next. O formato do Megapatch exige adaptador próprio. |
| P3 | Implementar desinstalador registrado, editor de banco, narração e regras de prorrogação | Recursos ausentes ou parciais na base. O fluxo de mata-mata auditado resolve o empate por pênaltis. |

O formato de save de carreira permanece em schema 1. O envelope de armazenamento tem revisão própria. Um fechamento forçado no navegador pode perder o progresso desde a última gravação confirmada. Os ajustes confirmados e as rodadas concluídas são gravados antes de a interface indicar sucesso.

A tag oficial `v1.0.2` aponta para o commit base `6363901`. Uma publicação oficial das mudanças requer uma versão nova para manter a versão e os executáveis associados ao mesmo commit. [Release v1.0.2](https://github.com/Andresilvadev-br/FUT/releases/tag/v1.0.2)
