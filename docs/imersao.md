# Football Immersion Update

O que mudou na partida 2D e na carreira, e como cada parte se liga ao motor. Regra de ouro: **o motor decide, a tela mostra**. Nenhuma animação altera um resultado, e tudo funciona offline.

## Partida 2D

### Jogadas do motor
O motor rápido (`FastMatch`) anota em cada finalização (`event.visual.look`, fora do evento: replay e saves não mudam) estes dados:

- de onde saiu o chute;
- se a jogada veio de contra-ataque ou pelos lados;
- quantos passes teve;
- a pressão sofrida.

A partir disso a tela escolhe uma das seis jogadas: contra-ataque, cruzamento, troca de passes, enfiada, jogada individual ou construção. Termina sempre no ponto de chute que o motor calculou. Uma defesa vira rebote ou encaixe, conforme o xG.

### Trajetória da bola
O gol mira o ponto onde a bola cruza a linha, sempre dentro da rede, mesmo em ângulo fechado. Chute para fora passa fora, e bola na trave bate na trave.

### Sequência do lance
Os lances seguem os IDs dos jogadores que o motor mandou: quem cruza, quem recebe, quem finaliza e quem defende.

- **Tempo da jogada:** quem tem a bola segura enquanto o companheiro ataca o espaço, e só toca quando ele está chegando. A bola nunca anda devagar "esperando" o recebedor. Se ele vem de muito longe, o encontro passa para o caminho dele.
- **Cruzamento:** o finalizador começa a correr para a área enquanto o ponta leva a bola.
- **Defesa:** enquanto a bola viaja, os zagueiros acompanham os atacantes da área, o mais perto disputa onde ela cai e alguém fecha a linha do chute. A pressão continua durante as jogadas.
- **Goleiro:** não sai da área. Só bate pênalti se for um batedor de verdade, e aí vai até a marca.
- **Substituição e expulsão:** o jogador só troca no campo quando a animação chega nela, então os lances anteriores ainda são de quem estava em campo. Vale também quando a tela é remontada, por exemplo numa pausa de lesão: só entra a troca que já foi mostrada.
- **Relógio:** o relógio, o feed e o resumo do intervalo usam o minuto do próprio lance.
- **4× e 8×:** se a animação atrasa, lances menores viram só texto, mas na vez deles. O texto nunca aparece antes de um lance anterior que ainda está na tela. Finalizações e o desfecho delas, pênaltis, substituições e expulsões são sempre mostrados.

### Técnicos na beira do campo
Cada time tem o seu técnico na área técnica, ao lado do banco, com o paletó (ou agasalho) na cor do clube. É o treinador atual: o do jogador na carreira ou o da CPU. O nome aparece ao passar o mouse ou tocar nele. Os técnicos e a comissão são figuras; os jogadores, inclusive os reservas, continuam botões.

- **Temperamento:** cada técnico tem o seu, tirado do nome. O calmo comemora contido, aplaude o time na chance perdida e põe as mãos na cintura no cartão; o explosivo vibra, soca o ar, reclama com o quarto árbitro e pode chutar uma garrafa depois de um gol sofrido.
- **Contexto:** gol que empata ou vira e jogo grande deixam a comemoração mais intensa; quem sofre o gol pode pôr as mãos na cabeça, ficar de mãos na cintura ou sentar no banco.
- **Rotina:** anda pela área, orienta e aponta, grita com as mãos em concha, cruza os braços, consulta a prancheta, conversa com o auxiliar, bebe água do cooler e senta um pouco. Nunca repete o mesmo gesto em seguida.
- **Área técnica:** auxiliar, quarto árbitro, cooler com garrafas, reservas no banco (pulam no gol, murcham no gol sofrido) e dois reservas de colete aquecendo.
- **Objetos com estado:** a garrafa chutada voa, quica, rola, fica no chão e depois o auxiliar recolhe para o cooler.
- **Fim de jogo:** os técnicos se cumprimentam no túnel antes de sair.
- **Quando reage:** junto com o lance na tela, com intervalo entre uma reação e outra.
- **Entrada e saída:** entra e sai pelo túnel junto com os times.
- **Sem cobrir nada:** se o placar, os botões ou um painel aberto ficam sobre o banco (celular deitado), o técnico fica no ponto livre mais próximo, sempre do lado dele do túnel.
- **Simulação:** o desenho não mexe em nada dela.

