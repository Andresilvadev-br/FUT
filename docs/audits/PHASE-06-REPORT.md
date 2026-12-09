# Fase 06 — Premium Interface Experience

Branch `claude/premium-interface`, a partir de `claude/local-multiplayer` (Fase 05, commit `27f3a3b`).

## Resumo

- Nova camada visual em **`src/premium.css`**, carregada depois de `styles.css` e `cinema.css`. Ela só altera a aparência: nenhuma regra muda o que é mostrado, só como é mostrado. Fica separada de `styles.css` para não conflitar com a integração do Codex.
- Auditoria visual automática de **37 telas em 4 resoluções** (1024×600, 1366×768, 1920×1080 e 3840×2160), com capturas antes e depois:
  - **antes:** 29 telas com problema em 1024×600;
  - **depois:** 0 problemas nas 4 resoluções, 0 erros de página e 0 requisições externas.
- **Escala real em 2K/4K:** com escala 100% do Windows, a interface era minúscula e cheia de vazio. Agora é ampliada por igual (1,25× em 2K e 1,75× em 4K), inclusive o arrastar e soltar.
- **Escalação:** o banco e os disponíveis têm o tamanho do conteúdo, e todos os jogadores ficam à vista. O texto do campo não corta mais ("E:100"). O cabeçalho fica numa linha só.
- **Afinidade tática** (pedido do usuário durante a fase, ver abaixo): o conhecimento do treinador vai com ele, o entrosamento do elenco fica no clube, e o bônus calibrado fica em torno de +0,30 ponto por jogo.
- Regressão **82/82**. E2E multiplayer em 3 cenários, todos aprovados, inclusive fechar o jogo à força e retomar.
- As aberturas cinematográficas foram preservadas sem alteração (a evolução delas é a Fase 07).

## Auditoria visual (`tools/audit-screens.cjs`)

O script percorre, sem internet e com o banco interno:

- **Menu e cadastro:** menu principal, saves (vazio e com carreira), banco de dados e patches, criação de carreira (1 e 2 treinadores) e seletor de país e clube.
- **Carreira:** primeiro modal, Elenco (com jogador marcado e ficha), Escalação, tática avançada, Agenda, Competições, Times, Mercado (com jogador), Treino, Base (juniores, peneira, empréstimos), Finanças (resumo, estádio, patrocínio, empréstimos, contratos), História, Opções e Gráficos e animações.
- **Rodada ao vivo:** partida, substituições, intervalo, fim, pós-rodada e classificação depois da rodada.

Em cada tela confere:

- rolagem horizontal da página;
- estouro lateral de barras, painéis e janelas;
- texto cortado em botões;
- elementos fora da tela;
- janelas mais altas que a tela;
- imagens quebradas;
- alvos de clique pequenos.

Para cada resolução, o script guarda os achados num `report-<tamanho>.json`.

### Antes (build da Fase 05)

| Resolução | Telas | Com problema | Principais achados |
|---|---|---|---|
| 1024×600 | 37 | **29** | barra de abas cortada em 317px (27 telas); tabela do Elenco 12–17px além da borda; lado direito da Escalação estourando 21px; botão "Salvar" fora da tela; no seletor de clube, a dica de teclado sobre a divisão |
| 1366×768 | 37 | 0* | |
| 1920×1080 | 37 | 0* | |
| 3840×2160 | 37 | 0* | interface em tamanho de 1080p numa tela 4K: texto minúsculo e metade da tela vazia |

\* "0" quer dizer que o script não detectou nada. A revisão das capturas achou mais problemas:

- banco de reservas esticado com um bloco cinza vazio (2K);
- energia cortada embaixo dos titulares no campo;
- notas sobrepostas no campo das substituições (1024);
- tudo pequeno demais em 4K.

### Depois

| Resolução | Telas | Com problema | Erros de página | Requisições externas |
|---|---|---|---|---|
| 1024×600 | 37 | 0 | 0 | 0 |
| 1366×768 | 37 | 0 | 0 | 0 |
| 1920×1080 | 37 | 0 | 0 | 0 |
| 3840×2160 | 37 | 0 | 0 | 0 |

As comparações lado a lado (antes | depois) ficam em `docs/audits/phase-06/`:

