# BRASFC World Online · Arquitetura (Fase 01)

Status: **Fases 01 e 02 prontas e publicadas na API** (o jogo com a tela de conta ainda não saiu em release) na branch `claude/brasfc-world-online`. Nada foi publicado, não há merge na `main` e não há release.

## 1. Princípios

- **Servidor com a autoridade.** O cliente envia intenções (escalação, oferta, voto de velocidade). Quem simula, valida e grava é o servidor. Nenhum resultado vem do cliente.
- **O motor do jogo, sem reescrever.** O servidor roda os mesmos `src/motor-brasfc.js`, `src/engine.js` e `src/saves.js` do jogo. `server/scripts/bundle-engine.mjs` só junta os arquivos e troca o `require` de Node, que não existe nos Workers. Nenhuma linha do motor muda. O teste `server/test/engine.test.mjs` prova que, com a mesma semente, o servidor (workerd) e o jogo (Node) chegam ao mesmo resultado.
- **A interface atual continua.** As telas do BRASFC passam a ler o estado vindo do servidor. Não existe outro jogo.

## 2. Infraestrutura (Cloudflare)

| Peça | Uso |
|---|---|
| Worker `brasfc-world` | API HTTP, login e perfis (Fase 01) |
| D1 `brasfc-world` | Contas, perfis, sessões, tickets de login, auditoria e limites de tentativas |
| R2 `brasfc-world-media` | Fotos e banners de perfil |
| R2 (Fase 02) | Saves na nuvem e histórico das carreiras online |
| Durable Object por carreira (Fase 03+) | Estado vivo da carreira, sala, WebSocket, Alarms das rodadas agendadas |
| Pages | Site e PWA (já existe) |

## 3. Viabilidade medida (números reais, não estimativas)

Carreira criada com o banco completo do Brasfoot Next: 49 países e 1315 clubes no catálogo.

| Cenário | Estado | Memória (V8) | Rodada (todos os jogos) |
|---|---|---|---|
| Banco padrão pequeno | 0,37 MB | baixa | 13–240 ms |
| Brasil, banco completo (264 clubes, 7593 jogadores) | 9,3 MB JSON, 4,9 MB gzip | 30 MB carregado; 47 MB após 10 rodadas | 160–1230 ms (Node) |
| 8 países (BRA, ARG, POR, ENG, ESP, ITA, GER, FRA; 641 clubes; 8892 jogos) | 22,7 MB | 74 MB carregado; **131 MB** após 10 rodadas | 340–3090 ms (Node) |

O mesmo motor, rodando sem mudanças dentro do **workerd** (o runtime real dos Workers, via Miniflare):

| Cenário | Ler o estado | Rodadas |
|---|---|---|
| Brasil | 91 ms | 526 / 170 / 215 ms |
| 8 países | 245 ms | 2011 / 1026 / 945 ms |

Bundle do servidor: 633 KiB, 165 KiB comprimido. O limite é 10 MB no plano pago.

### Conclusões

1. **O plano gratuito não serve.** Ele permite 10 ms de CPU por requisição, e uma rodada leva de centenas de ms a segundos. É obrigatório o **Workers Paid** (US$ 5/mês), com até 5 min de CPU por requisição e Durable Objects com SQLite.
2. **A memória é o risco real.** Um Durable Object tem 128 MB por isolate. Carreiras de 1 a ~3 países cabem com folga. A de 8 países passa de 128 MB porque `state.results` cresce de 0 para 5,8 MB em 10 rodadas e os clubes acumulam histórico.
   - **Mitigação planejada (Fase 03):** ao fim de cada rodada, os resultados antigos vão para o R2 e saem do estado em memória. O motor não muda; o servidor arquiva antes de salvar. A interface busca o histórico sob demanda.
   - **Plano B:** carreiras gigantes (muitos países) rodam num Cloudflare Container com mais memória, mantendo o Durable Object como coordenador. Só se a Fase 03 medir que o arquivamento não basta.
   - **Até lá, o servidor limita** o tamanho das carreiras online (países e treinadores) a valores medidos. Não presumimos que caibam.
