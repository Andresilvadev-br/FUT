# BRASFC V2

[![Downloads das versões oficiais do BRASFC V2](.github/assets/downloads.svg)](https://github.com/Andresilvadev-br/FUT/releases)

Manager de futebol offline para Windows, Android e navegador (inclusive iPhone), com simulação própria e carreiras locais de um a dez treinadores. O jogo abre em uma janela própria, sem abas nem barra de endereço, e pode ser usado sem servidor, cadastro ou download de dados no primeiro acesso.

## Jogar no Windows

1. Abra `BRASFC-V2-Setup.exe`. Ele instala o jogo para seu usuário e cria atalhos na área de trabalho e no menu Iniciar. Quem preferir não instalar pode extrair o ZIP e abrir `BRASFC-V2.exe`.
2. Clique em **Novo jogo**, selecione os países e preencha os nomes dos treinadores. Em **Escolher time**, o seletor mostra cada clube com escudo, estrelas, força de ataque, meio e defesa, e o time titular na formação padrão. Use ◀ ▶ (ou as setas ← →) para trocar de clube, ↑ ↓ para trocar de divisão e Enter para escolher. O treinador começa com a formação padrão do clube.
3. O banco que acompanha o jogo tem 10 países com duas divisões cada, 160 clubes e 3.520 jogadores fictícios. Para jogar com todas as ligas e times, clique em **Baixar banco completo** no menu inicial ou nas configurações iniciais, ou em **Importar arquivo** para usar um ZIP de patch.
4. Use a tela **Carreiras** para exportar backups JSON. O save automático fica na pasta `%LOCALAPPDATA%\BRASFC V2\Perfil`.

**Atualização automática.** Instale uma vez. Cada vez que abre, o `BRASFC-V2.exe` confere a última versão publicada e, se houver uma mais nova, baixa o jogo novo antes de abrir a janela e avisa "Jogo atualizado para a versão…". Sem internet, abre a versão que já tem. O menu inicial e as **Opções** mostram a versão atual e têm o botão **Verificar atualização**. Os saves não mudam com a atualização.

O `BRASFC-V2.exe` abre o jogo numa janela própria, com o ícone e o nome do jogo, usando o WebView2 (o motor do Edge que já vem no Windows 10 e 11). Não há menu do navegador, atalhos como F5 ou zoom acidental. Ao fechar, o jogo grava o save antes de a janela sumir. Na primeira abertura, os saves das versões que abriam no Edge são copiados para a janela nova. Sem o WebView2 (Windows antigo), o jogo abre no Edge ou no Chrome em modo aplicativo e, sem nenhum dos dois, no navegador padrão. Em PCs antigos, a janela libera a placa de vídeo integrada que o Chromium deixa de fora, para as animações ficarem fluidas; quem tiver problemas de imagem pode definir a variável `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS` com outro valor (por exemplo `--disable-gpu`). O `WebView2Loader.dll` da Microsoft vai embutido no `.exe` (licença em `TERCEIROS.txt`).

Quem jogou a versão 0.1.0 tem os saves no navegador padrão. Para trazer uma carreira para a janela do jogo, abra `BRASFC-V2.html` no navegador antigo, exporte o backup na tela **Carreiras** e importe-o na janela do jogo.

O pacote também contém `BRASFC-V2.html`, que pode ser aberto diretamente em um navegador atualizado. Use sempre o mesmo caminho e perfil para acessar os saves automáticos. Exporte um backup antes de trocar de navegador ou de mover a edição HTML.

## Jogar no celular e no navegador

- **Android (APK):** baixe `BRASFC-V2.apk` da [última versão](https://github.com/Andresilvadev-br/FUT/releases/latest/download/BRASFC-V2.apk) e instale (na primeira vez o Android pede para permitir apps desta fonte). O app abre o mesmo jogo em tela cheia, com tela deitada ou em pé. Ao abrir, confere a versão nova sozinho, baixa o `BRASFC-V2.html` da release, confere o SHA-256 e avisa **Reiniciar agora**; **Verificar atualização** funciona como no Windows. Quando muda o próprio app (casca, `android/shell.txt`), ele oferece baixar o APK novo, que instala por cima sem perder as carreiras. O botão voltar fecha janelas e menus antes de sair, e o backup da carreira é salvo onde você escolher.
- **Navegador (iPhone, Android e PC):** jogue em <https://brasfc.pages.dev/jogar/>. No iPhone, abra no Safari, toque em Compartilhar e em **Adicionar à Tela de Início** para abrir em tela cheia. Depois do primeiro acesso, abre sem internet (service worker); quando sai versão nova, ela é baixada em segundo plano e aparece **Versão X pronta · Reiniciar agora**. As carreiras ficam no armazenamento do navegador: exporte backups com frequência.
- **Layout do celular:** nos dois modos a barra mostra só Elenco, Escalação, Tabelas, Mercado e **Mais** (painel com as outras telas, Opções e Menu principal). Com a tela **deitada**, a barra fica na lateral e o jogo usa a largura toda. **Em pé**, tudo vira uma coluna e a barra fica embaixo; o clube abre numa gaveta ao tocar no escudo. Tocar num jogador abre a ficha com as ações (Oferta, Observar, Vender, Emprestar). Em **Opções › Tela do celular** dá para girar com o celular, fixar deitada ou fixar em pé, e entrar em tela cheia.
- **Partida no celular:** a rodada ao vivo mostra só o jogo do treinador (abas quando há mais de um), num campo 2D coreografado a partir dos lances do motor (troca de passes, escanteio, falta com barreira, pênalti, cartões, impedimento, comemoração do gol): círculos nas cores do clube com o número da camisa, gol com quem marcou e quem deu a assistência, narração e estatísticas. Escalação, Intervalo, Times e Partida usam o mesmo campo horizontal e o mesmo visual.

Para desenvolver: `node tools/build-web.mjs` gera `site/jogar/index.html` (o CI confere com `--check`), e `bash tools/android-build.sh` monta `dist/BRASFC-V2.apk` só com as ferramentas do SDK Android (aapt2, javac, d8, apksigner), sem Gradle. A release só publica o APK assinado com a chave oficial (segredos `ANDROID_KEYSTORE_B64` e `ANDROID_KEYSTORE_PASS`) e depois do teste num emulador (`tools/android-test.sh`).

## Interface

- Barra de ferramentas com Elenco, Escalação, Agenda, Tabelas, Times, CT, Finanças, História e Opções.
- Painel do clube com saldo, confiança da diretoria e da torcida, objetivos, próximo jogo e ficha do jogador selecionado.
- **Força na escala do Brasfoot:** força e atributos aparecem 12 pontos abaixo da escala interna do motor. Os preços, os salários e as partidas seguem a escala interna, então a mudança é só no que aparece na tela e vale também para saves antigos.
- Tabela de elenco com atributos (Gol, Des, Arm, Fin, Vel, Tec, Pas), energia, salário, valor e características, com ordenação por coluna.
- **Escalação no estilo Brasfoot:** campo vertical com as vagas fixas do Brasfoot (ATA×3; PE e PD; SA×3; MC×3; ME e MD; VOL×3; LE, ZAG×3 e LD; ZAG×3 recuados; GOL), com o nome apagado na grama. Arraste (ou clique e depois clique no destino) os jogadores entre as vagas, o banco de reservas (9) e os jogadores disponíveis, mostrados em blocos de camisas: o jogador encaixa na vaga, as vagas válidas acendem durante o arraste e soltar sobre outro jogador troca os dois. Levar um titular para uma vaga livre muda a formação, que é reconhecida sozinha (4-4-2, 4-3-3, 4-2-3-1, 3-5-2, 3-4-3, 4-4-1-1…). Cada jogador mostra camisa, força, posição, energia e se está na posição, adaptado ou improvisado, pela mesma conta do motor (MC e MEI contam um ao outro como secundária, como o "M" do Brasfoot). Também dá para clicar no jogador e depois no destino, ou usar o teclado. Mentalidade, estilo, marcação, lado do ataque e até 5 escalações salvas.
- Rodada ao vivo com placares minuto a minuto, propostas de compra recebidas, ofertas e contrapropostas.
- Telas sem rolagem da página em 1920×960 ou maior: elenco de até 30 jogadores, agenda em duas colunas, classificação de 20 clubes com os rankings da competição (artilharia, assistências e notas, top 15), times, escalação e finanças. Em telas menores, só a lista mais longa de cada tela rola por dentro.
- Finanças em cinco abas:
  - **Resumo:** receitas e despesas da temporada por categoria, gráfico do saldo rodada a rodada e extrato.
  - **Estádio e ingresso:** preço do ingresso com público e renda estimados por faixa de preço, e ampliação do estádio (+2.000, +5.000 ou +10.000 lugares, paga na hora, pronta em 6 a 16 rodadas). A manutenção cresce com a capacidade.
  - **Patrocínio e TV:** três propostas de patrocínio por contrato (fixo maior, fixo menor com bônus por vitória, ou equilibrado), cota de TV por rodada e premiação da liga. Cada proposta aceita um pedido de aumento por temporada: +10% costuma passar, +20% é arriscado, e a recusa retira a proposta.
  - **Renovação automática de contratos** ligada por padrão: na virada da temporada, quem está em fim de contrato renova sozinho. Dá para desligar em **Opções**; aí sai quem não for renovado em Finanças.
- **Empréstimos:** até 30% do valor do elenco, em 10, 20 ou 38 rodadas (juros de 5%, 10% ou 18%), com parcelas por rodada e quitação antecipada com desconto.
  - **Contratos:** fim de contrato de cada jogador, salário pedido e renovação por mais 1 a 3 temporadas.
- Tema claro e escuro.

### Interface premium (Fase 06)

- Camada visual própria (`src/premium.css`): cantos e sombras menores, aba ativa sublinhada, tabelas com zebra discreta, números alinhados, retorno no clique e dicas rápidas.
- De 1024×600 a 4K sem nada cortado. Em monitores 2K e 4K com escala 100% do Windows, a interface é ampliada por igual (1,25× e 1,75×).
- Escalação com banco e disponíveis sempre à vista, campo com retorno claro no arrastar (vagas válidas pulsam, a vaga de destino ganha anel) e selo de afinidade tática.
- Linhas de tabela entram em cascata curta na troca de tela. Com movimento reduzido (Gráficos e animações › Movimento › Reduzido, ou a opção do Windows) tudo fica parado.

### Premium Motion

Animações feitas com o Ultra Motion X (incluído no jogo, funciona offline), com molas naturais e na taxa real do monitor, de 60 a 500 Hz.

- **Abertura cinematográfica (cerca de 7 s):** o estádio acende aos poucos, as linhas do campo e a prancheta tática se desenham, o logo aparece com som e luz e voa para o menu. Ela roda enquanto o jogo carrega de verdade. Pula com clique, Esc, Enter ou espaço, e pode ser desligada.
- **Novidades:** aparecem sozinhas na primeira vez que cada versão abre, com destaques animados e listas de novidades, melhorias, otimizações e correções. O histórico de versões fica no menu e em Opções.
- **O Início:** a criação da carreira apresenta cada treinador com seu clube, escudo, cores e formação, um de cada vez. As cinco etapas (universo, elencos, calendário, motor e save) só são marcadas quando terminam de verdade, e o save é relido e conferido antes de a carreira abrir.
- **Momentos do jogo:** entrada da partida, transferências, sorteios de mata-mata, títulos com confete, acesso e rebaixamento, prêmios da temporada (artilheiro e craque), virada de temporada e carreira carregada. Os avisos de "Salvando…" e "Salvo" só aparecem depois de o save ser gravado.
- **Gráficos e animações** (menu e Opções): perfis Econômico, Equilibrado, Premium e Ultra Cinematic, além de ajustes de partículas, efeitos, intensidade, limite de FPS (30 a 240 ou a taxa do monitor), sons, volume e abertura. Na primeira vez, o perfil é escolhido pelo hardware. Com "reduzir movimento" ligado no sistema, o jogo usa o Econômico.

## Carreiras

- Países ativos compartilhados pelos treinadores. Cada país selecionado ativa suas divisões, com escolha de clubes também nas inferiores.
- Tática (formação, mentalidade, estilo e marcação), escalação, lesões, suspensões, Centro de Treinamento, compras, vendas, finanças, calendário e classificação.
- **Competições** (tela **Competições**, com tabelas de grupos e chaves de mata-mata):
  - ligas em turno ou turno e returno ou no regulamento do patch (grupos, mata-mata do título, playoffs de acesso e rebaixamento);
  - copas nacionais; estaduais antes da temporada e regionais opcionais (com patch);
  - Libertadores, Pré-Libertadores e Sul-Americana; Champions, preliminar e Liga Europa; copas das outras confederações. Todos os clubes da base existem e jogam essas copas como convidados; os treinadores só dirigem clubes dos países escolhidos. Copas só de convidados correm nas mesmas semanas da liga;
  - **Mundial de Clubes** no fim da temporada, em campo neutro;
  - **Copa do Mundo** a cada 4 anos (com patch), com convite para treinar uma seleção, convocação e escalação próprias.
- O calendário da liga alterna mando de campo: ninguém joga mais de duas rodadas seguidas em casa ou fora.
- Economia:
  - **Receitas:** bilheteria (público × ingresso), cota de TV igual para a divisão (proporcional à folha típica da liga), patrocínio, premiação da liga pela colocação final (paga na última rodada), prêmio por fase de copa e cota de início de temporada.
  - **Despesas:** folha salarial, manutenção do estádio, obras e parcelas de empréstimo.
  - **Contratos:** na compra, o treinador oferece salário e duração do contrato; o jogador recusa salário abaixo do que pede. Quem não renova sai do clube de treinador na virada da temporada. Os clubes da IA renovam.
  - **Clubes da IA:** ajustam o ingresso pela ocupação do estádio, ampliam o estádio quando lota e há caixa, pegam empréstimo quando o saldo fica muito negativo e quitam quando sobra dinheiro.
  - **Confiança:** ingresso acima da referência baixa a confiança da torcida; dívida bancária alta baixa a da diretoria.
  - **Calibragem:** em três temporadas simuladas, a 1ª divisão fechou com saldo positivo de 6% a 44% da folha (mediana) e a 2ª perto do zero a zero, com alguns clubes no vermelho. Um teste de 30 temporadas confere saldos, elencos e contratos válidos.
- **Base:** peneira no começo de cada temporada com garotos de 15 a 17 anos (o olheiro estima o potencial), investimento em 5 níveis, evolução a cada rodada e promoção ao profissional.
- **Centro de Treinamento (CT):**
  - **Comissão técnica.** Médico (recuperação de lesões), preparador físico (energia, desgaste e risco de lesão) e auxiliar técnico (evolução e entrosamento), de 1 a 5 estrelas. O mercado é comum a todos os clubes e muda a cada 4 rodadas. O salário mensal é cobrado em quatro parcelas, uma por rodada, e demitir custa um mês.
  - **Calendário.** Cada rodada tem de 3 a 7 dias, e o último é o da partida. Os outros recebem uma de oito modalidades, pelo plano automático ou por escolha do treinador.
  - **Uma vez por rodada.** A semana é treinada quando o treinador joga a rodada ou passa a vez. **Treinar agora** antecipa os treinos para rever a escalação, sem repetir o efeito depois. A animação da semana só mostra o que já foi aplicado e salvo.
  - **Limites.** Por temporada, o treino dá no máximo 3 pontos de força até os 21 anos, 2 até os 25 e 1 depois disso.
  - **CPU.** Os clubes da IA contratam conforme a folha e usam o plano automático.
  - Retratos da comissão e cenários do CT são desenhados em SVG pelo próprio jogo (`src/ct-arte.js`): nenhum rosto se repete e tudo funciona sem internet.
- **Aposentadoria:** veteranos anunciam que vão parar; o treinador pode tentar convencê-los com +15% ou +30% de salário. Os clubes da IA repõem o elenco com jogadores livres.
- **Diretoria e mercado de treinadores:** confiança baixa por várias rodadas gera ultimato e depois demissão. Demitido, o treinador fica **sem clube**: a tela **Propostas** mostra cada clube interessado com elenco, força do time, saldo para gastar, folha e estádio, e o prazo para responder (3 rodadas). Dá para recusar tudo e seguir simulando: os outros treinadores jogam normalmente e novas propostas aparecem de tempos em tempos. Quem está empregado recebe sondagens raras durante a temporada e, no fim dela, 2 ou 3 propostas de clubes maiores, do mesmo nível ou menores, inclusive de clubes que subiram ou foram rebaixados. Só entram clubes dos países ativos. A tela História mostra a carreira de cada treinador.
- **Empréstimos:** emprestar jogadores do elenco ou pedir jogadores de outros clubes até o fim da temporada, com divisão do salário e taxa.
- Acesso, descenso, campeões por temporada e vagas continentais pela tabela (vagas por país conforme o ranking da confederação).
- Turnos em ordem, como no Brasfoot. Cada treinador escala, negocia e treina. **Passar a vez** leva ao próximo treinador e, depois do último, a rodada começa. Os saves persistem inclusive entre turnos.
- Propostas entre treinadores:
  - quem oferece passa a tela para o dono do jogador, que aceita, recusa ou faz contraproposta;
  - a tela volta para quem ofereceu, que decide sobre a contraproposta.
- Calendário com datas próprias para estaduais, copas nacionais, regionais e continentais, Copa do Mundo, playoffs e Mundial.
- **Rodada ao vivo** no estilo Brasfoot.
  - **Jogo em destaque.** O jogo do treinador fica em cima, com estádio, público, placar, o último lance e estatísticas: posse, finalizações, no gol/fora, desarmes e passes errados.
  - **Lista de jogos.** Embaixo ficam os jogos das competições do país dos treinadores, cada um com estádio, público e último lance. A competição do jogo em destaque vem primeiro e a tela abre com esse jogo no meio, mesmo em divisões inferiores. O seletor **Ver** mostra outras competições.
  - **Nota ao vivo.** Na tela de substituições, cada jogador em campo mostra a nota da partida (0 a 10) no canto da camisa: verde a partir de 7, amarela de 6 a 6,9 e vermelha abaixo de 6. O melhor do time ganha uma estrela.
  - **Substituições e tática.** Clique no seu time (no jogo em destaque ou na lista) ou no botão **Substituições e tática**. A tela pausa o jogo e mostra os dois campos, reservas com força e energia, formação, mentalidade, estilo, marcação e "concentrar ataques". As trocas entram na próxima parada. No intervalo, a tela abre sozinha nos jogos com treinador. A troca de formação reposiciona os jogadores em campo pelo "melhor 11" do BRASFC.
  - **Vários treinadores em ligas diferentes.** Há dois jeitos de jogar a rodada, que dá para trocar no alto da tela ou em **Opções › Rodada com vários treinadores** (fica salvo na carreira).
    - **Tela dividida** (padrão). Cada liga com treinador vira um painel, e todas jogam ao mesmo tempo. O painel mostra o treinador, o placar grande, o relógio, a posse, as finalizações, o último lance e a rodada inteira daquela liga. Treinadores na mesma liga dividem o painel. A grade se arruma sozinha de 2 a 10 ligas, e o botão ⤢ abre um painel em tela cheia. Abrir as substituições pausa a rodada inteira, para ninguém perder lance.
    - **Uma liga por vez** (estilo Brasfoot). Uma liga joga enquanto as outras esperam. Quando ela termina, o botão **Próxima** começa a seguinte, e as etapas no alto mostram o placar de quem já jogou.
  - **Vez de cada treinador.** Intervalos, expulsões e lesões param a rodada inteira e entram numa fila. Cada treinador decide numa janela só dele, na ordem em que os treinadores foram criados. A janela mostra o personagem, o clube, o motivo da parada e quem já confirmou, quem está decidindo e quem aguarda. Só o lado do treinador da vez pode ser alterado. No confronto direto, o outro time fica apagado até a vez do adversário. O botão **Confirmar** passa a vez e, depois do último, a partida continua. Aberta pelo próprio treinador, a janela também mexe só no time dele, e no confronto direto há um botão para cada treinador.
  - **Passagem de vez.** Antes da rodada, a janela "Próximo treinador" mostra o personagem e o escudo de quem joga agora e a fila de treinadores, com prontos, a vez atual e os que aguardam.
  - **Retomada.** O progresso da rodada ao vivo é salvo a cada poucos segundos, a cada decisão, ao pausar e ao fechar a janela. Ao reabrir, a rodada volta no mesmo minuto (cada liga no seu), com o mesmo placar, as mesmas decisões e a mesma fila de treinadores. A janela que estava aberta também volta.
  - **Ritmo e desempenho.** A partida avança em passos fixos de 100 ms, com o mesmo ritmo em qualquer monitor. A tela só é redesenhada no quadro do monitor em que algo mudou, de 60 a 500 Hz. Em **Gráficos e animações › Movimento**, a opção **Reduzido** desliga transições e animações da rodada, como faz a preferência de movimento reduzido do Windows.
  - **Assistente.** O assistente faz as trocas automáticas enquanto estiver ligado. Com ele desligado, uma lesão pausa o jogo e abre a tela de substituição.
  - **Sem jogo do treinador.** Na semana em que nenhum treinador joga, a tela mostra os **jogos importantes** (copas, copa internacional) em simulação rápida (8x).
- Público por partida (capacidade, fase do mandante e adversário) e bilheteria calculada pelo público.

## Motor de partidas

O BRASFC V2 usa o motor do **BRASFC original** ([Andresilvadev-br/BRASFC](https://github.com/Andresilvadev-br/BRASFC), versão 0.14.0, motor 0.5.3), sem reescrita. Os módulos estão em `vendor/brasfc-motor` como cópias sem alteração e são empacotados em `src/motor-brasfc.js`. A origem de cada arquivo está em [ORIGEM.md](vendor/brasfc-motor/ORIGEM.md).

- **Jogos com treinador humano** rodam no motor completo, segundo a segundo, ao vivo. As decisões tomadas durante o jogo vão para o motor, e o placar gravado é o da partida assistida. Ele simula 22 atletas e a bola, usa 27 atributos e respeita formação, mentalidade, estilo e intensidade de marcação. As partidas têm faltas, cartões, pênaltis, impedimentos, lesões e substituições do treinador automático, além de notas, assistências, posse, finalizações e xG.
- **Os demais jogos** usam o modelo rápido do próprio BRASFC (`quick.ts`). Esse modelo foi calibrado pelo motor completo. Pênaltis em copas usam a disputa do BRASFC. Como o `quick.ts` só produz placar, o V2 sorteia cartões e lesões nesses jogos nas taxas medidas no motor completo (240 jogos: 4,9 amarelos, 0,41 expulsão e 0,37 lesão por jogo).
- **Equilíbrio competitivo.** A vantagem de um elenco de melhor nível passa pela construção da jogada, pelas disputas de espaço e pela finalização, no núcleo territorial compartilhado pelos dois motores (veja `docs/audits`).
- **Vantagem do treinador.** Desde a revisão `v2-football-5`, contra a IA o time de um treinador humano joga com 0,5 ponto a mais em todos os atributos, mais 0,45 de cada ponto de força que o adversário tiver a mais. Medido em temporadas completas no banco padrão: o pior time da liga (15 pontos abaixo) foi de 1 vitória e 3 a 7 pontos em 14 jogos para 2 a 5 vitórias e 13 a 20 pontos; times médios e fortes brigam pelo título. Entre dois humanos, a vantagem se anula. Rodadas salvas em revisões anteriores são refeitas com as regras de origem.
- **Atributos.** Os atributos completos vêm do gerador do BRASFC a partir da força, da posição detalhada (ZAG, LD, VOL, PE…) e do id de cada atleta. A tela de elenco mostra um resumo em 7 colunas e a ficha mostra os 27 atributos.
- **Escalação.** A grade de vagas vira uma formação do próprio motor (cada vaga com a posição e as coordenadas que o motor usa), então a escalação montada no campo é a que joga: cada titular atua na vaga escolhida. Vaga vazia ou de quem está lesionado ou suspenso recebe o reserva que mais rende nela. Atleta fora da posição de origem rende menos, e o banco escolhido é o banco da partida. A seleção automática usa o "melhor 11" do BRASFC (algoritmo húngaro).
- **Afinidade tática.** Cada jogo com a mesma formação e o mesmo estilo aumenta o **conhecimento do treinador** nesse esquema (rápido no começo, mais lento perto de 100%). O conhecimento é do treinador e vai junto quando ele troca de clube ou assume uma seleção. O **entrosamento** é do elenco: minutos dos jogadores na formação e coesão do clube; fica no clube. A afinidade (60% conhecimento + 40% entrosamento) aparece na Escalação, com o detalhe na dica, e dá ao time do treinador humano um bônus moderado: execução coletiva e bolas paradas mais afinadas e até +3,25 pontos nos atributos com afinidade máxima. Na calibração (mesmos clubes e sementes, 160 sequências de 14 jogos), afinidade máxima contra afinidade zero rendeu cerca de +0,30 ponto por jogo (algo como 11 pontos numa temporada de 38 rodadas): ajuda de verdade, sem garantir título.
- **Consequências das partidas.**
  - Cinco amarelos ou uma expulsão suspendem por um jogo (o regulamento padrão do BRASFC usa três amarelos, mas o motor dá ~2,5 amarelos por time e jogo e quase toda rodada alguém ficava de fora). Cartões e suspensões são contados por competição: a liga e cada copa têm sua própria contagem.
  - 60% das lesões são pancadas, sem desfalque. As demais tiram 1 rodada, às vezes 2, e 3 só com o atleta esgotado.
  - A energia do atleta sai da condição final no motor. A recuperação semanal segue o BRASFC: cerca de 30 pontos, conforme a resistência.
- **Clubes da IA.** Cada clube da IA recebe um dos sete perfis de treinador do BRASFC, com formação, mentalidade e estilo próprios e ajustes durante o jogo.

Equivalência verificada pelos testes:
- 12 partidas de referência saem idênticas às do TypeScript original, evento por evento.
- Os arquivos de `vendor/` são comparados byte a byte com o commit de origem.
- O pacote é reconstruído e comparado com o versionado.

Medição em três temporadas com quatro treinadores e três países (193 jogos no motor completo, elencos do V2):

| Métrica | Medido | Referência do BRASFC |
|---|---|---|
| Gols por jogo | 2,1 | ~2,3 |
| Finalizações por time | 13,7 | ~12,5 |
| Passes certos | 76% | ~78% |
| Faltas por jogo | 22,9 | ~18 (real: 20–28) |
| Vitórias do mandante | 44% | ~44% |

Escanteios ficaram acima da referência: 13,8 por jogo, contra ~10,7. São 0,30 expulsão e 4,3 amarelos por jogo. A rodada leva cerca de 0,2 s por jogo de treinador humano.

Limitações conhecidas:
- O domínio tático (`tactical.ts`) está incluído no pacote, mas não é usado: todos os times jogam com a execução de referência.
- Saves criados antes da versão 0.3.0 mantêm o calendário da temporada em andamento; a alternância de mando vale a partir da temporada seguinte ou de uma carreira nova.

A comparação item a item com o Brasfoot está em [FEATURE_PARITY.md](FEATURE_PARITY.md).

## Patches e dados

A tela **Patches** aceita um ZIP local de base ou de atualização no [formato aberto do Brasfoot Next](https://github.com/Brasfoot-Next/brasfoot-next/blob/main/docs/patches.md) e também pode baixar o [banco opcional do projeto](https://github.com/Brasfoot-Next/database), cuja licença declarada é CC BY-SA 4.0. Esse download precisa de internet. O banco inicial distribuído com o BRASFC V2 é fictício. Os dados importados são usados em novas carreiras.

O importador usa clubes, elencos, escudos, camisas e configurações de divisões. Clubes são classificados nas divisões por força quando o pacote traz quantidade por nível sem indicar membros. Também usa os regulamentos das ligas (grupos, mata-mata, playoffs), os estaduais, a nacionalidade dos jogadores, o estado dos clubes e os escudos das seleções. As copas continentais, regionais e a Copa do Mundo são montadas pelo próprio jogo. O formato legado do Brasfoot 22–23, o Megapatch 3.0 e saves de outros jogos exigem conversores ou adaptadores próprios.

## Desenvolvimento

A versão do jogo é uma página autônoma, gerada a partir dos arquivos em `src`. O motor de partidas vem do BRASFC original (veja acima). A interface, a carreira, os escudos do banco fictício e o conteúdo inicial são implementados neste projeto. O formato opcional de patches tem origem no Brasfoot Next.

```bash
npm ci
```

```bash
npm test
```

```bash
node tools/build.mjs
```

```bash
bash tools/windows-build.sh
```

`npm test` gera as amostras de patch e roda os testes do motor, da integração e da importação. Para comparar `vendor/` com o original, aponte `BRASFC_ORIGINAL` para um clone do BRASFC no commit `b5cda91`. O CI faz isso automaticamente. Depois de atualizar os arquivos de `vendor/brasfc-motor`, rode `npm run motor` para regenerar `src/motor-brasfc.js`.

A compilação dos lançadores PE32+ requer GCC x86-64, Python 3, Node.js e GNU binutils com suporte a `i386pep`. O instalador coloca o executável em `%LOCALAPPDATA%\Programs\BRASFC V2`. Para remover, exclua essa pasta e o atalho **BRASFC V2** da pasta de programas do menu Iniciar. Os saves ficam em `%LOCALAPPDATA%\BRASFC V2\Perfil` até serem removidos na tela **Carreiras** ou com a exclusão dessa pasta.