- `1024x600-09-elenco.jpg`
- `1024x600-12-escalacao-campo.jpg`
- `1024x600-05-selecao-pais-clube.jpg`
- `1024x600-32-substituicoes.jpg`
- `1366x768-12-escalacao-campo.jpg`
- `1920x1080-15-competicoes-classificacao.jpg`
- `3840x2160-09-elenco.jpg`
- `3840x2160-12-escalacao-campo.jpg`

O conjunto completo (296 capturas) sai da execução do script (ver "Reproduzir").

## O que mudou na interface (`src/premium.css`)

1. **Tokens:**
   - cantos menores (7px; antes 12–16px);
   - sombras curtas;
   - curva de animação e durações únicas (110 e 180ms);
   - zebra e realce de linha discretos nos dois temas.
2. **Tipografia:**
   - títulos com hierarquia fixa e marca de acento no título da tela;
   - números tabulares em tabelas, placar, relógio e saldo;
   - rótulos de blocos em caixa alta pequena.
3. **Controles:**
   - todo botão afunda 1px no clique;
   - foco visível em botões, abas, seletores e campos;
   - botão principal sem brilho exagerado.
4. **Barra do jogo:**
   - aba ativa sublinhada, no estilo Brasfoot, em vez de um cartão em volta;
   - de 1024 a 1280px, todas as abas cabem: data e mercado empilhados, tema só com ícone e dica própria.
5. **Tabelas e painéis:**
   - zebra discreta;
   - cabeçalho com linha fina;
   - linha marcada com contorno;
   - escudos e etiquetas de posição com cantos menores.
6. **Campo tático:**
   - **arrastar e soltar:**
     - vagas válidas pulsam enquanto se arrasta;
     - a vaga sob o cursor ganha anel amarelo;
     - o fantasma do arrasto tem sombra;
     - a origem fica apagada e em tons de cinza;
   - **Escalação:**
     - banco e disponíveis do tamanho do conteúdo, todos sempre à vista;
     - se faltar altura, a coluna rola com barra visível;
     - camisas menores abaixo de 1180px;
     - quadro de tática compacto em telas baixas;
     - linha "posição · força · energia" inteira no campo.
7. **Partida e substituições:**
   - em telas estreitas, o campo ganha largura e mostra só nome e nota;
   - o banco de reservas cabe inteiro em telas baixas.
8. **Estados vazios e mensagens:**
   - estado vazio com ícone "i" e borda tracejada;
   - aviso com faixa lateral (verde ou vermelha);
   - dica própria (`data-tip`) que aparece rápido e não depende do `title` do navegador.
9. **Movimento:**
   - **na troca de tela:**
     - entrada da página pelo Ultra Motion X, que já existia;
     - linhas de tabela, agenda, cartões e saves em cascata curta (14ms por linha, no máximo 112ms);
   - fundo de janela com fade;
   - aviso deslizando;
   - lampejo de gol na lista ao vivo;
   - **movimento reduzido** (configuração do jogo ou do Windows): tudo desligado, com duração de 1ms.
10. **Resoluções:**
    - regras para 1024×600 (largura e altura);
    - escala da interface em 2K/4K pela variável `--ui-zoom`, com as alturas em `vh` divididas pela mesma escala;
    - com escala do Windows em 150%/200%, o próprio navegador já amplia e essas regras não entram.

## Mudanças compartilhadas em `src/app.js` (para a integração)

Todas pequenas e só de apresentação:

| Onde | Mudança |
|---|---|
| `motionAfterRender()` | Na troca de tela, adiciona `.f6-enter` por 420ms à página nova (cascata de linhas em CSS). Não roda com movimento reduzido. |
| `toolbar()` e `themeToggle()` | `data-tip` no botão do menu e no do tema. |
| `uiZoom()` (novo), `startDrag`, `dragOver`, `ldragStart` e `ldragOver` | O fantasma do arrasto (fora de `#app`) recebe a mesma escala de `--ui-zoom`, e as coordenadas da tela são convertidas para ela. Com escala 1, o comportamento é idêntico ao anterior. |
| `affinityChip()` (novo) e `lineupView()` | Selo "Afinidade X%" no cabeçalho da Escalação. |

Fora do `app.js`: `tools/build.mjs` e `src/index.html` ganharam o marcador `APP_PREMIUM_STYLES` para carregar o novo CSS.

## Afinidade tática (pedido do usuário durante a fase)

O usuário pediu, durante a fase, uma afinidade tática:

- "quanto mais jogar com a tática, mais o treinador tem o conhecimento";
- "a equipe entrosada tem um bônus";
- o conhecimento vai para outro clube, "porém não o entrosamento";
- meta do bônus: **+0,30 ponto por jogo**.

É a única mudança no motor nesta fase. Está isolada e documentada.

**Conhecimento do treinador** (`state.coaches[i].know`):

- formato `{ f: { formação: 0-100 }, s: { estilo: 0-100 } }`;
- cada jogo terminado soma +6 na formação e +5 no estilo, com retorno decrescente perto de 100;
- vai com o treinador para outro clube ou seleção.

**Entrosamento do elenco:**

- usa o que o motor já tinha: minutos dos jogadores na formação (`matchFit`) e coesão do clube;
- fica no clube.

**Afinidade e bônus:**

- afinidade = 60% conhecimento + 40% entrosamento;
- bônus **só para times de treinador humano**, aplicado na preparação da partida (`prepareSide`):
  - execução coletiva, bolas paradas e encaixe das funções mais afinados;
  - até **+3,25 pontos** nos atributos com afinidade máxima.

**Onde mais aparece:**

- **save:** o validador aceita `know` só com valores de 0 a 100;
- **interface:** selo na Escalação, com a dica "conhecimento X% (vai com você) · entrosamento Y% (fica no clube) · bônus +Z".

**Calibração:** mesmos clubes e sementes, afinidade máxima contra afinidade zero, sequências de 14 jogos da Série A fictícia.

| Bônus máximo | Ganho por jogo |
|---|---|
| 1,5 ponto | +0,16 |
| 3 pontos | +0,26 |
| 3,5 pontos | +0,34 (dois conjuntos de 80 sementes) |
| **3,25 pontos (escolhido)** | ~+0,30, interpolado; não foi medido diretamente |

+0,30 por jogo dá cerca de 11 pontos numa temporada de 38 rodadas. É uma ajuda real, mas não garante título.

O conhecimento sozinho, com o entrosamento igual nos dois lados, vale menos: +0,13 por jogo com bônus de 1,5.

**Testes** (`tests/tactic-affinity.test.cjs`, 3 novos):

- o conhecimento cresce e nunca diminui;
- sobrevive ao save;
- vai com o treinador para outro clube;
- o entrosamento recomeça no clube novo;
- o bônus é limitado;
- save com conhecimento inválido é recusado.

## Testes executados

- **Regressão:** `npm test` → **82/82** (79 da Fase 05 + 3 da afinidade).
- **Auditoria de telas:** `node tools/audit-screens.cjs --sizes <tamanho> --shots <pasta>` nas 4 resoluções, com o resultado da tabela "Depois".
- **E2E multiplayer** (`tools/audit-multiplayer.cjs`, offline):

| Cenário | Resultado |
|---|---|
| 4 treinadores, tela dividida, 1366×768 | ok: 3 passagens de vez, 5 intervenções (4 intervalos, 1 cartão vermelho), 11 decisões gravadas, 0 timers ao fechar |
| 2 treinadores, sequencial, 1024×600, com o jogo fechado à força | ok: retomada no mesmo tick (3033), decisões preservadas |
| 3 treinadores, modo misto, 1920×1080, animações ligadas | ok: 2 passagens de vez, 3 intervenções, 7 decisões |

- **Build Windows:** workflow `windows.yml` disparado na branch, sem publicar (`publicar=false`).

## Limitações e pendências

- O `--ui-zoom` usa `zoom` do CSS (Chromium/WebView2). Testado em Chromium 158 headless. Num monitor 4K físico com escala 100%, falta conferir no aparelho de verdade.
- As aberturas cinematográficas, a tela de novidades e as configurações gráficas (`cinema.css`) ficam fora de `#app` e não recebem `--ui-zoom`. Já usam medidas relativas à tela. A revisão delas fica para a Fase 07.
- A afinidade começa em 0% em toda carreira nova (o elenco ainda não jogou junto). Sobe com os jogos.
- O bônus de +3,25 foi interpolado entre as medições de 3 e 3,5. Uma medição direta em 3,25 não foi feita.

## Reproduzir

```bash
node tools/build.mjs
node tools/audit-screens.cjs --sizes 1024x600,1366x768,1920x1080,3840x2160 --shots /tmp/f06
node tools/audit-multiplayer.cjs --coaches 4 --layout dividida --size 1366x768
npm test
```