3. **A CPU é aceitável.** A rodada agendada roda num Alarm do Durable Object, sem ninguém online. Jogo ao vivo (Ultra Pitch Online) simula e transmite os eventos; os clientes só desenham.

## 4. Contas: usuário e senha (padrão) e Google (opcional)

### Usuário e senha (ativo)

- **Criar conta:** `POST /v1/auth/register {username, displayName, password, device}`. A conta e o perfil nascem juntos, já com a sessão do aparelho.
- **Regras da senha:**
  - pelo menos 8 caracteres;
  - uma letra maiúscula;
  - um número;
  - um caractere especial;
  - no máximo 128 caracteres;
  - não pode conter o nome de usuário.
- **Armazenamento:** a senha nunca é guardada. O servidor guarda só o PBKDF2-SHA256 dela, com 100 mil iterações (o máximo aceito pelo runtime dos Workers) e um sal aleatório por conta. A comparação é feita em tempo constante.
- **Entrar:** `POST /v1/auth/login`. Senha errada e usuário inexistente dão a mesma resposta, no mesmo tempo, para não revelar quem tem conta. Há limite de tentativas por IP e também por usuário, então trocar de IP não ajuda a adivinhar.
- **Esqueci a senha:** não há e-mail, então na criação da conta o jogador recebe um **código de recuperação**, mostrado uma única vez (16 caracteres, cerca de 80 bits). Com `POST /v1/auth/recover`:
  - a senha é trocada;
  - todos os aparelhos são desconectados;
  - um código novo é gerado.
- **Trocar a senha:** `PUT /v1/me/password` exige a senha atual e desconecta os outros aparelhos.
- **Novo código de recuperação:** `POST /v1/me/recovery-code` exige a senha.
- **Excluir a conta:** apaga senha, código, perfil e imagens, e libera o nome de usuário.

### Login com Google (pronto, desligado)

Fica ativo quando `GOOGLE_CLIENT_IDS` é preenchido. `GET /v1/auth/methods` diz ao jogo quais formas de entrar estão ligadas.


- A identidade é o `sub` do Google: um `sub` corresponde a uma conta BRASFC em qualquer aparelho. O e-mail é guardado só se o Google o confirmou, e nunca aparece em perfis.
- O servidor verifica o ID token sem bibliotecas (`server/src/google.js`):
  - assinatura RS256 com as chaves públicas do Google, em cache pelo `max-age`;
  - emissor;
  - `aud` entre os client IDs do BRASFC;
  - validade e formato do `sub`.

### Por que o login abre o navegador no Windows e no Android

O Google bloqueia login OAuth dentro de WebView embutido ("disallowed_useragent"). O exe (WebView2) e o APK (WebView) são WebViews, por isso usam um **ticket de login**, no mesmo espírito do PKCE:

1. O app gera um segredo aleatório (`verifier`) e envia só o SHA-256 dele: `POST /v1/auth/link {challenge, device}` devolve `{ticket, loginUrl}`.
2. O app abre `loginUrl` no **navegador do sistema**. A página `/entrar` usa o botão oficial do Google (Google Identity Services) e envia o ID token para `/v1/auth/link/complete`.
3. O app consulta `POST /v1/auth/link/claim {ticket, verifier}` até ficar pronto. Só quem tem o segredo recebe a sessão, e só uma vez. O ticket vale 10 minutos.

Quem só vê a URL (por exemplo, no histórico do navegador) não consegue resgatar a sessão. No site e no PWA o botão do Google roda direto na página: `POST /v1/auth/google`.

### Sessões

- Uma sessão por aparelho:
  - token de acesso de 1 h;
  - token de renovação de 60 dias, trocado a cada uso.
- O banco guarda só os SHA-256 dos tokens.
- **Reutilizar** um token de renovação antigo indica cópia: a sessão inteira é revogada e o evento vai para a auditoria.
- O jogador vê e remove os aparelhos conectados (`/v1/auth/devices`).
- Autenticação só por cabeçalho `Authorization: Bearer`, sem cookies, o que elimina CSRF. CORS só responde às origens do jogo (`ALLOWED_ORIGINS`).
- Limite de tentativas por IP em login, tickets e renovação.

## 5. Perfil