### Gol pela perspectiva do treinador
O banner muda conforme quem marcou:

| Perspectiva | O que aparece |
| --- | --- |
| Seu gol | "GOL!" com escudo, autor e assistência, festa no som e partículas |
| Gol sofrido | "Gol do XXX", torcida lamentando, sem festa |
| Confronto direto entre dois humanos | Nome do treinador que marcou |

O time que marcou pisca no placar do gramado.

### Comemorações conforme o placar
A comemoração depende do placar depois do gol (contado no próprio lance):

| Situação | Comemoração |
| --- | --- |
| Ainda perdendo | O autor pega a bola no fundo da rede e corre para o meio-campo, sem festa |
| Vantagem de 3 gols ou mais | Comemoração curta |
| Empate ou vantagem de 1 gol | Festa intensa e mais longa |

Os estilos variam (carrinho, ir até a torcida, braços abertos, correr até o banco de reservas, beijar o escudo) e não se repetem em sequência. O banco usado é o banco real do time na beira do campo.

### Câmera lenta inteligente
Botão **Lance em 1x**, ligado por padrão e salvo no aparelho. Só funciona acima de 1x.

Só no gol, na bola na trave e na defesa do goleiro a partida volta sozinha para 1x até o desfecho (máximo de 9 s) e depois retoma a velocidade escolhida (2x, 4x ou 8x).

O relógio do motor é o mesmo para todas as telas: no multiplayer local o jogo fica sincronizado.

### Atmosfera e invasões
A relação da torcida com o clube do treinador deixa a arquibancada mais quieta ou mais animada, e há vaia na derrota em casa.

A invasão de campo é decidida pelo motor (`V2.pitchInvasion`), com a mesma regra e a mesma semente na tela ao vivo e no fim da rodada:

- **Festa**: o mandante garante título, acesso ou permanência (vindo da zona) em casa com aquele resultado. Probabilidade de 60% para título e 45% para os demais.
- **Protesto**: goleada sofrida em casa (3 gols ou mais) com a torcida abaixo de 34, ou clássico perdido por 2 gols com a torcida abaixo de 40.

Consequências:

- Multa e notícia.
- Efeito na diretoria, torcida, imprensa e elenco do treinador.
- No protesto, metade do estádio interditada no próximo jogo em casa: menos público e menos bilheteria.

### Identidade das torcidas brasileiras
`src/torcidas.js` guarda as alcunhas dos 64 clubes brasileiros do banco oficial (`bra/<clube>`), conferidas nas fichas da Wikipédia em português, com a página de origem em cada clube. Alcunhas ofensivas ou que são só siglas foram retiradas.

- **Faixas**: penduradas no parapeito do anel de cima (num estádio de um anel só, estendidas no meio da arquibancada), com as alcunhas do mandante.
- **Setor visitante**: faixa com uma alcunha curta do visitante.
- **Mosaico** (jogos grandes): cada torcedor do anel de cima ergue um cartão na cor do clube, e o conjunto forma a palavra (MENGÃO, LEÃO, TIMÃO...). 43 clubes têm uma palavra própria; os outros usam o nome curto.

Pacotes gráficos têm prioridade. Clubes fictícios, criados ou de patches sem entrada na tabela usam faixas genéricas, sem inventar alcunhas.

### Arbitragem em campo
- **Árbitro**: botão preto com aro amarelo (mesma identidade dos jogadores), corre na diagonal um pouco atrás do lance, vai até a falta, aponta e ergue o cartão. No fim do jogo sai pelo túnel.
- **Spray**: nas faltas perigosas o árbitro marca a barreira a 9,15 m e o lugar da bola; a linha some depois da cobrança.
- **Atendimento**: na lesão, dois médicos saem do banco do time, atendem e voltam. Se a substituição desse jogador já está na fila (a CPU troca o lesionado na hora), ele sai de maca até a lateral; senão levanta e continua (o motor mantém o lesionado em campo com rendimento menor até ser trocado).

