# BRASFC Online — redesenho da interface e auditoria visual

Escopo: **somente o modo online** (PC e celular). A carreira local, a tela inicial do PC, os saves, o banco de dados,
as regras de negócio e o motor de simulação não foram alterados. Todas as regras novas de CSS ficam presas a
`.world-game` (carreira online), `.og-shell` (central online) ou às janelas abertas dentro delas.

## O que mudou no redesenho

| Área | Antes | Depois |
|---|---|---|
| Navegação no celular | Faixa rolável com 13 botões, cortada nas bordas | Barra fixa com 5 áreas: **Central, Equipe, Jogar, Mercado, Mais**. "Jogar" pisca quando há algo a fazer; "Mais" abre uma folha com o resto |
| Navegação no celular deitado | Faixa no rodapé | Trilho lateral de 72px |
| Navegação no PC | Lista longa sem grupos | Menu lateral em grupos (Clube, Equipe, Competições, Gestão), recolhível (64px) e lembrado entre sessões |
| Equipe (celular) | Quatro telas soltas | Abas fixas Elenco / Escalação / CT / Base no topo |
| Central do Clube | Atalhos repetidos e relógio vazio | Próxima partida com a ação certa (Estou pronto, Escalar, Assistir), "Para resolver" com linhas clicáveis, coluna de diretoria, clima e treinadores |
| Partidas | Título "Agenda", sem estado vazio | Título "Partidas", destaque do próximo jogo ou aviso quando não há jogo |
| Mercado (celular) | Tabela espremida com valores cortados | Cartão de 4 linhas: posição/nome/força · clube/idade · valor e salário/G-A · observação |
| Escalação (celular) | Campo de predefinição cortado e lista vazia sem aviso | Predefinições em bloco próprio e aviso quando todos já estão no time ou no banco |
| Times (celular) | Faixa de clubes cortando o último | Seletor "Clube" ao lado de País e Divisão |
| Central online | "Excluir" colado ao "Jogar" | "Excluir" no canto oposto (a exclusão ainda pede confirmação em tela própria) |
| Textos longos | Reticências em nomes de clubes, jogadores, treinadores e rótulos | O texto quebra linha: o nome inteiro aparece sempre |
| Letra miúda | Rótulos de 8 a 9,5px no celular | Mínimo de 10,5px nos rótulos do online |

Também entram neste pacote, a pedido durante o trabalho: venda imediata no online (o vendedor recebe 80% do
valor na hora), tela de administração da liga, verbas por temporada e histórico de partidas mais prático.

## Auditoria permanente: `npm run audit:online`

Arquivos: `tools/audit-online/audit.mjs` e `tools/audit-online/server.mjs`.

1. Gera `dist/BRASFC-V2.html` e sobe o **servidor de verdade localmente** (Miniflare, o mesmo dos testes de
   `server/`). Nada é enviado à produção.
2. Cria duas contas e uma liga real, escolhe os clubes e **joga uma rodada**, para existirem resultados, súmula e
   histórico.
3. Em cada tamanho de tela abre: central online, Central do Clube, Elenco (com a ficha do jogador e a venda
   imediata), Escalação, Partidas e a súmula, Competições, Times, Mercado (filtros, lista e ficha), CT, Base,
   Finanças, Ranking, História, Estádio, a folha "Mais" e a tela de entrada sem sessão.
4. Em cada tela reprova:
   - rolagem lateral da página;
   - texto ou botão fora da tela, fora de áreas que rolam de propósito;
   - **texto cortado**: reticências ativas, `overflow` escondido com conteúdo maior que a caixa, ou `line-clamp`
     cortando;
   - letra menor que 10px;
   - erro de JavaScript.

   Conta como aviso, não como falha: alvo de toque menor que 44px no celular e letra entre 10 e 11px.
5. **Dados extremos:** em 5 tamanhos o estado que o navegador recebe é trocado por casos-limite:
   - nomes enormes (clube de 64 letras, jogador de 54, treinador de 52);
   - caixa de R$ 9,8 bilhões, caixa negativo e salários de 98 milhões;
   - um jogador suspenso, um lesionado e um pendurado.