- **Nome de usuário:** `^[a-z0-9_]{3,20}$`, único sem diferenciar maiúsculas. Nomes de sistema e prefixos `admin_`, `mod_` e `brasfc_` são reservados.
- **Campos:** nome de exibição (2–32), bio (até 280, sem caracteres invisíveis nem de inversão de texto), clube favorito, nacionalidade (ISO alfa-3).
- **Foto (≤512 KB, ≤1024 px) e banner (≤1,5 MB, ≤2400 px):** o tipo é conferido pelos bytes (PNG, JPEG ou WebP), nunca pelo nome do arquivo. SVG e HTML são recusados. As imagens são servidas com `nosniff` e CSP `default-src 'none'`. Trocar a foto apaga a anterior.
- **Exclusão de conta (`DELETE /v1/me`):** apaga perfil, imagens, sessões e e-mail, e libera o nome de usuário. A conta fica marcada como excluída para o mesmo Google não herdar históricos.

## 6. API da Fase 01

| Método | Rota | Autenticação |
|---|---|---|
| GET | `/v1/health` | — |
| POST | `/v1/auth/register`, `/v1/auth/login`, `/v1/auth/recover` | — |
| GET | `/v1/auth/methods` | — |
| PUT, POST | `/v1/me/password`, `/v1/me/recovery-code` | Bearer |
| POST | `/v1/auth/google` (se ligado) | — |
| POST | `/v1/auth/link`, `/v1/auth/link/complete`, `/v1/auth/link/claim` | — |
| GET | `/entrar?ticket=` (página de login) | — |
| POST | `/v1/auth/refresh` | — |
| POST | `/v1/auth/logout` | Bearer |
| GET, DELETE | `/v1/auth/devices`, `/v1/auth/devices/:id` | Bearer |
| GET, DELETE | `/v1/me` | Bearer |
| PUT | `/v1/me/profile`, `/v1/me/avatar`, `/v1/me/banner` | Bearer |
| GET | `/v1/usernames/:nome`, `/v1/profiles/:nome`, `/v1/media/:chave` | — |

Erros têm sempre a forma `{error: "codigo_estavel", message: "texto em português"}`, sem detalhes internos.

## 7. Testes (`cd server && npm test`)

O Worker real roda no workerd com D1 e R2 locais. Só a borda do Google é simulada: um par RSA gerado no teste assina ID tokens no formato do Google, e o JWKS é servido por `outboundService`. Os 19 testes cobrem:

- regras da senha, criação de conta, nome único, resposta igual para usuário inexistente, limite de tentativas por usuário e por IP, recuperação por código, troca de senha;
- conta única por `sub` do Google e vários aparelhos;
- tokens falsos, adulterados, de outro app, vencidos ou de outro emissor;
- rotação e reuso de token de renovação;
- logout e remoção de aparelho, inclusive a tentativa de remover aparelho de outra conta;
- o fluxo completo de ticket (segredo errado, ticket sequestrado, resgate único, vencimento);
- limite de tentativas, CORS, 401, 404, 405 e 415;
- perfis, unicidade e nomes reservados;
- upload com bytes falsos, SVG, tamanho e dimensão;
- exclusão de conta;
- o motor oficial no workerd com o mesmo resultado do jogo.

## 8. Custos (preços públicos da Cloudflare em 2025; confira a página de preços antes de contratar)

| Item | Incluso no Workers Paid (US$ 5/mês) | Excedente |
|---|---|---|
| Requisições Workers | 10 milhões/mês | US$ 0,30 por milhão |
| CPU Workers | 30 milhões de ms/mês | US$ 0,02 por milhão de ms |
| Durable Objects | 1 milhão de requisições e 400 mil GB-s | US$ 0,15 por milhão de requisições; US$ 12,50 por milhão de GB-s |
| D1 | 25 bilhões de linhas lidas, 50 milhões escritas, 5 GB | US$ 0,001 por milhão lidas; US$ 1,00 por milhão escritas |
| R2 | 10 GB, 1 milhão de operações A, 10 milhões de B | US$ 0,015 por GB/mês; sem custo de saída |

### Estimativa para uma carreira online ativa

