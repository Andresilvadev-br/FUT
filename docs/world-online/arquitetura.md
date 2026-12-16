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
| 03 | Carreira online em Durable Object, lobby, convite, escolha de clube, arquivamento de resultados (**concluída**) |
| 04 | Multiplayer clássico: sala de prontos, todos confirmam (**concluída**) |
| 05 | Multiplayer agendado: horários, Alarms, CPU assume quem faltar (**concluída**) |
| 06 | Ultra Pitch Online: transmissão do motor, voto de velocidade, pausas, espectadores (**pronta**, §12) |
| 07 | Transferências entre humanos (validação atômica), demissões, inatividade, várias temporadas (**pronta**, §13) |
| 08 | Ranking mundial, amigos, troféus e antifraude (só resultados gravados pelo servidor) |
| 09 | Interface premium com Ultra Motion X, responsiva de verdade no celular (**pronta**: cartões, sala, convite, anel de prontos) |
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

## 11. Fases 03, 04 e 05 · Carreira online, modo clássico e modo agendado

### Banco de times no servidor

- **O problema:** o banco completo do jogo (Brasfoot Next 2027, 42 MB) ocupa 138 MB de memória depois de lido. Um Durable Object tem limite de 128 MB.
- **A solução:** o servidor guarda o banco em partes no R2 (`catalogo/<versão>/base` + `pais-<CÓDIGO>`). Uma carreira só precisa de:
  - os clubes completos dos países escolhidos;
  - os convidados das copas;
  - um resumo dos demais clubes.
- **Garantia:** `server/scripts/build-catalog.mjs` monta as partes e confere que o recorte gera **exatamente** a mesma carreira que o banco completo. A conferência cobre 6 combinações de países com 2 sementes e clubes diferentes.
- **Tamanho:** 49 países ocupam 22,6 MB comprimidos.

### Carreira = um Durable Object (`CareerRoom`)

- **Estado:** fica na memória e é gravado em gzip no R2 a cada mudança. Há duas cópias:
  - `estado`, o atual;
  - `anterior`, o de antes da última rodada, usado para o replay.
- **Hash:** cada versão leva o SHA-256 do estado.
- **Fila única:** as mudanças passam uma a uma por uma fila, então dois comandos nunca se misturam.
- **Comandos:** o jogo manda as mesmas funções do motor que a interface chama (`setTicket`, `answerBoard`, `transfer`…). O servidor confere cada uma antes de aplicar:
  - **lista fechada:** função fora dela é recusada;
  - **clube:** o treinador só mexe no próprio clube;
  - **treinador:** só decide por si mesmo (coletiva, diretoria);
  - **propostas e seleção:** só aceita proposta de emprego que é dele e só convoca a própria seleção;
  - **compra de clube do computador:** o preço precisa cobrir o que o vendedor pede (`askingPrice`), calculado no servidor;
  - **negociação entre treinadores humanos:** fica para a Fase 07;
  - **tática:** formação, mentalidade, estilo, marcação, corredor, escalação (11 posições com goleiro, só jogadores do elenco), banco (até 12, do elenco) e instruções (normalizadas pelo motor).
- **Nada de resultado vem do cliente.** A rodada roda no servidor com o motor oficial, empacotado sem alteração.

### Rodada e replay

- **Fluxo:** é o mesmo do jogo local. Cada treinador entrega o time e o último abre a rodada. Se não há jogo de humano, a rodada passa direto as semanas vazias.
- **Replay:** o jogo refaz a rodada com o mesmo motor, a partir do estado anterior, e mostra os jogos na tela de partida (2.5D). Quem chega depois do fim assiste refeita com as decisões gravadas (ver §12). No fim, o hash do estado refeito é comparado com o do servidor; se for diferente, o jogo baixa o estado oficial.
- **Motor determinístico entre plataformas:** o motor embaralhava os patrocinadores com `sort(() => rng() - .5)`. O resultado desse embaralhamento depende da implementação do `sort` de cada navegador e do servidor, e o teste pegou a diferença entre o Node e o workerd. Agora o embaralhamento é Fisher-Yates com o gerador da carreira.
- **Impressão digital do motor** (`tools/engine-hash.mjs`): o jogo e o servidor calculam a mesma. Se forem diferentes (jogo desatualizado), o jogo só mostra o resultado oficial.
- **Ações dos outros treinadores:** chegam pelo WebSocket (`changed`, com a lista de comandos) e são aplicadas no aparelho com o mesmo motor, na mesma ordem do servidor. Assim cada aparelho fica em dia sem baixar a carreira (cerca de 5 MB com o Brasil) a cada rodada. Se alguma ação não encaixar, a rodada parte do `anterior` oficial.