6. **Interações:**
   - cada destino do menu abre a tela certa e marca o item ativo;
   - a folha "Mais" abre, leva a Finanças e fecha;
   - as abas da Equipe trocam de tela;
   - o menu do PC recolhe e continua recolhido depois de recarregar;
   - o mercado lista jogadores.
7. Sai com código 1 se houver qualquer falha. Capturas, `resultado.json` e `RELATORIO.md` (matriz de cobertura)
   ficam em `out/auditoria-online/<data>/`. A pasta `out/` não vai para o git.

`npm run audit:online -- --quick` roda só 5 tamanhos. `AUDIT_DEVICES=cel-320x568,pc-1440x900` escolhe os
tamanhos. `AUDIT_PORT` muda a porta do servidor local, que por padrão é 8799.

Pré-requisito: as dependências de `server/` instaladas (`cd server && npm ci`).

### Tamanhos cobertos

| Grupo | Tamanhos |
|---|---|
| Celular em pé | 320×568, 360×640, 375×667, 390×844, 412×915, 430×932 |
| Celular deitado | 568×320, 667×375, 844×390, 932×430 |
| Tablet | 768×1024, 820×1180, 1024×768, 1180×820 |
| PC | 1280×720, 1366×768, 1440×900, 1920×1080, 2560×1440 |
| Dados extremos | 320×568, 390×844, 844×390, 768×1024, 1440×900 |

## Resultado

Matriz final (`out/auditoria-online/2026-12-22T01-17-25/`): **0 falhas**.
- **480 capturas** de tela: 19 tamanhos e 5 com dados extremos.
- **208 de 208 interações** aprovadas.
- **0 erros de JavaScript.**
- Restam 700 avisos, que não reprovam: alvos de toque menores que 44px (cabeçalhos de ordenação, níveis da base)
  e letras entre 10 e 11px.

### Como o resultado chegou a zero

O próprio comando apontou o que corrigir, em rodadas sucessivas:

| Rodada | Falhas | Principais achados |
|---|---|---|
| 1ª (2 tamanhos + extremos) | 32 | Nome do clube no cabeçalho, nomes no elenco e no gramado, pódio do ranking, artilheiros, CT e História com reticências; teste da folha "Mais" errado |
| 2ª | 6 | Ranking e nome no elenco do PC; reunião da diretoria reabrindo depois de recarregar |
| Matriz completa | 5 | Rótulos das verbas em Finanças e dica da Escalação no tablet deitado |
| Regra de letra mínima | 78 | No celular o online usa fonte base de 14px: rótulos em `rem` ficavam com 8 a 9,8px |
| 320px | 10 → 0 | Nomes no gramado, nível da base, cabeçalho do ranking, "Aproveitamento" fora da caixa, gol contra cortado na súmula |
| Matriz completa | 57 → 5 → 16 → 0 | Rótulos de Finanças, Ranking e Base; uma rodada sorteou um jogador suspenso: etiqueta "Suspenso" miúda no gramado e vazando a tela no elenco deitado. Desde então os dados extremos sempre incluem um suspenso, um lesionado e um pendurado |

Nenhuma correção esconde conteúdo. Não foram usados `display:none`, escala, fonte menor ou reticências para
"passar" na auditoria. Onde havia reticências, o texto passou a quebrar linha.

## Antes e depois

As capturas comparativas (celular 390×844 e PC 1440×900: Central do Clube, Mercado, Elenco, Partidas, Escalação,
Times e central online) ficam em `out/auditoria-online/antes-depois/`. As capturas do "antes" foram feitas no
mesmo servidor local, antes do redesenho.

## Limites conhecidos

- Só o Chromium foi testado (Playwright). Safari/WebKit e Firefox não foram testados.
- O teste de toque é emulado (Playwright com `hasTouch`), não feito em aparelho físico.
- Os avisos (alvos de toque menores que 44px, como cabeçalhos de ordenação da tabela e níveis da base, e letras
  entre 10 e 11px) estão listados em `resultado.json`. Eles não reprovam a auditoria.
- A partida ao vivo (UltraPitch e tela clássica) não entra na varredura, porque depende do relógio da rodada. Ela
  é coberta pelos testes de partida já existentes.
