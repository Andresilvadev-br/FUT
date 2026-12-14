# Downloads próprios do BRASFC V2

A landing page usa /download/BRASFC-V2-Setup.exe, /download/BRASFC-V2.exe e /download/BRASFC-V2.apk. O Worker entrega os bytes do arquivo, com Content-Disposition attachment. Sem R2 configurado, a origem continua sendo a última release do GitHub, mas o navegador não recebe redirecionamento.

## Cópia no R2 (desligada)

O workflow "Sincronizar downloads do site" (`.github/workflows/site-downloads.yml`) foi removido: os downloads saem direto da última release do GitHub, por streaming do Worker. O Worker ainda aceita o binding BRASFC_DOWNLOADS; para religar a cópia, recupere o workflow no histórico do git e siga os passos abaixo.

### Como era ativada

1. Na Cloudflare, crie um bucket R2 privado chamado brasfc-downloads (não é necessário publicar o bucket).
2. No projeto Pages do BRASFC, em Settings > Bindings, adicione um binding R2 com nome BRASFC_DOWNLOADS apontando para esse bucket; configure o ambiente de produção e redeploy.
3. Crie credenciais de API R2 com permissão de leitura e escrita de objetos restrita ao bucket. No GitHub, Settings > Secrets and variables > Actions, adicione R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY e R2_ACCOUNT_ID. Não coloque os valores no código.
4. Após integrar a branch, execute manualmente o workflow "Sincronizar downloads do site" para popular a última versão existente. Ele também roda ao término do workflow de build/publicação, em releases publicadas e periodicamente como contingência.
5. Confirme o manifesto latest.json no bucket. Teste os links do site com GET e HEAD, confira status 200, ausência de Location, nome do arquivo, tamanho e SHA256 comparado com o publicado no GitHub. Se a versão não tiver APK, o endpoint deve informar indisponibilidade.

O workflow valida SHA256, grava arquivos em releases/<tag>/ e atualiza latest.json somente depois de concluir os uploads. O Worker usa o último manifesto completo; se a cópia não estiver disponível, faz streaming da origem. Não configurar expiração automática para objetos da versão ativa. Remover versões antigas do R2 conforme necessário para controlar armazenamento.

O contador existente continua mostrando downloads **no GitHub**; downloads servidos diretamente pelo R2 não fazem parte dele, e a primeira sincronização de uma release também pode contar como download no GitHub. Não o apresentar como total de downloads do site. O atualizador interno do jogo e as releases do GitHub não são alterados.