### Modos

- **Clássico:** a rodada roda quando todos confirmam ("Estou pronto"). O pronto pode ser cancelado para mudar o time.
- **Agendado:**
  - **horários:** 1, 3, 5 ou 10 rodadas por dia (horário de Brasília);
  - **rodada no horário:** um Alarm do Durable Object roda a rodada mesmo sem ninguém online. Quem não confirmou joga com o time como está, e o auxiliar faz as substituições;
  - **adiantar:** o dono pode jogar a rodada antes do horário;
  - **virada de temporada:** no agendado também é automática.
- **WebSocket com hibernação:** a sala sem conexões não gasta CPU. O navegador não manda cabeçalho de autorização no WebSocket, então o jogo pede um bilhete de uso único de 30 s e conecta com ele. Se o socket cair, o jogo consulta o resumo de tempos em tempos.

### Lobby

- **Criar:** nome, modo, rodadas por dia, de 2 a 10 treinadores e de 1 a 8 países.
- **Convite:** código de 8 caracteres.
- **Escolher clube:** clubes dos países da carreira, por divisão e força. Dois treinadores não pegam o mesmo clube (índice único no D1).
- **Começar:** só o dono começa, e só com todos de clube escolhido.
- **Sair:** o dono saindo apaga o lobby.
- **Rotas:**

  | Método | Rota |
  |---|---|
  | GET/POST | `/v1/careers` |
  | GET | `/v1/careers/catalog` |
  | POST | `/v1/careers/join` |
  | GET | `/v1/careers/:id` |
  | GET | `/v1/careers/:id/clubs?country=` |
  | PUT | `/v1/careers/:id/club` |
  | DELETE | `/v1/careers/:id/members/me` |
  | POST | `/v1/careers/:id/start` |
  | GET | `/v1/careers/:id/summary` |
  | GET | `/v1/careers/:id/state[?which=anterior]` |
  | POST | `/v1/careers/:id/commands` |
  | POST | `/v1/careers/:id/ready` |
  | POST | `/v1/careers/:id/play-now` |
  | POST | `/v1/careers/:id/ws-ticket` |
  | GET | `/v1/careers/:id/ws` |

### Medido em produção (banco real, Brasil, 2 treinadores)

| Medida | Resultado |
|---|---|
| Começar a carreira | 1,8 s |
| Estado | 4,86 MB comprimidos (download em 0,5 s) |
| Rodada no servidor | 2,2 s |

### Testes

- **29 testes do servidor** no workerd. Cobrem:
  - lobby, convite, clube repetido e começo só pelo dono;
  - a carreira do servidor é igual à criada pelo motor;
  - comandos recusados fora do próprio clube e preço de compra conferido;
  - rodada só com todos prontos;
  - replay com o mesmo hash;
  - WebSocket com bilhete de uso único;
  - modo agendado com horários e "adiantar" só para o dono.
- **Ponta a ponta no navegador** contra a API publicada, com dois treinadores (PC 1366×820 e celular 390×844): criar a carreira, convite, entrar, escolher Flamengo e Palmeiras, começar, aceitar a meta da diretoria (comando real), os dois em "Estou pronto", rodada no servidor, replay ao vivo nos dois aparelhos com o mesmo hash, tela pós-jogo e rodada 2.

## 12. Fase 06 · Ultra Pitch Online (rodada ao vivo)