- O Durable Object é cobrado por tempo ativo × 128 MB.
- Rodada agendada: cerca de 3 s de simulação mais gravação.
- Rodada ao vivo (Ultra Pitch Online): cerca de 15 min de transmissão.
- Com 1 rodada ao vivo por dia, isso dá cerca de 900 s × 0,125 GB ≈ 113 GB-s/dia ≈ **3,4 mil GB-s/mês**.
- Os 400 mil GB-s inclusos cobrem cerca de **115 carreiras** assim. Depois, cada carreira adicional custa cerca de US$ 0,04/mês.
- Saves: uma carreira do Brasil comprimida tem cerca de 5 MB. Mil carreiras somam cerca de 5 GB no R2.

O custo inicial realista é **US$ 5/mês**, e cresce de forma linear e previsível. A Fase 10 mede o custo real com 2, 4, 8, 16 e 20 treinadores e atualiza esta tabela.

## 9. Plano das fases

| Fase | Entrega |
|---|---|
| 01 | Servidor, contas com usuário e senha (Google opcional), sessões, perfis, testes, arquitetura (**esta**) |
| 02 | Save na nuvem (R2, versões, conflito entre aparelhos) e tela de conta no jogo (**concluída**) |
| 03 | Carreira online em Durable Object, lobby, convite, escolha de clube com o seletor atual, arquivamento de resultados |
| 04 | Multiplayer clássico: sala de prontos, todos confirmam |
| 05 | Multiplayer agendado: horários, Alarms, CPU assume quem faltar |
| 06 | Ultra Pitch Online: transmissão do motor, voto de velocidade, pausas, espectadores |
| 07 | Transferências entre humanos (validação atômica), demissões, inatividade, várias temporadas |
| 08 | Ranking mundial, amigos, troféus e antifraude (só resultados gravados pelo servidor) |
| 09 | Interface premium com Ultra Motion X, responsiva de verdade no celular |
| 10 | Carga, concorrência e segurança com 2/4/8/16/20 treinadores; custos medidos |

## 10. Fase 02 · Save na nuvem (pronta)

- **Rotas:**

  | Método | Rota | Uso |
  |---|---|---|
  | GET | `/v1/saves` | lista |
  | PUT | `/v1/saves/:id` | envio, com `X-Save-Base-Version` |
  | GET | `/v1/saves/:id` | download, devolve `X-Save-Version` |
  | DELETE | `/v1/saves/:id?version=` | apagar |

- **Formato e validação:** o arquivo vai em gzip e é descomprimido com limite de 200 MB, o que barra bombas de descompressão. Ele é conferido com o mesmo `src/saves.js` do jogo, então um save que o jogo não abriria é recusado.
- **Conflito entre aparelhos:** cada envio diz em que versão se baseou. Se outro aparelho enviou antes, a resposta é 409 e o jogo mostra as duas versões (temporada, semana, aparelho e hora) para o jogador escolher qual manter. A gravação no índice é condicional, então dois envios simultâneos não se atropelam.
- **Limites:** 10 carreiras por conta, 40 MB comprimidos por carreira. A versão anterior fica guardada como cópia de segurança.
- **Exclusão da conta:** apaga todos os saves.
- **Jogo:** item **Online** no menu principal e botão **Nuvem** em "Carregar jogo". Pela tela o jogador pode:
  - criar a conta (o código de recuperação aparece uma vez), entrar e recuperar a senha;
  - enviar e baixar carreiras e ver o status de cada uma (só neste aparelho, igual à nuvem, alterações não enviadas, outra versão na nuvem);
  - editar o perfil, ver e desconectar aparelhos, trocar a senha, sair e excluir a conta.
- **Testes:**
  - 24 testes do servidor (workerd);
  - 4 testes do cliente em `tests/online.test.cjs`;
  - ponta a ponta contra a API publicada, com dois aparelhos (PC 1280×720 e celular 390×844): criar conta, senha fraca recusada sem apagar o formulário, enviar, entrar no celular, baixar e abrir a carreira, ver 2 aparelhos e excluir a conta.
- **Defeitos que o teste no navegador pegou e já estão corrigidos:**
  - o formulário era apagado quando o servidor recusava;
  - o CORS não permitia o cabeçalho `X-Save-Base-Version`.