### Torcida viva
- **Fumaça**: cada sinalizador solta plumas contínuas nas cores do clube, levadas pelo vento da partida.
- **Estádio esvaziando**: com goleada sofrida em casa a partir dos 65 minutos (ou derrota por 2 a partir dos 80), cadeiras vão ficando vazias em grupos; depois do apito todo mundo sai aos poucos. Usa o placar e o minuto que a tela está mostrando, nunca adianta o resultado.

### Gramado e clima
- **Desgaste**: aumenta ao longo da temporada (rodada) e é menor num gramado melhor: pequena área, marca do pênalti, círculo central e corredores dos laterais.
- **Chuva**: o desgaste vira lama, aparecem poças com reflexo e as marcas ficam maiores e mais escuras.
- **Marcas do jogo**: carrinhos, quedas e mergulhos do goleiro deixam marcas que ficam até o fim (guardadas no diretor da partida).

### Transmissão
Tarjas de TV na cor do clube, mostradas quando a animação chega no lance: substituição (quem sai e quem entra), cartão, atendimento médico, público e estádio no início, estatísticas no intervalo e no fim. Os balões do lance não usam emojis.

### Câmera de TV e replay
A câmera de TV (padrão, desligável em Tela de jogo > Campo) segue a bola com zoom e movimento suave, um pouco à frente de quem ataca e para onde a bola vai no lançamento; acompanha quem comemora no gol e abre o plano na entrada dos times, no fim do jogo e nas invasões. As camadas paradas do estádio são desenhadas com folga de resolução para o zoom não borrar (limitada a 4096 px; menor no celular).

Replay dos gols (também desligável): a animação guarda os últimos ~10 s (20 quadros por segundo) e, depois da comemoração, reprisa a jogada mais devagar e mais de perto, com faixa de transição na cor do clube, tarjas de cinema e selo REPLAY com o andamento. Um toque na tela pula. Durante o replay os times voltam para o meio por baixo; o motor não espera e nada do resultado muda (o campinho alcança depois). Gol no fim do jogo não tem replay.

### Ritmo do replay e vários jogos na tela
O replay se adapta: completo em 1x/2x, curto em 4x, com vários jogos na tela ou em 8x com "Lance em 1x" ligado, nenhum em 8x sem ele. Também não há replay quando a animação já está atrasada (lances esperando na fila) ou quando o intervalo ou o fim de jogo vem logo depois, para não segurar a parada dos treinadores.

Melhores momentos: todo gol fica gravado, mesmo sem replay. Quando o jogo termina na tela e os times saem, o campinho passa os gols da partida em sequência (qual gol, autor e minuto), até a tela fechar. No MultiView isso preenche o painel do jogo que acabou antes enquanto os outros ainda rolam. Um toque passa para o próximo gol.

Plantão da rodada: com vários jogos na tela, um gol num deles aparece como tarja nos outros painéis, na cor de quem marcou, com o placar daquele jogo, o minuto e o autor.

### Impedimento na animação
Impedimento só aparece quando o motor marca. Com a bola no pé de um companheiro, ninguém do time que ataca passa da linha do último defensor, nem quem vai receber o lançamento: ele espera na linha e arranca quando a bola sai. No lançamento em profundidade a última linha da defesa vira e corre junto com o atacante, então ele não recebe metros à frente da zaga. No impedimento de verdade o atacante fica adiantado no passe e o bandeirinha levanta a bandeira. No gol anulado por impedimento a zaga segura a linha e o finalizador recebe uns metros à frente do último defensor (com a bola colada na área, ela volta antes e a linha sobe), então dá para ver na animação por que o gol não valeu.