Com jogo de treinador humano na rodada e alguém conectado, a rodada é jogada **ao vivo** no servidor (`server/src/live.js`, classe `LiveRound`, dentro do `CareerRoom`). Sem ninguém conectado (agendado de madrugada, por exemplo), ela roda de uma vez como antes.

### Por que todos veem o mesmo jogo
- Cada partida depende só da semente e das decisões dos treinadores aplicadas **no tick exato** (o mesmo contrato do `V2.resumeRound`). O relógio não muda o jogo, só quando ele aparece.
- O servidor anuncia o **horizonte** (até que tick as partidas podem andar) a cada 250 ms. O aparelho roda o mesmo motor e desenha o Ultra Pitch, sem passar de horizonte + `LEAD` (180 ticks = 2 minutos de jogo).
- Uma decisão (substituição, troca de posição, mentalidade, estilo, formação, instruções, auxiliar) vai pelo WebSocket, é validada pelo servidor (só o próprio time, formatos conhecidos, substituições restantes) e marcada para o tick horizonte + `LEAD`, que nenhum aparelho passou ainda. No intervalo ela vale na hora, porque todos estão parados nele.
- A ordem de aplicação é tick e depois chegada. No fim, o servidor fecha a rodada (`finishRound`), grava as decisões em `lastRound.decisions`, e o aparelho confere o hash do estado. Se diferir, baixa o oficial.

### Regras
| | |
|---|---|
| Velocidade | 1x = 90 s de jogo por segundo. Vale a mais votada entre os treinadores conectados que jogam; empate fica com a mais lenta. Sem ninguém conectado, 8x. |
| Pausas | 2 por treinador por rodada, até 1 minuto cada. Só quem pausou retoma antes. |
| Intervalo | Coletivo: quando todos os jogos em andamento chegam nele. Até 40 s, ou menos se todos os treinadores desses jogos tocarem em "Pronto". A janela de substituições abre sozinha no aparelho. |
| Ausentes | Quem não está conectado no começo fica com o auxiliar (a CPU troca e ajusta pelo time). |
| Espectadores | Os outros membros assistem a todos os jogos da rodada, sem botões de pausa ou voto. |
| Entrar no meio | O `hello`/`summary` trazem a rodada em andamento; o aparelho monta a mesma rodada, aplica as decisões e pula direto para o horizonte. Aparelho muito atrás (aba escondida) também pula. |
| Reinício do servidor | O registro (`live` no storage: decisões, horizonte, intervalos, votos, pausas) é gravado a cada 5 s e a cada decisão. Um alarme vigia a cada 30 s e, se o objeto reiniciou, refaz a rodada do estado gravado e continua. |
| Limites | Até 20 ações por segundo por conexão; mudança até 2 KB. Comandos de gestão e "pronto" ficam bloqueados durante a rodada. |

### Mensagens do WebSocket
- **Do aparelho para o servidor:** `{t:'decide', entry, side, change}`, `{t:'speed', v}`, `{t:'pause'}`, `{t:'resume'}` e `{t:'break-ready'}`. Cada uma recebe `ack`.
- **Do servidor para os aparelhos:** `live-start` (com o snapshot), `live-clock` a cada 250 ms (`h` horizonte, `s` velocidade, `p` pausa, `b` intervalo, `r` intervalos liberados, `v` votos, `u` pausas usadas, `pl`/`bl` tempo restante), `live-decision` e `round` no fim.

### Testes
- `server/test/live.test.mjs`:
  - votação e limpeza das mudanças;
  - rodada completa com decisão no tick marcado, pausa e limite, intervalo coletivo e decisão nele;
  - reinício do servidor no meio do segundo tempo;
  - replay pelo registro chegando ao mesmo estado (e diferente sem as decisões).
- `server/test/careers.test.mjs`, no workerd: rodada ao vivo pelo WebSocket com pausa, recusa de decisão no time do outro, recusa de retomar a pausa alheia, voto e hash final igual ao do aparelho.
- E2E em produção (PC + celular, 2 contas, banco real):
  - rodada ao vivo aberta nos dois aparelhos;
  - B vê a pausa de A;
  - voto em 8x;
  - janela do intervalo nos dois e substituição de A;
  - "Segundo tempo!" com os dois prontos;
  - os dois terminam com o estado do servidor, sem baixar de novo.

## 13. Fase 07 · Transferências entre treinadores, ausência e demissão

**Propostas entre humanos.** `POST /v1/careers/{id}/offers` com `action`:

| ação | quem | efeito |
|---|---|---|
| `create` `{from, playerId, price, terms}` | comprador | proposta pendente (uma por jogador; a nova substitui a anterior) |
| `counter` `{id, counter}` | vendedor, uma vez | contraproposta maior que a oferta; a vez passa ao comprador |
| `accept` `{id}` | vendedor (pendente) ou comprador (contraproposta) | transferência |
| `refuse` `{id}` | qualquer um dos dois | recusa / retira |

As propostas ficam no `meta` da sala (fora do estado do jogo, então não mudam o hash). No `create` o servidor confere: o
clube vendedor é de outro treinador, o jogador está lá e pode ser negociado, o comprador tem o saldo (preço + luvas), os
termos passam pelo `assertTerms` do motor, até 6 propostas abertas por treinador e 40 por carreira.

**Aceite atômico.** O `accept` roda dentro da fila da sala (`serial`), então nada se mistura com outro comando. O
servidor chama `V2.transfer(game, from, to, playerId, true, preço, termos)`; o motor refaz todas as conferências (janela,
elenco mínimo do vendedor, limite de 35, saldo, empréstimo, pré-contrato) **antes** de mexer em qualquer coisa. Se recusar,
nada mudou e a proposta cai (evento `failed`). Se aceitar, o estado é gravado e todos recebem
`{type:'changed', by:-1, commands:[{fn:'transfer', args}]}`: cada aparelho (inclusive os dos dois treinadores) aplica a
mesma chamada do motor e chega ao mesmo hash. Propostas pelo mesmo jogador, de clubes que mudaram de treinador, de mais de
três rodadas ou de outra temporada vencem sozinhas. Compra direta (`transfer`, `activateReleaseClause`, troca) de clube de
humano continua recusada (`human_club`): entre treinadores é sempre proposta.

**Ausência.** Cada treinador tem `seen` (última ação, "pronto", conexão ou desconexão do WebSocket). Quem está conectado
nunca fica ausente. Sem sinal por **48 h**, o treinador fica `absent` no resumo: no modo clássico ele deixa de travar a
rodada (basta um presente confirmar e todos os outros estarem prontos ou ausentes); o auxiliar escala e substitui, como no
agendado. Com **72 h**, a diretoria demite (`V2.fireCoach`, exportado agora pelo motor): o servidor transmite
`{fn:'fireCoach', args:[índice, motivo]}` com `by:-1` e o treinador recebe propostas de emprego como qualquer demitido.
O alarme do Durable Object é armado para o próximo desses instantes (junto com o horário do agendado e o vigia da rodada ao
vivo). `ABSENT_MS` encurta o prazo nos testes (4 s → demissão em 6 s).

**Várias temporadas.** No fim da temporada, `nextSeason` (comando de qualquer treinador no clássico, ou o alarme no
agendado) vira o ano; o alarme agora também transmite a virada como `changed` para os aparelhos.

**Convite por link.** O lobby mostra *Copiar link* e *Enviar no WhatsApp* com `https://brasfc.pages.dev/jogar/?convite=CÓDIGO`.
Ao abrir, o jogo guarda o código, tira o parâmetro da barra de endereço e vai para a tela online; se a pessoa já tem conta
entra na sala na hora, senão entra assim que criar a conta ou fizer login.

Testes: `server/test/market.test.mjs` (recusas, contraproposta, aceite com hash igual ao do aparelho, proposta velha,
limite) e `server/test/absence.test.mjs` (rodada clássica com ausente e demissão por ausência com o mesmo hash).