### Falta, escanteio e beira do campo
Falta sem pênalti nunca é marcada dentro da grande área de quem sofre: se a jogada está na área, quem conduz sai dela e a falta é na entrada. Escanteio só sai com a bola tocando em quem defende: o zagueiro trava o cruzamento ou o chute e ela desvia pela linha de fundo, ou o goleiro espalma para fora. Na entrada dos times, um gandula de cada banco sai do túnel com o engradado, põe as garrafas no cooler uma a uma e vai para o canto do campo.

### Ritmo em 4x/8x
Com a animação mais de ~2 minutos de jogo atrás, o motor espera a tela alcançar (o resultado não muda, só o ritmo). Depois de uma parada (intervalo, decisão do treinador) o motor alcança o relógio aos poucos, sem despejar minutos de lances de uma vez. Os melhores momentos do fim de jogo não são pulados automaticamente: só o toque passa para o próximo gol.

### Áudio
Tudo sintetizado na hora (sem arquivos, offline): bateria da torcida (surdo de marcação, resposta e caixa) com ritmo e volume seguindo a empolgação da casa e parando quando a torcida está abatida; chute e passe quando a bola ganha velocidade; trave (som metálico); rede; apito curto em falta e impedimento.

### Variedade de jogadas
Entre os lances do motor a animação usa tabela, inversão de lado e recuo ao goleiro sob pressão, com chance conforme a tática (passe curto e posse favorecem a tabela; amplitude e jogo pelos lados, a inversão; saída curta, o recuo). A mesma jogada não se repete em seguida. Quando o motor registra a construção de um chute, a animação segue essa construção.

## Carreira

### Relações
Cada treinador humano tem quatro medidores de 0 a 100: diretoria, torcida, imprensa e elenco (`coach.office`). Eles são criados sob demanda, então saves antigos abrem normalmente.

Os medidores mudam devagar, conforme:

- o resultado contra o esperado para o confronto (clássico pesa mais para a torcida);
- a campanha contra a meta;
- as finanças;
- entrevistas e promessas.

### Metas dinâmicas
A meta da temporada (título, acesso, topo, meio ou permanência) vem de três fatores:

- força do elenco;
- dinheiro em relação à liga;
- títulos recentes.

A diretoria revê a meta a cada trimestre, mudando no máximo uma posição por vez.

### Imprensa
Há coletivas depois de goleadas, derrotas, sequências boas ou ruins, antes de clássicos e em momentos de pressão. O treinador escolhe entre seis posturas:

- diplomático;
- confiante;
- humilde;
- defensivo;
- crítico;
- provocador.

O efeito de cada postura depende do contexto: provocar antes do clássico inflama a torcida, e ser humilde após uma derrota acalma a diretoria. A postura mexe na moral do elenco. Promessa de vitória ("confiante" ou "provocador") cobra o preço se o time perder o próximo jogo.

### Diretoria e promessas
Há reuniões no início da temporada, na crise, no elogio e na revisão de meta. Nelas o treinador pode prometer:

- uma posição na tabela;
- 7 pontos em 4 jogos.

Promessa cumprida rende confiança; promessa quebrada custa caro. O elogio pode trazer aporte financeiro.

### Pressão integrada
Cada clube tem a sua paciência: os grandes cobram mais rápido. A demissão usa a confiança acumulada da diretoria, com limites ajustados pela paciência do clube, e nunca acontece por um jogo isolado.

## Validação

| Verificação | Resultado |
| --- | --- |
| `npm test` | 186 testes passando, incluindo `escritorio.test.cjs`, `torcida.test.cjs` e as jogadas do motor em `pitch2d.test.cjs` |
| Simulação longa (todos os países, 4 treinadores, 3 temporadas) | 134 ms por rodada, contra 142 ms antes; relações sempre entre 0 e 100; nenhuma demissão arbitrária; cerca de 5 a 8 invasões festivas por temporada no mundo todo |
| Motor de partidas | Resultados idênticos aos de antes (a anotação visual não entra no evento) |
| Visual (PC 1600×900 e iPhone 13) | Jogadas, câmera lenta, banner por perspectiva, reunião/coletiva e invasão (festa e protesto) sem erros no console |
