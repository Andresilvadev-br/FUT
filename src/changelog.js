/* BRASFC V2 · manifesto de novidades por versão (a tela "Novidades" e o histórico leem daqui).
 * Cada versão: destaques (com a demonstração animada que a tela mostra), novidades, melhorias,
 * otimizações e correções. A mais nova vem primeiro. */
window.BRASFC_CHANGELOG = [
  {
    version: '3.0.2',
    date: '2026-12-26',
    title: "Peneira maior e trocas só do seu time no online",
    summary: "Até 7 garotos por peneira, subida da base sem limite e, no online, cada treinador só vê os controles do próprio time na partida.",
    highlights: [],
    novidades: [],
    melhorias: [
      "Peneira: 10 garotos fazem teste e o treinador pode contratar até 7 por temporada (a base comporta até 16 juniores)",
      "Juniores sobem para o profissional sem limite, mesmo com o elenco cheio"
    ],
    otimizacoes: [],
    correcoes: ["Online: em jogo entre dois treinadores, cada aparelho mostrava o botão de substituições e tática dos dois times; agora só aparece o do seu time"],
  },
  {
    version: '3.0.1',
    date: '2026-12-26',
    title: "Uniformes oficiais fora de casa",
    summary: "O uniforme reserva é sempre o oficial do clube no banco do Brasfoot Next. O treinador escolhe qual oficial usar fora de casa.",
    highlights: [],
    novidades: ["Escalação: \"Uniformes oficiais\" mostra a camisa titular, a reserva e a terceira do banco; toque na reserva ou na terceira para o time usar fora de casa (se ela se confundir com o mandante, a partida troca pelo oficial que contrasta)"],
    melhorias: [],
    otimizacoes: [],
    correcoes: ["A escolha de cor do uniforme reserva (3.0.0) substituía a camisa reserva oficial do clube; saiu, e carreiras com uma cor escolhida voltam à camisa oficial do banco"],
  },
  {
    version: '3.0.0',
    date: '2026-12-26',
    title: "Capitão, batedores e uniforme reserva",
    summary: "Escolha o capitão e quem bate pênalti, falta e cada escanteio, monte o uniforme reserva e jogue no celular sempre em pé, com telas feitas para ele.",
    highlights: [],
    novidades: [
      "Escalação: novo menu \"Capitão e bola parada\" com cinco funções: capitão, pênaltis, faltas, escanteio pela direita e escanteio pela esquerda. Cada uma mostra a nota de cada titular naquela cobrança; o Automático põe o melhor em campo",
      "Quem bate conta no resultado: finalização e frieza no pênalti, técnica na falta direta, cruzamento na bola parada pelos escanteios. O capitão em campo dá até +2 de frieza e concentração ao time; se sair, a braçadeira passa adiante",
      "No gramado da Escalação, a braçadeira (C) marca o capitão",
            "Na partida, o escanteio sai pelo lado sorteado e quem cobra é o batedor daquele lado (aparece no lance)",
      "Celular só em pé: a tela não gira mais; se o aparelho for deitado, um aviso pede para voltar à vertical. No tablet a escolha continua em Opções"
    ],
    melhorias: [
      "Celular: o Mercado da carreira offline usa a mesma lista em cartões do online, sem cabeçalhos encavalados nem nomes cortados",
      "Celular: Elenco com o painel do clube em um cartão que abre e fecha no topo, e as colunas da tabela de volta",
      "Celular em pé: Escalação, Times e trocas na partida com o campo vertical, maior e sem nomes encavalados",
      "Celular: botões, abas, cabeçalhos de tabela e links com área de toque de 44 px; letras pequenas sobem para 11–12 px",
      "Partida em pé: campo maior, estatísticas logo abaixo e os lances ocupando o resto da tela, sem sobrepor; em celular pequeno as estatísticas ficam resumidas",
      "Partida em pé: pausar, velocidades, lance em 1x e tela de jogo numa linha só, com botões de 44 px",
      "Trocas no celular: as vagas livres do campo só aparecem quando você escolhe um jogador (a do expulso continua à vista), sem encavalar com os nomes",
      "Base no celular: valores do investimento sem quebrar o \"/rodada\" no meio"
    ],
    otimizacoes: [],
    correcoes: [
      "Online no celular: cabeçalhos \"Overall\" e \"Energia\" do Elenco não se encostam mais"
    ],
  },
  {
    version: '2.33.1',
    date: '2026-12-26',
    title: "Contratações sem teto de verba",
    summary: "Online: a verba de transferências que voltava na segunda temporada saiu de vez. Contratar só depende do dinheiro em caixa.",
    highlights: [],
    novidades: [],
    melhorias: ["Online: contratações nunca têm teto de verba, em nenhuma temporada; só o caixa limita (o teto da folha salarial continua)"],
    otimizacoes: [],
    correcoes: ["Online: a partir da segunda temporada a diretoria voltava a impor uma verba de transferências; ligas em andamento ficam sem esse teto ao abrir"],
  },
  {
    version: '2.33.0',
    date: '2026-12-26',
    title: "Preços e salários mais pé no chão",
    summary: "Valor de mercado com teto de 120 mi (só os melhores do mundo chegam perto) e salários dos jogadores pela metade. Receitas dos clubes continuam iguais.",
    highlights: [],
    novidades: [],
    melhorias: ["Valor de mercado sobe mais devagar com a força: 70 ≈ 10 mi, 80 ≈ 23 mi, 90 ≈ 53 mi; acima de 80 mi o preço amortece e nunca passa de 120 mi", "Salário dos jogadores pela metade (um jogador de 89 de força passa de cerca de 2,9 mi para 1,4 mi por mês)", "Saves e ligas online em andamento são convertidos uma vez ao abrir: contratos atuais, pré-contratos e propostas com o salário novo", "TV, patrocínio, bilheteria e caixa dos clubes não mudam: sobra mais dinheiro para contratar"],
    otimizacoes: [],
    correcoes: [],
  },
  {
    version: '2.32.3',
    date: '2026-12-26',
    title: "Dono da liga encerra a temporada",
    summary: "No online, só o dono da liga adianta a rodada e agora também pode encerrar a temporada e começar a próxima na hora.",
    highlights: [],
    novidades: ["Online: botão \"Encerrar temporada\" para o dono da liga: o que falta do calendário é simulado na hora (seus jogos com a escalação salva) e a temporada seguinte começa"],
    melhorias: ["Online agendado: \"Jogar agora\" e \"Começar próxima temporada\" são só do dono da liga, sem votação dos outros treinadores"],
    otimizacoes: ["Online: temporada longa é encerrada em partes no servidor, sem estourar o tempo de um pedido"],
    correcoes: [],
  },
  {
    version: '2.32.2',
    date: '2026-12-26',
    title: "Virada de temporada online sem travar",
    summary: "No modo agendado, a temporada nova começa de verdade: semanas sem jogo passam na hora e o dono da liga pode jogar agora sozinho.",
    highlights: [],
    novidades: ["Online agendado: o dono da liga toca em \"Jogar agora\" (ou \"Começar próxima temporada\") e a rodada começa, sem esperar os outros"],
    melhorias: ["Online agendado: quando o cronômetro zera, a partida começa; as semanas sem jogo e a virada de temporada passam no mesmo horário", "Online agendado: temporada encerrada no meio da sessão recomeça no horário seguinte, não no outro dia", "Online: na votação para antecipar, quem está sem clube ou sumiu há 48 h não conta"],
    otimizacoes: [],
    correcoes: ["Online agendado: com treinador sem clube na liga, cada semana vazia gastava um horário e parecia que a rodada não iniciava"],
  },
  {
    version: '2.32.1',
    date: '2026-12-25',
    title: "Intervalo no celular e rodada que não trava",
    summary: "A janela do intervalo volta a abrir no celular com o campo animado, e uma queda do servidor no fim da rodada não trava mais a liga.",
    highlights: [],
    novidades: [],
    melhorias: ["Online: no intervalo, o botão diz \"Pronto para o 2º tempo\""],
    otimizacoes: ["Online: teste automático da partida ao vivo no navegador (trocas, intervalo e fim da rodada)"],
    correcoes: ["Online no celular: a janela do intervalo (trocas e Pronto) não abria com o Ultra Pitch", "Online: se o servidor caísse no meio do fechamento da rodada, a liga travava com \"Esta rodada já foi encerrada\"; agora ele termina o fechamento sem repetir a rodada", "Online: o cabeçalho do banco não gruda mais \"Reservas\" no contador de trocas"],
  },
  {
    version: '2.32.0',
    date: '2026-12-24',
    title: "Partida online ao vivo sem falhas",
    summary: "Ligas longas sem travar, trocas que não se perdem, intervalo que respeita o Pronto, parada médica, acréscimos ao vivo e estatísticas no tempo da animação.",
    highlights: [],
    novidades: ["Online: prepare várias trocas e confirme juntas, numa parada só; o banco mostra trocas e paradas restantes", "Online: parada médica quando um jogador do seu time se machuca com o auxiliar desligado; você escolhe quem entra ou o reserva da posição entra em 20 s"],
    melhorias: ["Online: o segundo tempo começa na hora quando todos os treinadores tocam em Pronto", "Online: acréscimos jogados ao vivo, no mesmo ritmo do jogo", "Online: estatísticas e barra de tempo acompanham o minuto da animação, sem adiantar lances", "Online: a janela do intervalo abre quando a animação chega ao intervalo", "Online: avisos de quando o auxiliar comanda o seu time", "Online: ligas novas com 45 segundos por tempo como padrão"],
    otimizacoes: [],
    correcoes: ["Online: ligas com a temporada avançada não travam mais com \"Erro no servidor da carreira\" ao fechar a rodada (o servidor estourava a memória); o save ficou cerca de 40% menor", "Fim de rodada não trava mais quando todas as propostas de patrocínio de um clube foram retiradas", "Online: trocas não somem mais quando as 3 paradas já foram usadas; o jogo recusa e avisa", "Online: o botão Pronto do intervalo agora funciona", "Online: no máximo 3 pausas por rodada somando todos os treinadores", "Online: mudança recusada pelo motor agora aparece na tela", "Online: a disputa de pênaltis ao vivo não é mais cortada no meio"],
  },
  {
    version: '2.31.0',
    date: '2026-12-22',
    title: "UltraPitch com realismo de verdade",
    summary: "A partida 2.5D ficou parecida com futebol de verdade: atletas com físico, bola com física, arbitragem, bola parada, cerimônias e pênaltis ao vivo. O placar continua sendo o do motor.",
    highlights: [],
    novidades: ["Pênaltis ao vivo: no mata-mata empatado, a disputa é mostrada cobrança por cobrança, com o mesmo resultado da súmula", "Cerimônias: cumprimentos e cara ou coroa em todo jogo; hino e foto oficial em final, clássico e jogo de seleção; troca de camisas e agradecimento à torcida no fim", "Jogadas novas: tabelinha, bola enfiada, bicicleta, peixinho, voleio, cavadinha, drible no goleiro, falta direta por cima da barreira, falta ensaiada e escanteio curto", "Goleiro defende de vários jeitos: encaixa, espalma, ponta dos dedos, com a perna ou saindo no abafa", "O motor registra lateral, tiro de meta, falta direta, mão na bola e cera, e a animação mostra o que ele marcou"],
    melhorias: ["Atletas com velocidade, aceleração e fôlego dos atributos; cansaço no fim do jogo e cãibras depois dos 70'", "Bola com curva, quique, domínio que escapa, desvio na perna do zagueiro e gramado molhado na chuva", "Arbitragem: lei da vantagem, falta tática, reclamação em volta do árbitro e placa de acréscimos", "Sem a bola: linha de impedimento que sobe, reposição do goleiro, tiro de meta curto e laterais", "Contexto do placar: quem perde adianta o time, quem ganha faz cera e ouve vaia, goleiro vai para a área no último escanteio", "Entre os lances: parada para hidratação no calor, lamento da chance perdida e festa depois da defesa"],
    otimizacoes: [],
    correcoes: ["Placas de publicidade legíveis", "Faixas da torcida não ficam mais cobertas por bandeiras nem por cadeiras vazias", "Sem corrida mais rápida que um velocista, passe gigante rasteiro ou bola alçada do meio-campo", "Menos jogadores empilhados no mesmo lugar"],
  },
  {
    version: '2.30.0',
    date: '2026-12-22',
    title: "Online redesenhado, venda imediata e painel da liga",
    summary: "Modo online com navegação nova em 5 áreas, nada cortado em nenhuma tela, venda de jogadores na hora e configuração completa da liga pelo dono.",
    highlights: [],
    novidades: ["Online: venda imediata de jogadores; um clube do computador compra na hora e você recebe 80% do valor de mercado", "Online: o dono da liga configura calendário, quantidade de rodadas, horários, pausa, duração dos tempos e vagas num painel só", "Online: verbas por temporada; da próxima temporada em diante, tetos de transferências e salários pelo porte e pelo caixa de cada clube"],
    melhorias: ["Online no celular: barra fixa com Central, Equipe, Jogar, Mercado e Mais; deitado, um trilho lateral", "Online no PC: menu lateral em grupos que pode ser recolhido", "Central do Clube reorganizada: próxima partida com a ação certa e lista do que falta resolver", "Partidas: forma recente, filtro por resultado e súmula de qualquer jogo", "Mercado no celular em cartões com nome, força, clube, idade, valor e salário", "Times no celular: seletor de clube ao lado de país e divisão"],
    otimizacoes: ["Online: auditoria visual automática em 19 tamanhos de tela, do celular de 320px ao monitor 2560px"],
    correcoes: ["Online: nomes de clubes, jogadores e treinadores não são mais cortados com reticências; o texto quebra linha", "Online no celular: rótulos pequenos demais ficaram legíveis", "Online: Excluir liga não fica mais colado ao botão Jogar"],
  },
  {
    version: '2.29.1',
    date: '2026-12-21',
    title: "Novidades com rolagem no celular",
    summary: "A janela de novidades cabe na tela do celular, rola por dentro e o botão de continuar fica sempre visível.",
    highlights: [],
    novidades: [],
    melhorias: [],
    otimizacoes: [],
    correcoes: ["Celular (iPhone): a janela de novidades não rolava e escondia o botão de continuar; agora ela cabe na tela, a lista rola e o botão fica sempre visível"],
  },
  {
    version: '2.29.0',
    date: '2026-12-21',
    title: "Online mais vivo e tela inicial nova no celular",
    summary: "Tela inicial própria no celular, animações e toques maiores no modo online e empréstimos da liga quitados.",
    highlights: [],
    novidades: ["Celular: tela inicial nova, com estádio animado, Jogar Online, continuar carreira e notícias", "Na primeira abertura, o jogo pergunta se você quer jogar em pé ou deitado", "Online: escolha o movimento em Opções (Automático, Desativado, Reduzido, Equilibrado ou Ultra Motion X) e ligue ou desligue a vibração", "Escalação online: ao escolher ou arrastar um jogador, cada vaga mostra se ele encaixa, joga adaptado ou improvisado"],
    melhorias: ["Online: a tabela mostra quem subiu e quem caiu, e o dinheiro conta até o valor novo", "Online: menu com marcador que desliza e troca de tela pelo lado da aba", "Online no celular e no tablet: botões e áreas de toque maiores e textos mais legíveis", "Online: os empréstimos bancários dos treinadores foram quitados pela liga, sem descontar do caixa"],
    otimizacoes: ["Online: ações enviadas ao servidor não vão duas vezes com um toque duplo"],
    correcoes: ["Partida ao vivo online deitado: no intervalo, os botões não ficam mais por cima das reservas"],
  },
  {
    version: '2.28.2',
    date: '2026-12-20',
    title: "Transferências sem teto",
    summary: "Contratações usam todo o saldo em caixa; o teto da folha salarial continua separado.",
    highlights: [],
    novidades: [],
    melhorias: ["Transferências sem teto: compras, luvas, empréstimos e opções de compra podem usar todo o saldo em caixa", "O teto da folha salarial continua separado; a reunião com a diretoria serve para pedir um teto maior"],
    otimizacoes: [],
    correcoes: [],
  },
  {
    version: '2.28.1',
    date: '2026-12-20',
    title: "Compras online sem volta",
    summary: "Contratação online não desfaz mais depois de parecer concluída; criar conta não bloqueia por erros de senha.",
    highlights: [],
    novidades: [],
    melhorias: ["Criar conta: errar a senha ou escolher um nome já usado não bloqueia mais"],
    otimizacoes: [],
    correcoes: ["Online: a contratação não aparece como concluída e depois volta; se o clube pedir outro valor, a janela mostra o preço novo para confirmar"],
  },
  {
    version: '2.28.0',
    date: '2026-12-20',
    title: "Verbas da diretoria",
    summary: "Verba de transferências e teto da folha salarial separados, com reunião com a diretoria para pedir mais.",
    highlights: [],
    novidades: ["Finanças agora mostra duas verbas separadas: a de transferências (compras, luvas, empréstimos) e o teto da folha salarial", "Reunião com a diretoria: peça mais verba para contratações ou um teto maior para a folha (até 3 por temporada)", "Remaneje dinheiro entre as duas verbas a qualquer momento"],
    melhorias: ["Vendas reforçam a verba de transferências", "A janela de oferta mostra a verba disponível e a folga na folha"],
    otimizacoes: [],
    correcoes: [],
  },
  {
    version: '2.27.2',
    date: '2026-12-20',
    title: "Contratações online confiáveis",
    summary: "No modo online, a compra de jogadores da IA confere o preço com o servidor antes de confirmar.",
    highlights: [],
    novidades: [],
    melhorias: ["A carreira online se atualiza sozinha quando outro treinador mexe na liga, sem esperar a próxima rodada"],
    otimizacoes: [],
    correcoes: ["Contratar jogadores de clubes da IA no online não falha mais com “O clube vendedor não aceita esse valor”: se o preço mudou, a oferta mostra o valor oficial já preenchido", "A animação de contratado só aparece depois que o servidor confirma a compra"],
  },
  {
    version: '2.27.1',
    date: '2026-12-20',
    title: "Elenco rola no celular",
    summary: "No modo online, deslizar o dedo sobre a lista do Elenco volta a rolar a tela.",
    highlights: [],
    novidades: [],
    melhorias: [],
    otimizacoes: [],
    correcoes: ["Elenco online no celular: deslizar sobre a lista de jogadores agora rola a página até o fim"],
  },
  {
    version: '2.27.0',
    date: '2026-12-20',
    title: "Economia realista",
    summary: "Caixa, salários, patrocínios, TV e valores dos jogadores agora em reais de clube de verdade, inclusive nas ligas online em andamento.",
    highlights: [],
    novidades: ["Economia em escala real: folha de clube grande na casa dos R$ 10 milhões por mês, caixa de dezenas de milhões e craques valendo centenas de milhões", "Carreiras salvas e ligas online são convertidas automaticamente uma única vez, sem perder nada"],
    melhorias: ["Valor dos jogadores com curva mais suave no topo", "Ingresso entre R$ 10 e R$ 500, referência de R$ 60", "Valores acima de R$ 1 bilhão aparecem como bilhão", "Ao vivo online sem pulos: a animação acompanha o servidor e o intervalo dura 15 segundos"],
    otimizacoes: [],
    correcoes: ["O segundo tempo online não é mais simulado de uma vez depois do intervalo", "Ao vender um titular e ficar sem 11 disponíveis, juniores ou jogadores livres são chamados e o time não perde por W.O."],
  },
  {
    version: '2.26.13',
    date: '2026-12-20',
    title: "Sincronização online sem avisos falsos",
    summary: "O aviso de resultado só aparece quando a rodada termina de verdade, e a sincronização não tira mais o treinador da tela em que está.",
    highlights: [],
    novidades: [],
    melhorias: [],
    otimizacoes: [],
    correcoes: ["O aviso 'Resultado oficial atualizado' aparecia a cada reconexão, mesmo sem rodada jogada; agora só aparece quando a rodada termina.", "Ao sincronizar com a liga (reconexão ou ação de outro treinador), o jogo não volta mais sozinho para a Central do clube."],
  },
  {
    version: '2.26.12',
    date: '2026-12-20',
    title: "Imersão online: notícias, atividades e pressão da diretoria",
    summary: "A Central do clube online ganha notícias, atividades da liga, situação no cargo com ultimato de meta e prazo, negócios concluídos no Mercado e o treinador de cada clube nas tabelas.",
    highlights: [],
    novidades: ["Central de notícias: manchetes variadas a partir de fatos reais da carreira (transferências, clássicos, zebras, goleadas, eliminações, sequências, títulos, demissões e ultimatos), com prioridade para os treinadores humanos.", "Central de atividades: linha do tempo da liga com filtros de jogos, mercado, treinadores e diretoria.", "Situação no cargo: risco de demissão, confiança da diretoria, meta da temporada e últimas avaliações.", "Ultimato com meta e prazo (por exemplo, 5 pontos em 4 partidas), calculado pelos próximos adversários e pela paciência do clube, com barra de progresso: cumprido devolve a confiança; falho, demite.", "Avaliações da diretoria a cada quarto de temporada; a de meio de temporada considera meta, posição, forma, torcida, investimentos e eliminações.", "Mercado: aba Concluídas com origem, destino, valor, data e treinador responsável de cada negócio.", "Tabelas online mostram o treinador de cada clube, com destaque e indicador online para os humanos."],
    melhorias: ["Transferências repercutem: vender um dos três melhores irrita a torcida, reforço acima do nível do elenco anima, e o reforço brilha ou decepciona depois de cinco jogos.", "Evolução dos jogadores ajustada: ganho por partida 4,1 e por treino 1,7, mantendo o teto de 5 por temporada."],
    otimizacoes: [],
    correcoes: [],
  },
  {
    version: '2.26.11',
    date: '2026-12-20',
    title: "Limite de treinadores ajustável",
    summary: "O dono da liga pode mudar o limite de treinadores a qualquer momento, inclusive com a liga em andamento.",
    highlights: [],
    novidades: ["Limite de treinadores ajustável: na sala da liga, o dono escolhe de 2 a 20 treinadores, mesmo com a temporada em andamento (nunca abaixo de quem já está na liga)."],
    melhorias: ["Painel da liga: o botão Configurar leva direto à sala, e a liga cheia indica como aumentar o limite para aceitar novos pedidos."],
    otimizacoes: [],
    correcoes: [],
  },
  {
    version: '2.26.10',
    date: '2026-12-20',
    title: "Painel da liga e clima do clube",
    summary: "Quem cria a liga vê e responde os pedidos de entrada direto na tela inicial do online, e a Central do clube mostra a confiança da diretoria, torcida, imprensa e o entrosamento.",
    highlights: [],
    novidades: ["Painel da liga na tela inicial do online: treinadores, quem está online e pedidos para entrar com Aceitar e Recusar", "Clima do clube na Central: diretoria, torcida, imprensa, vestiário, entrosamento e afinidade tática"],
    melhorias: ["Pedido para entrar na liga também aparece nas Pendências da tela inicial"],
    otimizacoes: [],
    correcoes: ["Quem só pediu para entrar numa liga em andamento não ocupa mais vaga de treinador", "Aceitar um treinador respeita o limite de treinadores da liga"],
  },
  {
    version: '2.26.9',
    date: '2026-12-20',
    title: "Equilíbrio e acabamento do modo online",
    summary: "Evolução dos jogadores e vantagens do treinador rebalanceadas, com janelas online mais estáveis.",
    highlights: [],
    novidades: [],
    melhorias: ["Evolução dos titulares de 2 a 5 pontos por temporada, com limite anual de 5", "Afinidade tática e bônus de boa fase limitados a 2 pontos", "Nome da formação dos titulares no painel do clube"],
    otimizacoes: [],
    correcoes: ["Janelas do modo online não repetem a animação durante atualizações", "Pedido de entrada na liga adaptado ao celular"],
  },
  {
    version: '2.26.8',
    date: '2026-12-20',
    title: "Online com cara de jogo no celular",
    summary: "O modo online no celular em pé ficou compacto: menu embaixo, topo numa linha e sem zoom ao digitar.",
    highlights: [],
    novidades: ["Menu do online fixo embaixo da tela no celular, com ícone e nome"],
    melhorias: ["Topo do online numa linha só: clube, caixa, relógio da rodada e botão principal", "Textos, botões e listas mais compactos no celular, sem títulos grandes", "Sem destaque azul ao tocar e sem selecionar texto sem querer"],
    otimizacoes: [],
    correcoes: ["O iPhone não dá mais zoom ao tocar na pesquisa e nos filtros do online", "Números do Elenco alinhados no celular"],
  },
  {
    version: '2.26.7',
    date: '2026-12-20',
    title: "Mercado online com filtros e lista",
    summary: "O Mercado online agora começa nos filtros e mostra a lista depois, no celular o topo ficou mais compacto e as telas não piscam ao entrar.",
    highlights: [],
    novidades: ["Mercado online em duas etapas: Filtros (posição, lado, overall, idade, valor, caixa, salário, características, liga, clube, nacionalidade e marcadores) e Lista", "Lista do Mercado em tabela compacta com força em destaque, gols, assistências, valor e salário, com ordenação", "Filtro Contrato a terminar em 6 meses: pré-contrato sem pagar nada ao clube"],
    melhorias: ["Celular em pé: cabeçalho do online mais baixo, sem margem repetida no topo", "Mercado cabe nos celulares pequenos"],
    otimizacoes: [],
    correcoes: ["Patrocinadores e outras telas online não piscam mais quando escudos, uniformes ou amigos chegam", "Pré-contrato aparece como sem custo e não some com os filtros de preço"],
  },
  {
    version: '2.26.6',
    date: '2026-12-20',
    title: "Escudos online e entrada em liga em andamento",
    summary: "Escudos dos clubes em todo o modo online e treinadores entrando em ligas que já começaram, com aprovação do dono.",
    highlights: [],
    novidades: ["Liga em andamento: treinadores novos pedem um clube livre e entram assim que o dono aceitar", "Dono da liga recebe uma janela com o pedido ao entrar na carreira (Aceitar, Recusar ou Depois)"],
    melhorias: ["Escudos chegam primeiro, num pacote pequeno, e ficam guardados no aparelho"],
    otimizacoes: [],
    correcoes: ["Escudos dos clubes aparecem na Central Online, no lobby e na escolha de clube"],
  },
  {
    version: '2.26.5',
    date: '2026-12-20',
    title: "Online mais rápido",
    summary: "As ações da carreira online agora respondem na hora: a tela muda no mesmo instante e o salvamento no servidor acontece em segundo plano.",
    highlights: [],
    novidades: ["Ações online respondem na hora, sem esperar o servidor, com envio em lote e na ordem", "Estou pronto e Cancelar pronto mudam a tela no mesmo instante"],
    melhorias: ["Durante a rodada ao vivo, mudanças são barradas na hora com aviso claro", "Nomes de clube em uma linha na tabela de Competições no celular"],
    otimizacoes: [],
    correcoes: ["Janela de evento (como a reunião de início de trabalho) não reabre sozinha durante a rodada ao vivo", "Aviso Desfeito não aparece mais ao tentar mudar algo com a rodada rolando"],
  },
  {
    version: '2.26.4',
    date: '2026-12-20',
    title: "CT, Base e Estádio no visual online",
    summary: "As telas de CT, Base e Estádio da carreira online ganharam o mesmo visual das outras telas online.",
    highlights: [],
    novidades: ["Base online com resumo: juniores, prontos para subir, melhor força e investimento"],
    melhorias: ["Abas do CT e da Base em formato de pílula, com contadores", "Painéis do CT, da Base e do Estádio com o acabamento escuro do online"],
    otimizacoes: [],
    correcoes: ["Abas de melhorias do Estádio sem texto no celular", "Botões de investimento da Base cortando o texto no celular"],
  },
  {
    version: '2.26.3',
    date: '2026-12-20',
    title: "Online: Times, Ranking e História no visual novo",
    summary: "Times, Ranking e História do modo online agora seguem o visual da Central do Clube.",
    highlights: [],
    novidades: ["História online: sua trajetória (aproveitamento, campanha, gols e títulos), treinadores humanos da liga, títulos por temporada e transferências com entrada e saída do seu clube.", "Times online: cartão do clube com posição, força, elenco e saldo, e abas Elenco, Escalação, Treinador e Mercado de treinadores."],
    melhorias: ["Ranking online com seletores e tabelas no visual novo; no celular os filtros ficam lado a lado.", "Times no celular: a lista de clubes vira uma faixa rolável em vez de uma coluna longa."],
    otimizacoes: [],
    correcoes: [],
  },
  {
    version: '2.26.2',
    date: '2026-12-20',
    title: "Online: Elenco, Escalação e Mercado no visual novo",
    summary: "Elenco, Escalação e Mercado do modo online agora seguem o visual da Central do Clube.",
    highlights: [],
    novidades: ["Elenco online: números do elenco (força, energia, idade e valor), alertas com atalho (lesões, cansaço, contratos) e filtro por setor.", "Mercado online: saldo, janela, observados e propostas no topo, abas em destaque e filtros no novo visual."],
    melhorias: ["Escalação online com banco, disponíveis e tática no mesmo visual escuro da Central."],
    otimizacoes: [],
    correcoes: ["Elenco online no computador: a coluna lateral do clube aparecia espremida e embaralhada."],
  },
  {
    version: '2.26.1',
    date: '2026-12-20',
    title: 'Online: Agenda, Competições, Finanças e excluir ligas',
    summary: 'Agenda, Competições e Finanças do modo online ganharam o visual novo, e quem criou uma liga agora pode excluí-la.',
    highlights: [],
    novidades: ['Excluir liga: o dono apaga a liga (sala de espera, em andamento ou encerrada) digitando o nome para confirmar. Quem estiver jogando volta para a Central Online com o aviso.', 'Agenda online: confronto em destaque, campanha com aproveitamento, filtro por competição e cartões de próximos jogos e resultados.', 'Competições online: abas com as suas competições e painel da campanha (posição, pontos, saldo, forma e distância para o líder).'],
    melhorias: ['Finanças online no mesmo visual da Central do Clube.', 'Botões da agenda empilhados em celulares pequenos, sem cortar.'],
    otimizacoes: [],
    correcoes: ['Ao excluir uma liga, os saves dela também são apagados do servidor.'],
  },
  {
    version: '2.26.0',
    date: '2026-12-20',
    title: 'BRASFC Online — Next Generation',
    summary: 'O modo online ganhou identidade própria: nova Central Online, nova Central do Clube, criador de carreira em etapas e ligas com até 20 treinadores.',
    highlights: [],
    novidades: ['Central Online: próximo compromisso com contagem regressiva, pendências, suas carreiras e salas de espera numa tela só.', 'Central do Clube: confronto da rodada, pendências do elenco, minitabela, últimos resultados, atalhos e troca rápida entre carreiras.', 'Criador de carreira em etapas (Identidade, Países, Calendário e Revisão), com até 20 treinadores por liga.', 'Mercado online: comparação do jogador com o melhor do seu elenco na mesma posição.', 'Indicador de salvamento no topo: Salvando, Salvo ou Desfeito quando o servidor recusa uma mudança.'],
    melhorias: ['Escalação avisa quando a rodada está sendo jogada ou quando você já confirmou o pronto, com o botão certo para resolver.', 'Ficha do jogador do mercado abre por cima da lista no computador, já com os botões de oferta.', 'Escudos e uniformes ficam guardados no aparelho: entrar numa liga online baixa só o estado do jogo.'],
    otimizacoes: ['Lista de carreiras traz os cartões de cada liga em uma única chamada ao servidor.'],
    correcoes: ['Mercado no celular em pé voltou a mostrar o nome e o valor dos jogadores.', 'Jogadores não ficam mais sobrepostos no campo da escalação online no celular.', 'Nome do estilo do estádio não aparece mais repetido.', 'Sala de espera abre no topo depois de criar a carreira.']
  },
  {
    version: '2.25.3',
    date: '2026-12-19',
    title: 'Layout sem cortes na barra lateral e no menu',
    summary: 'A barra do clube e o menu de cima cabem inteiros em qualquer tamanho de janela.',
    highlights: [],
    novidades: [],
    melhorias: ['Elenco ordenado por G, L, Z, M e A: laterais esquerdos e direitos aparecem juntos.'],
    otimizacoes: [],
    correcoes: ['Barra lateral do clube não corta mais o botão de mensagens, as porcentagens, a reunião e os objetivos.', 'Card do próximo jogo não fica mais esmagado em telas baixas; a barra rola quando falta altura.', 'Todas as abas do menu de cima cabem na tela, inclusive Estádio, sem ficar escondidas.']
  },
  {
    version: '2.25.2',
    date: '2026-12-19',
    title: 'Posições G, L, Z, M e A e lado no elenco e no mercado',
    summary: 'Elenco e mercado mostram a posição de origem de cada jogador em cinco grupos: Goleiro, Lateral, Zagueiro, Meia e Atacante. A escalação continua com as funções táticas.',
    highlights: [],
    novidades: ['Elenco, ficha do jogador, propostas e mercado exibem G, L, Z, M ou A; passando o mouse aparece a função tática.', 'Filtro de posição do mercado com os cinco grupos de origem; posições secundárias aparecem ao lado (ex.: Z / L).', 'Mercado ganhou a coluna Lado (D, E ou A), com o pé preferido que o banco do Brasfoot Next traz para cada jogador.'],
    melhorias: ['A ficha do jogador mostra a posição de origem e a função tática juntas. Filtros antigos por posição tática continuam valendo.'],
    otimizacoes: [],
    correcoes: []
  },
  {
    version: '2.25.1',
    date: '2026-12-18',
    title: 'World Online: relógio real e experiência mobile',
    summary: 'Partidas online continuam no servidor, sem replay obrigatório. Duração por tempo configurável e até 30 rodadas por dia.',
    highlights: [],
    novidades: ['Duração de 10, 20, 30 ou 45 segundos por tempo, com intervalo de 20 segundos e configuração exclusiva do administrador.', 'Até 30 rodadas por dia, sessões consecutivas ou temporada completa.'],
    melhorias: ['Ao entrar na liga, acompanhe a partida em andamento ou confira o último resultado oficial.'],
    otimizacoes: ['Entrada paralela, reaproveitamento de estados atualizados, envio direto do save comprimido e menos consultas ao banco.'],
    correcoes: ['Cabeçalho e campos de horário respeitam as áreas seguras do celular; removidos os controles de velocidade do online.']
  },
  {
    version: '2.25.0',
    date: '2026-12-18',
    title: 'BRASFC World renovado: nova central online e calendário flexível',
    summary: 'O online ganhou uma central própria, um seletor de clubes completo e um calendário que se adapta à turma: horários fixos, sessão com início marcado ou maratona. E a rodada pode ser adiantada quando todo mundo topar.',
    highlights: [
      { demo: 'steps', title: 'Nova central online', text: 'Entrar, ligas, convites, nuvem e conta agora ficam em páginas separadas, mais fáceis de achar no PC e no celular.' },
      { demo: 'steps', title: 'Seletor de clubes', text: 'Escolha país, clube e competição com setas ou digitando o nome. Cada clube mostra ataque, meio e defesa calculados pelo servidor, estrelas comparando com os outros clubes da carreira e se ainda está livre.' },
      { demo: 'steps', title: 'Jogar agora por votação', text: 'Cada treinador confirma ou retira o voto para adiantar a próxima rodada. Precisa de todos, inclusive de quem criou a carreira; depois disso, os horários seguintes se ajustam a partir do início real.' }
    ],
    novidades: [
      'Carreira agendada com 1, 2 ou 3 horários por dia (Brasília), sessão de até dez rodadas com início marcado e intervalo, ou maratona.',
      'Se uma rodada atrasar, as seguintes andam junto, sem sobrepor e respeitando a pausa.',
      'Quem para de assistir passa o time para o auxiliar e retoma o controle ao voltar.',
      'Carreiras agendadas novas gastam menos energia dos jogadores entre rodadas próximas.'
    ],
    melhorias: ['A latência mostrada vem das respostas reais do servidor, em milissegundos.', 'As decisões durante o jogo ao vivo chegam mais rápido.'],
    otimizacoes: ['Menos leituras e gravações no servidor por comando; compressão e conferência do save em paralelo.'],
    correcoes: []
  },
  {
    version: '2.24.0',
    date: '2026-12-16',
    title: 'BRASFC World: carreira online com os amigos',
    summary: 'Agora dá para jogar a mesma carreira com os amigos, cada um no seu aparelho. O servidor joga as rodadas e guarda tudo, as partidas dos treinadores são ao vivo para todos ao mesmo tempo, e dá para negociar jogadores entre vocês. Para chamar alguém, é só mandar o link no WhatsApp.',
    highlights: [
      { demo: 'steps', title: 'Convite pelo WhatsApp', text: 'Crie a carreira em Online, toque em Enviar no WhatsApp e mande para quem quiser. Quem abre o link cai direto na sala (se não tiver conta, cria na hora e entra), escolhe o clube e pronto.' },
      { demo: 'steps', title: 'Rodada ao vivo para todos', text: 'Os jogos dos treinadores passam ao mesmo tempo em todos os aparelhos. A velocidade é votada, cada um tem duas pausas, e no intervalo todo mundo mexe no time antes do segundo tempo.' },
      { demo: 'steps', title: 'Negociação entre treinadores', text: 'Faça uma proposta pelo jogador do seu amigo. Ele aceita, recusa ou pede mais; se você topar, o servidor faz a transferência na hora, igual para todos.' }
    ],
    novidades: [
      'Carreiras online: modo Clássico (a rodada roda quando todos confirmam) e Agendado (1, 3, 5 ou 10 rodadas por dia, em horário de Brasília, com ou sem todos online).',
      'Sala com convite por link e por código, escolha de clube e até 10 treinadores.',
      'Propostas e contrapropostas entre treinadores, com a transferência conferida pelo servidor.',
      'Quem some por 48 horas não trava a rodada (o auxiliar escala o time); com 72 horas a diretoria demite.'
    ],
    melhorias: [
      'Telas online com visual novo: cartões das carreiras, sala com os assentos dos treinadores, escudo e força de cada clube e anel de prontos na espera.',
      'Funciona no celular, deitado e em pé.'
    ],
    otimizacoes: ['O aparelho refaz a rodada com o mesmo motor do servidor e confere o resultado, sem baixar a carreira inteira a cada rodada.'],
    correcoes: ['Os nomes dos times não somem mais na lista de jogos ao rever a rodada online.']
  },
  {
    version: '2.23.0',
    date: '2026-12-16',
    title: 'BRASFC World: conta online e carreiras na nuvem',
    summary: 'Chegou a primeira parte do BRASFC World Online: crie sua conta e guarde suas carreiras na nuvem para continuar de onde parou no computador, no celular ou no navegador. É a porta de entrada do multiplayer online, que vem nas próximas atualizações. O jogo continua funcionando 100% offline para quem não quiser conta.',
    highlights: [
      { demo: 'steps', title: 'Sua conta online', text: 'No menu principal, Online: crie a conta com nome de usuário e senha. Você recebe um código de recuperação, mostrado uma única vez, para voltar à conta se esquecer a senha.' },
      { demo: 'steps', title: 'Carreiras na nuvem', text: 'Envie a carreira e baixe em outro aparelho. Cada carreira mostra se está igual à nuvem ou com alterações não enviadas, e o jogo nunca deixa um aparelho apagar o progresso de outro sem você escolher.' }
    ],
    novidades: [
      'Item Online no menu principal e botão Nuvem na tela Carregar jogo.',
      'Conta com nome de usuário e senha (mínimo de 8 caracteres, com maiúscula, número e caractere especial) e código de recuperação.',
      'Até 10 carreiras na nuvem por conta, com cópia de segurança da versão anterior.',
      'Perfil (nome de exibição e bio), lista de aparelhos conectados com opção de desconectar, troca de senha e exclusão da conta.'
    ],
    melhorias: [
      'Se a mesma carreira mudou em dois aparelhos, o jogo mostra as duas versões (temporada, semana, aparelho e horário) para você escolher qual manter.'
    ],
    otimizacoes: ['A carreira viaja comprimida: um save do Brasil completo cai de cerca de 9 MB para 5 MB.'],
    correcoes: []
  },
  {
    version: '2.22.0',
    date: '2026-12-16',
    title: 'Next Generation em movimento: todas as novidades com o estádio ao vivo',
    summary: 'Uma tela de novidades que não é uma lista: são 15 capítulos, um para cada etapa da Next Generation, cada um com o estádio de verdade rodando e mostrando a novidade acontecendo. As arquiteturas se revezam, os entornos aparecem da vista aérea, a obra sobe no estádio, as jogadas e as comemorações ganham nome na tela e o clima muda na sua frente.',
    highlights: [
      { demo: 'steps', title: '15 capítulos ao vivo', text: 'Ultra Stadium troca de arquitetura a cada poucos segundos, Living World passa pelos entornos vistos do alto, Football Motion e Ultra Celebration mostram o nome da jogada e da comemoração enquanto acontecem, e Ultra Atmosphere vai da manhã à chuva com neblina.' },
      { demo: 'steps', title: 'Do seu jeito', text: 'Avança sozinha ou pelas setas, pelo teclado e deslizando no celular; dá para pausar e pular para qualquer etapa. Abre sozinha uma vez, e depois fica no menu (Next Generation) e no aviso da atualização (Ver tudo em movimento).' }
    ],
    novidades: [
      'Tela Next Generation em movimento: um capítulo por etapa, com o estádio da UltraPitch 2D ao vivo, legenda do que está acontecendo e os números de cada etapa.',
      'No capítulo Ultra Performance, o custo de cada quadro medido no seu próprio aparelho.'
    ],
    melhorias: [
      'O item Next Generation do menu abre a tela em movimento; o aviso da atualização ganhou o botão Ver tudo em movimento.',
      'Relatório da Next Generation: as medições de desempenho agora dizem em que tamanho de tela foram feitas (960×540) e o que muda em telas maiores.'
    ],
    otimizacoes: [],
    correcoes: []
  },
  {
    version: '2.21.0',
    date: '2026-12-16',
    title: 'Next Generation · 15 de 15: atualização concluída',
    summary: 'A Ultra Pitch 2D Next Generation está completa. Em 15 etapas a partida 2.5D ganhou 20 arquiteturas de estádio, 15 entornos vivos, 20 categorias de melhoria, 33 famílias de jogada, 15 comemorações, torcida e beira do campo vivas, abertura de transmissão e clima que muda durante o jogo, sem mexer no motor nem no equilíbrio das partidas.',
    highlights: [
      { demo: 'steps', title: '15 etapas entregues', text: 'Da auditoria da 2.7.0 até aqui, cada etapa saiu numa versão própria e validada. O aviso da atualização agora mostra 15/15 e o resumo do que chegou.' },
      { demo: 'steps', title: 'Relatório de entrega', text: 'Problemas corrigidos, números reais, medições (0,6 ms por quadro nas 20 arquiteturas à noite, 4 jogos no MultiView em 3,1 ms), regras preservadas e limitações conhecidas, tudo num lugar só.' }
    ],
    novidades: [
      'Relatório da Next Generation (docs/next-generation.md).',
      'Aviso da atualização com o estado final: atualização concluída e os números do que foi entregue.'
    ],
    melhorias: [],
    otimizacoes: [],
    correcoes: []
  },
  {
    version: '2.20.0',
    date: '2026-12-16',
    title: 'Next Generation · Etapa 14 de 15: Regras e compatibilidade',
    summary: 'Nada do que já existia foi perdido no caminho: um conjunto de testes confere em toda versão as regras do projeto. Os jogadores de botão e a vista 2.5D continuam o padrão, a tela Clássica do PC segue disponível, o jogo é 100% offline, a animação nunca mexe no resultado do motor e os saves de antes da Next Generation abrem com o estádio de sempre e a mesma economia.',
    highlights: [
      { demo: 'steps', title: 'Seu save de antes continua igual', text: 'Um estádio salvo antes da Next Generation ganha as 14 categorias novas no nível de fábrica do porte dele, escolhe a arquitetura da própria família e mantém exatamente o mesmo público, renda e economia.' },
      { demo: 'steps', title: 'Regras que não podem quebrar', text: 'Botões, 2.5D, Clássico no PC, offline, motor como autoridade, sem emoji, preferências antigas, multiplayer local, MultiView e pacotes gráficos: tudo conferido automaticamente.' }
    ],
    novidades: [
      'Testes de compatibilidade da Next Generation (tests/nextgen-rules.test.cjs): 9 conferências, incluindo um save com o estádio no formato antigo passando pela validação e pela preparação do save.'
    ],
    melhorias: [
      'Números da atualização conferidos em teste: 20 arquiteturas, 15 entornos, 20 categorias de melhoria, 33 famílias de jogada e 15 comemorações.'
    ],
    otimizacoes: [],
    correcoes: []
  },
  {
    version: '2.19.0',
    date: '2026-12-16',
    title: 'Next Generation · Etapa 13 de 15: Validação e testes, e o jogo noturno 14x mais leve',
    summary: 'Toda a Next Generation agora é conferida por um único comando, com o motor real e quadros reais, e gera um relatório. A validação achou dois problemas e os dois foram corrigidos: os refletores dos jogos noturnos pesavam cerca de 10 ms por quadro (agora 0,7 ms) e, no 8x, a bola voltava ao meio-campo depois do gol rápido demais.',
    highlights: [
      { demo: 'steps', title: 'Noite tão leve quanto o dia', text: 'O brilho dos refletores passou a ser desenhado uma vez junto da arquibancada, em vez de uma camada de tela inteira por quadro: de cerca de 10 ms para 0,7 ms por quadro nas 20 arquiteturas, com a mesma imagem.' },
      { demo: 'steps', title: 'Validação completa', text: '231 testes, 20 estádios, 7 climas, torcida, 12 partidas com o motor real em 1x, 4x e 8x (82 mil quadros, nenhum jogador fora do campo, nenhum desfecho escondido) e MultiView com até 8 painéis sem quadro lento.' }
    ],
    novidades: [
      'tools/validate-nextgen.cjs: roda testes, galeria das 20 arquiteturas, climas, torcida e beira do campo, auditoria de jogadas com o motor real e MultiView, e grava relatorio.md e relatorio.json.',
      'Testes de regras da Next Generation: botão e 2.5D como padrão, 100% offline, motor como autoridade, nada de emoji no visual, preferências antigas preservadas, números reais e MultiView sem jogo repetido.'
    ],
    melhorias: [
      'A bola volta ao ponto da saída depois do gol num arco mais natural, sem passar de velocidade real no 8x.'
    ],
    otimizacoes: [
      'Refletores de jogo noturno e de fim de tarde embutidos na camada da arquibancada: média de 0,61 ms por quadro nas 20 arquiteturas à noite (antes cerca de 10 ms).',
      'MultiView medido: 1 jogo 0,7 ms, 4 jogos 3,1 ms (32 MB), 8 painéis 4,5 ms (63 MB), nenhum quadro lento.'
    ],
    correcoes: [
      'Bola que parecia teletransportar para o meio-campo depois do gol em 8x.'
    ]
  },
  {
    version: '2.18.0',
    date: '2026-12-16',
    title: 'Next Generation · Etapa 12 de 15: Ultra Performance, MultiView mais leve',
    summary: 'Com o ritmo de quadros e a resolução adaptativa já entregues nos hotfixes 2.15.x, esta etapa ataca o que sobrava: o MultiView. Cada painel agora guarda as camadas do estádio no tamanho que a câmera dele realmente usa (21% menos memória com 4 jogos) e painéis fora da tela param de desenhar até voltarem a aparecer.',
    highlights: [
      { demo: 'steps', title: 'MultiView mais leve', text: 'Quatro jogos ao mesmo tempo: cerca de 3 ms por quadro para os quatro juntos, nenhum quadro acima de 34 ms e a memória das telas caindo de 42 MB para 33 MB.' },
      { demo: 'steps', title: 'Só desenha o que aparece', text: 'Painel rolado para fora da tela não gasta processamento; volta a desenhar assim que aparece, sem refazer o estádio.' }
    ],
    novidades: [
      'Ferramenta tools/benchmark-multiview.cjs: mede N painéis com quadros reais (custo, quadros lentos, telas criadas e memória) e falha se algum quadro passar de 34 ms.',
      'Contadores de desempenho por painel (montagens do estádio, do estacionamento e quadros pulados) para os testes.'
    ],
    melhorias: [
      'Painéis do MultiView fora da tela não desenham (o jogo e o relógio continuam normalmente).',
      'Ao fechar a tela da partida, as camadas do clima e do mosaico também são liberadas.'
    ],
    otimizacoes: [
      'Folga de resolução das camadas no MultiView ajustada ao zoom real da câmera dos painéis: 4 jogos de 42 MB para 33 MB.',
      'Medido: 1 jogo 0,7 ms por quadro; 4 jogos 3,2 ms; 8 painéis (2 fora da tela) 4,5 ms, sem quadros lentos.'
    ],
    correcoes: []
  },
  {
    version: '2.17.0',
    date: '2026-12-16',
    title: 'Next Generation · Etapa 11 de 15: Ultra Atmosphere, o tempo muda durante o jogo',
    summary: 'O clima e a luz deixaram de ser uma foto parada: no jogo de fim de tarde o céu escurece ao longo da partida e os refletores acendem piscando no segundo tempo, a chuva pode começar num jogo nublado e varia de intensidade com o vento, o gramado vai molhando e junta poças, a neblina passa em bancos e o gramado gasta nas áreas conforme a bola passa. E agora tem jogo de manhã, com sol baixo e sombras longas.',
    highlights: [
      { demo: 'steps', title: 'Luz que muda', text: 'Fim de tarde: o estádio escurece do minuto 35 até o apito final, as sombras esticam e os refletores acendem entre o minuto 52 e o 60, piscando como de verdade. Jogo de manhã com luz morna vinda de lado.' },
      { demo: 'steps', title: 'Chuva, gramado e neblina', text: 'A chuva aperta e alivia, inclinada pelo vento, e pode cair no meio de um jogo nublado. O gramado molha aos poucos (brilho e poças), gasta nas áreas e no círculo central, e a neblina passa em bancos.' }
    ],
    novidades: [
      'Fim de tarde dinâmico: escurece durante o jogo e os refletores acendem no segundo tempo.',
      'Jogos de manhã (parte dos jogos de dia): céu claro, luz morna de lado e sombras longas para o outro lado.',
      'Chuva variável: intensidade oscila, gotas inclinadas pelo vento, e jogos nublados podem virar chuva num minuto sorteado.',
      'Gramado molhado: brilho e poças que aparecem conforme a chuva acumula, e secam devagar quando ela para.',
      'Neblina em bancos que atravessam o estádio com o vento.',
      'Desgaste ao vivo: marcas de grama batida nas áreas e no meio-campo surgem ao longo da partida, mais escuras com o campo molhado.',
      'Ferramenta tools/check-atmosphere.cjs: desenha sete climas e horários, salva as imagens e falha se algum efeito não aparecer.'
    ],
    melhorias: [
      'As sombras dos jogadores esticam no fim de tarde e mudam de lado no jogo de manhã.',
      'O clima é só visual: o motor e o resultado da partida não mudam.'
    ],
    otimizacoes: [
      'Gramado molhado e desgaste ficam em camadas em cache: a cada meio minuto só a marca nova é carimbada.',
      'Custo medido: 0,75 ms por quadro num estádio de 30 mil lugares, 60 fps sem quedas.'
    ],
    correcoes: []
  },
  {
    version: '2.16.0',
    date: '2026-12-16',
    title: 'Next Generation · Etapa 10 de 15: Ultra Cinematic, a abertura da transmissão',
    summary: 'Antes da bola rolar, o jogo agora abre como uma transmissão de TV: uma tomada aérea mostra o estádio inteiro com a esplanada, o estacionamento e as ruas (que as arquibancadas grandes escondiam), os ônibus das duas delegações descem a avenida com batedores e um selo AO VIVO apresenta o estádio e o confronto. Depois os times saem do túnel com as escalações na tela, e os replays dos gols variam o ângulo.',
    highlights: [
      { demo: 'steps', title: 'Tomada aérea com AO VIVO', text: 'Câmera alta e afastada que se aproxima devagar do estádio: dá para ver a praça, o estacionamento, a cidade e os ônibus das delegações chegando. Um toque na tela pula; dá para desligar em Personalizar.' },
      { demo: 'steps', title: 'Escalações e replays em ângulos', text: 'Na entrada pelo túnel, as duas escalações aparecem nas laterais com número e nome, nas cores dos clubes. Cada replay usa um ângulo diferente do anterior: câmera principal, plano aberto ou atrás do gol.' }
    ],
    novidades: [
      'Abertura da transmissão (cerca de 8 segundos) antes da entrada dos times: tomada aérea do estádio e do entorno, com aproximação lenta.',
      'Chegada das delegações: os ônibus dos dois clubes descem a avenida escoltados por viaturas e encostam na baía.',
      'Selo AO VIVO com o nome do estádio e o confronto, nas cores dos clubes.',
      'Quadro das escalações (número e nome) nas laterais durante a entrada pelo túnel.',
      'Replays em três ângulos que se revezam: câmera principal, plano aberto e atrás do gol, com o nome do ângulo no selo.',
      'Nova opção em Personalizar: "Abertura da transmissão (vista aérea, chegada e escalações)".'
    ],
    melhorias: [
      'Um toque na tela pula a abertura e vai direto para a entrada dos times; o relógio da partida só começa depois, como já era na entrada.',
      'A abertura só aparece na tela de um jogo; no MultiView os jogos começam pela entrada, como antes.'
    ],
    otimizacoes: [
      'A vista aérea reaproveita a planta do estádio da câmera normal: o entorno vivo (carros e torcedores chegando) não recomeça na troca de câmera.',
      'As camadas paradas são refeitas só duas vezes (ao entrar e ao sair da tomada aérea), escondidas pela faixa de transição.'
    ],
    correcoes: []
  },
  {
    "version": "2.15.8",
    "date": "2026-12-15",
    "title": "Evolução, economia e identidade dos clubes",
    "summary": "Evolução por treino e partidas, boa fase, patrocínios valorizados, calendário anual e uniformes.",
    "highlights": [],
    "novidades": [],
    "melhorias": [
      "Evolução permanente e bônus temporário de boa fase; receitas de patrocínio ampliadas."
    ],
    "otimizacoes": [
      "Sorteio de confrontos nas temporadas seguintes e preservação dos calendários existentes."
    ],
    "correcoes": [
      "Uniformes contrastantes, cores das torcidas e compatibilidade com partidas salvas."
    ]
  },
  {
    "version": "2.15.7",
    "date": "2026-12-15",
    "title": "Football Realism · Finalizações",
    "summary": "Finalizações de longa distância mais raras e animações coerentes com a região real do chute.",
    "highlights": [],
    "novidades": [],
    "melhorias": [
      "Calibração de chutes de fora da área: 72 de 2806 gols na amostra de mil partidas."
    ],
    "otimizacoes": [
      "Prioriza infiltrações e preserva a probabilidade original das finalizações dentro da área."
    ],
    "correcoes": [
      "Preserva a revisão do motor das partidas em andamento e as otimizações de salvamento da 2.15.6."
    ]
  },
  {
    "version": "2.15.6",
    "date": "2026-12-15",
    "title": "UltraPitch 2D · Lightweight Checkpoint",
    "summary": "Durante as partidas, grava apenas o progresso da rodada em vez de regravar toda a carreira.",
    "highlights": [],
    "novidades": [],
    "melhorias": [
      "Checkpoint leve com proteção contra conflitos de revisão e recuperação de backup."
    ],
    "otimizacoes": [
      "Remove a leitura, validação e gravação repetidas da carreira inteira durante o jogo corrido."
    ],
    "correcoes": [
      "Gravação completa nas paradas e na saída; elimina fallback pesado durante a animação. Fluidez ainda em homologação."
    ]
  },
  {
    "version": "2.15.5",
    "date": "2026-12-15",
    "title": "UltraPitch 2D · Background Save",
    "summary": "Salvamento periódico em thread dedicada, cadência gráfica e otimização do processamento de partidas.",
    "highlights": [],
    "novidades": [],
    "melhorias": [
      "Salvamento do progresso em segundo plano com proteção de revisão e backup."
    ],
    "otimizacoes": [
      "Sincronização de quadros próxima à frequência nativa e menos trabalho repetitivo do motor e do áudio."
    ],
    "correcoes": [
      "Compatibilidade com saves anteriores e fallback de gravação normal; fluidez ainda em homologação."
    ]
  },
  {
    "version": "2.15.4",
    "date": "2026-12-15",
    "title": "UltraPitch 2D · Anti-Stutter Audit",
    "summary": "Redução de trabalho repetitivo no estádio, nas estatísticas e nos replays, com diagnóstico de desempenho.",
    "highlights": [],
    "novidades": [],
    "melhorias": [
      "Estatísticas incrementais e reaproveitamento dos quadros de replay."
    ],
    "otimizacoes": [
      "Colisões do entorno mais eficientes, cache de cores e descarte de faixas da torcida fora da câmera."
    ],
    "correcoes": [
      "Evita reconstruções desnecessárias do canvas e instrumenta picos de processamento; fluidez ainda em homologação."
    ]
  },
  {
    "version": "2.15.3",
    "date": "2026-12-15",
    "title": "UltraPitch 2D · High Speed Optimization",
    "summary": "Distribuição contínua da simulação em 4x e 8x, com prioridade para a renderização e controle gradual da carga.",
    "highlights": [],
    "novidades": [],
    "melhorias": [
      "Movimentação com passos visuais limitados e controle gradual de atraso."
    ],
    "otimizacoes": [
      "Microlotes de até dois ticks, colisões mais baratas e HUD com cadência independente."
    ],
    "correcoes": [
      "Evita rajadas de recuperação de atraso em 4x e 8x; sob sobrecarga o ritmo efetivo pode diminuir."
    ]
  },
  {
    "version": "2.15.2",
    "date": "2026-12-15",
    "title": "UltraPitch 2D · Match Loop Hotfix",
    "summary": "Otimizações do loop da partida, preservando o renderizador publicado em 2.15.1.",
    "highlights": [],
    "novidades": [],
    "melhorias": [
      "Preserva o estádio e os canvases ao alterar controles da partida."
    ],
    "otimizacoes": [
      "Menos trabalho repetitivo no histórico de eventos e salvamento periódico fora do callback gráfico."
    ],
    "correcoes": [
      "Limita lotes de recuperação de atraso no modo 2.5D e libera recursos de painéis desmontados."
    ]
  },
  {
    "version": "2.15.1",
    "date": "2026-12-15",
    "title": "UltraPitch 2D · Fluid Performance Hotfix",
    "summary": "Correções de cadência e otimizações de renderização 2.5D, preservando as animações. Controle adaptativo da resolução interna e novo benchmark de estabilidade.",
    "highlights": [],
    "novidades": [],
    "melhorias": [
      "Cadência de quadros mais regular em diferentes frequências de monitor."
    ],
    "otimizacoes": [
      "Cache de fumaça, sinalizadores e refletores; agrupamento de faixas da torcida; controle adaptativo da resolução interna."
    ],
    "correcoes": [
      "Redução de realocações de canvas e correção do cache do estacionamento."
    ]
  },
  {
    version: '2.15.0',
    date: '2026-12-15',
    title: 'Next Generation · Etapa 9 de 15: Living Touchline, a beira do campo viva',
    summary: 'Em volta do gramado agora tem gente trabalhando o jogo inteiro: os dois bandeirinhas correm pela lateral na altura do penúltimo defensor e levantam a bandeira no impedimento, fotógrafos agachados atrás dos gols disparam flashes nas chances e nos gols, seguranças de colete laranja vigiam a torcida, um cinegrafista acompanha a bola num trilho e a equipe médica fica de plantão perto do banco. Técnicos, auxiliares, reservas aquecendo e gandulas continuam lá.',
    highlights: [
      { demo: 'steps', title: 'Bandeirinhas de verdade', text: 'Cada assistente cuida de uma metade do campo, anda na linha do penúltimo defensor (ou da bola, se ela passar dele) e ergue a bandeira quando o motor marca impedimento.' },
      { demo: 'steps', title: 'Fotógrafos, seguranças e TV', text: 'Oito fotógrafos atrás das linhas de fundo, com flash nas chances e nos gols; oito seguranças de colete entre as placas e a arquibancada; cinegrafista no trilho do lado de lá seguindo o lance.' }
    ],
    novidades: [
      'Bandeirinhas nas duas laterais acompanhando a linha de impedimento e levantando a bandeira quando o impedimento é marcado.',
      'Fotógrafos agachados com câmera atrás dos dois gols, disparando flashes no gol e nas chances do lado deles.',
      'Seguranças de colete laranja de costas para o campo, na frente da arquibancada e nas cabeceiras.',
      'Cinegrafista de TV num trilho do lado de lá do campo, andando junto com a bola.',
      'Equipe médica sentada de plantão ao lado do banco (os maqueiros continuam entrando quando o motor manda).',
      'A ferramenta tools/check-crowd.cjs agora confere também a beira do campo: conta todas as figuras, a bandeira levantada e os flashes.'
    ],
    melhorias: [
      'A beira do campo só aparece com o jogo rolando: na entrada dos times e depois do apito final ela some para não atrapalhar as cerimônias.'
    ],
    otimizacoes: [
      'Todas as figuras novas entram na mesma ordenação por profundidade da beira do campo, sem uma camada extra.',
      'Custo medido: cerca de 0,1 ms a mais por quadro num estádio de 30 mil lugares.'
    ],
    correcoes: []
  },
  {
    version: '2.14.0',
    date: '2026-12-15',
    title: 'Next Generation · Etapa 8 de 15: Ultra Crowd, a torcida viva',
    summary: 'A arquibancada agora tem roteiro: o estádio enche aos poucos até os 15 minutos, o mosaico sobe em etapas antes do jogo e na volta do intervalo, bandeirões passam por cima da torcida, a ola dá a volta quando o time da casa está tranquilo e o gol provoca avalanche. Os sinalizadores, as vaias, o abandono na goleada e a saída no fim continuam lá.',
    highlights: [
      { demo: 'steps', title: 'Mosaico em etapas', text: 'Em jogo grande (clássico ou final), os cartões sobem fileira por fileira na cor do clube, o desenho aparece da esquerda para a direita, fica no alto e os cartões descem. Com cobertura, o mosaico vai para o anel de baixo, sempre à vista.' },
      { demo: 'steps', title: 'Bandeirão, ola e avalanche', text: 'Na saída de bola e nos gols, panos enormes atravessam a arquibancada ondulando. A ola corre o estádio quando a casa ganha com folga ou o jogo está morno, e no gol a torcida desce em onda.' }
    ],
    novidades: [
      'Entrada aos poucos: no aquecimento ainda tem lugar vazio e o estádio enche até os 15 minutos (a fila das catracas lá fora continua até os 30).',
      'Mosaico em etapas antes do jogo e na volta do intervalo, em vez de ficar parado o jogo inteiro.',
      'Bandeirões cobrindo vários setores seguidos, com as cores do clube (e um no setor visitante quando o gol é deles).',
      'Ola: uma de cada vez, com intervalo mínimo, quando a casa ganha por dois ou mais no segundo tempo ou quando a torcida está parada há um tempo.',
      'Avalanche: no gol, as colunas da torcida que comemora descem e voltam em onda a partir de um ponto.',
      'Ferramenta tools/check-crowd.cjs: desenha os quatro efeitos num navegador sem tela, salva as imagens e falha se algum não aparecer.'
    ],
    melhorias: [
      'Cada partida nova recomeça a torcida do zero (chegada, mosaico, ola e bandeirões).'
    ],
    otimizacoes: [
      'Mosaico em duas camadas prontas (cor de base e desenho): as etapas só recortam o que aparece, sem redesenhar torcedor por torcedor.',
      'Custo medido: cerca de 0,1 ms a mais por quadro num estádio de 30 mil lugares.'
    ],
    correcoes: [
      'Mosaico em estádio com cobertura do lado de lá não fica mais escondido pela beirada do telhado.'
    ]
  },
  {
    version: '2.13.0',
    date: '2026-12-15',
    title: 'Next Generation · Etapa 7 de 15: Ultra Celebration',
    summary: 'Gol agora tem personalidade: 15 comemorações diferentes escolhidas pelo placar, reações de verdade de quem sofreu, apito final com o vencedor vibrando e o vencido no chão, e, quando a final é decidida no jogo, o capitão ergue a taça no meio-campo e o time dá a volta olímpica. Os jogadores continuam botões: só ganham braços enquanto comemoram.',
    highlights: [
      { demo: 'steps', title: '15 comemorações', text: 'Carrinho de joelhos, aviãozinho, de joelhos com os braços para o céu, mortal, dancinha com dois companheiros na bandeirinha, montinho, coração para a torcida, embalar o bebê com o garçom, silêncio para a torcida rival, festa com o banco, bater no escudo e mais.' },
      { demo: 'steps', title: 'Taça e volta olímpica', text: 'Final decidida no tempo de jogo (jogo único ou somando a ida): o capitão ergue a taça cercado pelo time e todos dão a volta olímpica em trote, acenando; o vice fica sentado no gramado.' }
    ],
    novidades: [
      'Comemorações novas: aviãozinho, de joelhos, mortal, dancinha, montinho, coração, embalar, silêncio (só fora de casa), apontar e abraçar o garçom.',
      'O tom do placar escolhe a comemoração: empate ou virada explode, goleada é contida, quem ainda perde busca a bola no gol. A mesma não se repete em seguida.',
      'Quem sofreu o gol reage: o defensor mais perto senta no gramado, dois põem as mãos na cabeça, o resto fica cabisbaixo e o capitão bate palmas para chamar o time.',
      'Apito final: quem venceu vibra e acena para a torcida, quem perdeu senta ou põe as mãos na cabeça antes de ir para o túnel.',
      'Final decidida no jogo: taça erguida no meio-campo e volta olímpica; os melhores momentos esperam a festa acabar.'
    ],
    melhorias: [
      'Braços desenhados só durante a pose, na cor do uniforme e com contorno; taça dourada desenhada em vetor, sem imagem nem emoji.'
    ],
    otimizacoes: [
      'As poses novas reaproveitam o mesmo desenho do botão: nenhum recurso novo é carregado.'
    ],
    correcoes: []
  },
  {
    version: '2.12.0',
    date: '2026-12-15',
    title: 'Next Generation · Etapa 6 de 15: Football Motion, 33 famílias de jogada',
    summary: 'A partida 2.5D ganhou repertório: cada lance que o motor cria (cruzamento, infiltração, contra-ataque, jogada individual, tabelinha, troca de passes) agora pode ser desenhado de várias formas, e o jogo corrido entre os lances ganhou novas jogadas de ligação. São 23 famílias de finalização e 10 de ligação. Quem finaliza, quem dá o passe, quem cruza e onde sai o chute continuam sendo os do motor.',
    highlights: [
      { demo: 'steps', title: 'Cruzamentos de cinco jeitos', text: 'Da linha de fundo, antecipado da intermediária, recuado rasteiro para quem chega de frente, depois de uma inversão de lado ou com o lateral passando por fora do ponta.' },
      { demo: 'steps', title: 'Pivô, terceiro homem e sobra', text: 'O centroavante escora de costas para o chute de fora, o finalizador arranca antes do passe para o companheiro e devolve de primeira, e a bola afastada de cabeça pela zaga cai para quem chega.' }
    ],
    novidades: [
      'Finalizações: construção, chute de fora, pivô, terceiro homem, sobra, cruzamento da linha de fundo, antecipado, recuado, inversão com cruzamento, ultrapassagem, drible e corte, arrancada por dois marcadores, giro de costas, tabelinha, tabela dupla, enfiada, cobertura, bola em diagonal, toque-toque, triangulação, contra-ataque, contra-ataque por lançamento e contra-ataque em condução.',
      'Jogo corrido: tabela, inversão, recuo ao goleiro, condução do zagueiro, parede, passe entre linhas, apoio do lateral por fora, proteção de bola sob pressão, saída rápida e ligação direta.',
      'A tática pesa na escolha: amplitude e laterais puxam inversões e ultrapassagens, passe curto puxa tabelas, passe longo puxa coberturas e lançamentos.',
      'A mesma família não se repete em seguida quando há outra possível.',
      'A auditoria da partida (tools/audit-ultrapitch.cjs) conta as famílias vistas com o motor real.'
    ],
    melhorias: [
      'Auditoria com 10 partidas do motor real: 24 famílias diferentes, sobreposições de 67 para 59 e nenhum desfecho deixado de mostrar.',
      'Na sobra, quem levanta a bola espera o finalizador chegar na entrada da área.'
    ],
    otimizacoes: [
      'A escolha da família acontece uma vez por lance; nada é recalculado por quadro.'
    ],
    correcoes: [
      'Cruzamento ou tabelinha sem cruzador ou garçom viram construção normal, sem passos vazios.'
    ]
  },
  {
    version: '2.11.0',
    date: '2026-12-15',
    title: 'Next Generation · Etapa 5 de 15: Football Intelligence, o jogo sem bola',
    summary: 'Na partida 2.5D, quem está sem a bola agora joga: os mais perto de quem tem a bola oferecem apoio em diagonal com a linha de passe limpa, os atacantes infiltram no buraco entre os defensores, o lateral passa por fora do ponta e a defesa cobre, acompanha quem infiltra e mexe a última linha junta. O motor continua mandando no resultado: isso é só o que acontece entre os lances.',
    highlights: [
      { demo: 'steps', title: 'Infiltração e ultrapassagem', text: 'Atacante procura o espaço entre o zagueiro e o lateral, sempre na linha (sem impedimento à toa). Com o ponta avançando pelo lado, o lateral passa por fora em velocidade.' },
      { demo: 'steps', title: 'Defesa que pensa', text: 'Um pressiona, outro cobre entre a bola e o gol, os do meio acompanham quem chega na zona deles e a última linha recua quando alguém infiltra.' }
    ],
    novidades: [
      'Intenção sem bola para cada jogador em jogo corrido: apoio, infiltração, ultrapassagem, amplitude, cobertura, acompanhamento e linha.',
      'Apoio em diagonal: o melhor ponto em volta de quem tem a bola, longe dos adversários e com a linha de passe limpa.',
      'A amplitude, os laterais, a profundidade e a marcação da tática mudam quanto cada intenção aparece.',
      'Auditoria da partida (tools/audit-ultrapitch.cjs) mede agora jogadores parados, linhas de passe abertas, distância da pressão, infiltrações, alinhamento da última linha e jogadores além da linha.'
    ],
    melhorias: [
      'Infiltrações por posse quatro vezes mais frequentes (3,6 para 14,8 na auditoria com o motor real).',
      'Jogadores além da linha de impedimento sem o motor mandar: de 0,07% para 0,01% das amostras.',
      'Adversários se afastam um pouco mais (1,1 m) para os botões não se atravessarem quando um marca o outro.'
    ],
    otimizacoes: [
      'A intenção de cada jogador é revista a cada segundo, mais ou menos; no quadro só o ponto é recalculado.'
    ],
    correcoes: [
      'Quem recebe a bola deixa de seguir a intenção que tinha sem a bola.'
    ]
  },
  {
    version: '2.10.0',
    date: '2026-12-15',
    title: 'Next Generation · Etapa 4 de 15: melhorias do estádio e obras visíveis',
    summary: 'O menu Estádio passa de 6 para 20 categorias de melhoria, separadas em Estrutura, Torcedor, Negócios e Sustentabilidade. Cada uma tem níveis, custo, prazo, manutenção e efeito próprio, e aparece no estádio da partida. Enquanto a obra anda, o estádio mostra guindaste, andaimes, tapume e o setor interditado. A economia de quem nunca mexeu (e da CPU) continua igual.',
    highlights: [
      { demo: 'steps', title: '20 categorias de melhoria', text: 'Além de cobertura, assentos, iluminação, telão, acesso e gramado: bilheterias e catracas, bares e lanchonetes, banheiros, camarotes, tribuna de imprensa, acessibilidade, segurança, posto médico, museu e loja, fachada, som, energia solar, água de reúso e Wi-Fi.' },
      { demo: 'steps', title: 'A obra aparece', text: 'Obra na arquibancada fecha uma cabeceira, sem torcida, com guindaste de torre e faixa zebrada. Obra na esplanada vira canteiro com tapume, guindaste, betoneira e operários de colete.' }
    ],
    novidades: [
      '14 categorias novas de melhoria do estádio, cada uma com 3 ou 4 níveis, custo pelo tamanho do estádio, prazo em rodadas e manutenção.',
      'Efeitos novos: renda por torcedor em jogos em casa (lanchonetes, camarotes, museu e loja, imprensa, Wi-Fi) e manutenção menor com energia solar e água de reúso.',
      'Escolha da arquitetura dentro do estilo do estádio (as 4 do estilo), com prévia ao vivo: reforma só de aparência em 10 rodadas.',
      'No estádio da partida: catracas e bilheterias conforme o nível, lanchonetes e food trucks da praça de alimentação, museu de vidro com a faixa do clube, câmeras com luz de gravação nos portões, camarotes entre os anéis, fachada iluminada e painéis solares na cobertura.',
      'Obras em andamento aparecem no estádio: setor interditado com guindaste ou canteiro na esplanada, que cresce conforme a obra avança.'
    ],
    melhorias: [
      'Melhorias separadas em abas (Estrutura, Torcedor, Negócios e Sustentabilidade), com a renda extra por torcedor e o corte de manutenção mostrados no topo.',
      'A obra fica do lado oposto ao da torcida visitante, que nunca perde o seu setor.',
      'Depois de trocar o estilo do estádio, a arquitetura volta a ser a automática do novo estilo.'
    ],
    otimizacoes: [
      'As peças novas da esplanada entram na mesma camada em profundidade do entorno vivo: nenhum custo extra perceptível por quadro.'
    ],
    correcoes: [
      'A nota de estrelas do estádio continua calculada pelas seis categorias de sempre, então nenhum estádio muda de nota com a atualização.'
    ]
  },
  {
    version: '2.9.0',
    date: '2026-12-15',
    title: 'Next Generation · Etapa 3 de 15: Living World, o entorno vivo do estádio',
    summary: 'Em volta do estádio agora tem um dia de jogo de verdade: 15 entornos diferentes, estacionamentos que enchem antes do apito e esvaziam no fim, carros que circulam sem bater nem travar, torcedores que compram ingresso na bilheteria, passam na lanchonete e fazem fila na catraca do portão. Tudo é visual: o motor da partida não muda.',
    highlights: [
      { demo: 'steps', title: 'Bilheterias, catracas e lanchonetes', text: 'Cada portão tem a sua bateria de catracas com grades de fila; o braço gira quando alguém passa. Quem está sem ingresso vai antes à bilheteria, e muita gente para na lanchonete e come nas mesas altas.' },
      { demo: 'steps', title: 'Estacionamento vivo', text: 'Vagas de verdade, corredores de mão única e avenida com ida e volta: os carros chegam, estacionam, os ocupantes descem e vão para o portão. Depois do apito final o pátio esvazia.' }
    ],
    novidades: [
      'Living World: 15 entornos (metrópole, cidade, litoral, serra, campo, centro histórico, bairro residencial, morro, zona portuária, distrito industrial, cidade universitária, parque urbano, beira-rio, avenida expressa e cerrado), cada clube com o seu.',
      'Horizonte de cada entorno: morros, casario, mar, rio e lago, guindastes e contêineres, chaminés e galpões, igrejas, campus, ponte, viaduto, coqueiros, pinheiros e ipês.',
      'Bilheterias com guichês, catracas com fila por catraca e pórtico numerado, lanchonetes com toldo, balcão e mesas.',
      'Estacionamentos com vagas, faixas, setas de mão única e placa; carros que entram, manobram e saem sem colisão.',
      'Ônibus das delegações nas cores dos clubes, viatura de polícia em patrulha com giroflex, ambulância que liga a sirene luminosa quando há atendimento em campo, ambulantes, policiais nos portões e metrô com estação nos estádios com melhor acesso.'
    ],
    melhorias: [
      'O que acontece fora do estádio acompanha a partida: chegada antes do apito, atrasados no começo do jogo e saída da torcida no fim.',
      'Pacotes gráficos podem escolher qualquer um dos 15 entornos.',
      'Quem está atrás de uma bilheteria ou lanchonete fica escondido por ela (desenho em profundidade).',
      'Nos estádios grandes a câmera de TV mostra pouco da esplanada: a tomada aérea do entorno chega na etapa Ultra Cinematic.'
    ],
    otimizacoes: [
      'Carros parados, ônibus e ambulantes ficam numa camada pronta, refeita só quando alguém estaciona ou sai; o que está fora do enquadramento da câmera não é desenhado. O entorno inteiro custa cerca de meio milissegundo por quadro.',
      'Na qualidade baixa o entorno fica parado; na média, com menos gente e menos carros.'
    ],
    correcoes: [
      'Testes automáticos garantem que nenhum carro fica travado e nenhum torcedor entra pela arquibancada.'
    ]
  },
  {
    version: '2.8.0',
    date: '2026-12-15',
    title: 'Next Generation · Etapa 2 de 15: Ultra Stadium, 20 arquiteturas de estádio',
    summary: 'Os estádios da partida 2.5D deixam de ser 5 modelos: agora são 20 arquiteturas modulares, 4 para cada estilo do menu Estádio. Cada clube tem a sua, sempre a mesma, e o material, a cobertura, as cadeiras e os anéis variam de clube para clube. A economia do estádio não muda.',
    highlights: [
      { demo: 'steps', title: '20 arquiteturas', text: 'Bairro com barrancos, interior com telhado de duas águas, estádio em obras com guindaste, setores independentes, ferradura, inglês de tijolo, caldeirão, olímpico com pista, alçapão sul-americano de três anéis, anel duplo, teto retrátil e arena compacta de cobertura translúcida.' },
      { demo: 'steps', title: 'O seu estádio, sempre igual', text: 'O estilo do menu Estádio define a família; dentro dela o clube tem uma arquitetura própria, mostrada no topo da tela Estádio.' }
    ],
    novidades: [
      'Ultra Stadium: 20 arquiteturas modulares em 5 famílias (modesto, popular, europeu, clássico e arena), montadas por módulos: anéis por lado, cantos, ferradura, barranco, setor em obras, pista, camarotes, alambrado e pilares.',
      'Seis tipos de cobertura: chapa, duas águas, balanço com faixa translúcida, anel de membrana, teto retrátil com painéis recolhidos e ETFE translúcido.',
      'Fachadas de tijolo com janelas em arco, de vidro e iluminadas, além dos brises.',
      'Setor em obras com andaimes, faixa zebrada e guindaste de torre (aceso à noite).',
      'Pacotes gráficos podem fixar qualquer uma das 20 arquiteturas.'
    ],
    melhorias: [
      'Material da estrutura varia por clube (concreto, concreto antigo, tijolo, aço, aço claro, branco ou pintado na cor do clube).',
      'A tela Estádio mostra o nome da arquitetura do seu estádio.',
      'Aviso Next Generation: rolagem garantida no celular e no PC.'
    ],
    otimizacoes: [
      'Tudo fica em camadas prontas: as 20 arquiteturas desenham em menos de 1 ms por quadro na galeria de medição.'
    ],
    correcoes: [
      'No iPhone, a lista de etapas do aviso Next Generation não rolava.'
    ]
  },
  {
    version: '2.7.0',
    date: '2026-12-15',
    title: 'Next Generation · Etapa 1 de 15: auditoria e correções da partida 2.5D',
    summary: 'Começa a maior atualização do Ultra Pitch 2D, entregue em 15 etapas. Nesta primeira, uma auditoria automática jogou partidas completas com o motor real em 1x, 2x, 4x e 8x e corrigiu o que estava fora: bola sumindo e reaparecendo nas bolas paradas, lançamentos longos quase rentes ao chão, jogadores correndo mais rápido que um arranque real e botões empilhados.',
    highlights: [
      { demo: 'steps', title: 'Grande atualização em etapas', text: 'Ao entrar no jogo, o aviso Next Generation mostra quantas das 15 etapas já chegaram e o que vem a seguir. Também abre pelo menu principal.' },
      { demo: 'steps', title: 'Bola parada sem truque', text: 'Antes de escanteio, tiro de meta, falta, pênalti e saída de bola, a bola volta pelo ar até o ponto da cobrança em vez de sumir e reaparecer.' }
    ],
    novidades: [
      'Aviso de grande atualização com o progresso das 15 etapas do Ultra Pitch 2D: Next Generation.',
      'Auditoria automática da partida 2.5D com o motor real (tools/audit-ultrapitch.cjs) e galeria de estádios com medição de desempenho (tools/gallery-ultrapitch.cjs).'
    ],
    melhorias: [
      'Ninguém corre mais que um arranque real: a arrumação das bolas paradas deixou de fazer jogadores voarem pelo campo.',
      'Lançamentos longos sobem de verdade e passe rasteiro de mais de 45 metros vira lançamento.',
      'Jogada construída avança até o meio-campo antes do último passe, sem bola saindo da própria área direto para a área adversária.',
      'Botões não se empilham: companheiros e adversários mantêm distância, fora comemorações e disputas de bola.'
    ],
    otimizacoes: [],
    correcoes: [
      'Bola sumia e reaparecia no ponto de escanteio, tiro de meta, falta e saída de bola.',
      'Jogadores chegavam a 25 m/s na arrumação das bolas paradas.',
      'Botões do mesmo time ficavam um em cima do outro por vários segundos.'
    ]
  },
  {
    version: '2.6.1',
    date: '2026-12-15',
    title: 'Filtros do mercado reorganizados',
    summary: 'O painel de busca do mercado foi redesenhado: posições e nacionalidade em botões, filtros agrupados em Origem e Perfil e os filtros ativos à vista, com remoção em um toque.',
    highlights: [
      { demo: 'steps', title: 'Painel de filtros novo', text: 'Toque nas posições e na nacionalidade, ajuste liga, clube, overall, idade, valor e característica, e veja os filtros ativos como etiquetas que saem com um toque.' }
    ],
    novidades: [
      'Botão Filtros com contador e etiquetas dos filtros ativos, com Limpar tudo.'
    ],
    melhorias: [
      'Posições e nacionalidade em botões tocáveis, com a cor de cada posição.',
      'Filtros agrupados em Origem (liga e clube) e Perfil (overall, idade, valor e característica).',
      'No celular o painel abre recolhido e tem o botão Ver resultados.'
    ],
    otimizacoes: [],
    correcoes: [
      'Campos de liga e clube cortados no celular deitado.'
    ]
  },
  {
    version: '2.6.0',
    date: '2026-12-15',
    title: 'Banco de 12, nacionalidade no mercado e celular deitado sem cortes',
    summary: 'O banco de reservas do treinador agora tem até 12 jogadores, o mercado ganha filtro por nacionalidade para respeitar a regra de estrangeiros e as telas no celular deitado cabem inteiras, sem botão ou texto cortado. O site do jogo também foi todo reformulado.',
    highlights: [
      { demo: 'steps', title: 'Banco com 12 reservas', text: 'Escolha até 12 reservas na Escalação e use todos nas substituições. Em saves antigos, o banco que você montou ganha os três melhores que sobraram.' },
      { demo: 'steps', title: 'Mercado por nacionalidade', text: 'Filtre só jogadores do país do seu clube, só estrangeiros ou um país específico. A sigla da nacionalidade aparece ao lado do nome.' }
    ],
    novidades: [
      'Banco de reservas com até 12 jogadores para o treinador.',
      'Filtro de nacionalidade no mercado: do país do clube, estrangeiros ou um país.'
    ],
    melhorias: [
      'Celular deitado: filtros do mercado, ações da lista, elenco, táticas, finanças e estádio cabem na tela.',
      'Site novo, com capturas atuais da partida 2.5D e as novidades de cada versão.'
    ],
    otimizacoes: [],
    correcoes: [
      'Botão Oferta e textos dos filtros cortados no mercado com o celular deitado.',
      'Campo de nome do estádio fora da tela no celular deitado.'
    ]
  },
  {
    version: '2.5.0',
    date: '2026-12-15',
    title: 'Lances mais fiéis, gandulas e 8x sem atraso',
    summary: 'A falta comum sai sempre fora da área, o gol anulado mostra o impedimento de verdade, o escanteio só acontece depois de a bola tocar na defesa, os gandulas levam as garrafas e o 8x não fica mais atrasado. O replay dos melhores momentos não treme mais.',
    highlights: [
      { demo: 'steps', title: 'Lances que batem com o apito', text: 'Gol anulado por impedimento mostra o atacante adiantado na hora do passe. O escanteio vem de uma defesa do goleiro ou de um desvio da zaga, e a falta fora da área é marcada fora da área.' },
      { demo: 'steps', title: 'Beira do campo', text: 'Antes da saída de bola, os gandulas levam a caixa de garrafas e colocam uma por uma no cooler de cada banco.' }
    ],
    novidades: [
      'Gandulas com colete laranja levando as garrafas de água até o cooler antes da partida.'
    ],
    melhorias: [
      'Em 4x e 8x a animação acompanha o motor de perto, sem ficar minutos atrás depois do intervalo.',
      'Escanteio com espalmada do goleiro ou desvio do defensor antes de a bola sair.'
    ],
    otimizacoes: [],
    correcoes: [
      'Melhores momentos no fim do jogo: os jogadores não ficam mais tremendo sem parar.',
      'Falta comum não é mais marcada dentro da área na animação.',
      'Gol anulado por impedimento: a animação não mostra mais todos em posição legal.'
    ]
  },
  {
    version: '2.4.0',
    date: '2026-12-15',
    title: 'Câmera de TV, replay e plantão da rodada',
    summary: 'A partida ganha câmera de TV seguindo a bola, replay dos gols, melhores momentos no fim do jogo e plantão com os gols dos outros jogos. Os lançamentos não parecem mais impedimento.',
    highlights: [
      { demo: 'steps', title: 'Câmera de TV e replay', text: 'A câmera acompanha a bola com zoom e vai em quem comemora. Depois do gol, o lance passa de novo mais devagar e mais de perto, com selo REPLAY; um toque pula. Tudo pode ser desligado em Tela de jogo > Campo.' },
      { demo: 'steps', title: 'Melhores momentos e plantão', text: 'Com vários jogos na tela, o gol de um aparece como plantão nos outros. O jogo que acaba antes passa seus gols em sequência, e o Continuar só libera quando todos terminam na tela.' }
    ],
    novidades: [
      'Replay dos gols: completo em 1x e 2x, curto em 4x e com vários jogos; em 8x os gols ficam para os melhores momentos.',
      'Melhores momentos no fim de cada jogo: os gols da partida em sequência, com autor e minuto.',
      'Plantão da rodada: tarja com placar, minuto e autor do gol nos outros jogos.'
    ],
    melhorias: [
      'O Continuar aguarda todos os jogos chegarem ao apito final na tela e mostra quantos faltam.'
    ],
    otimizacoes: [],
    correcoes: [
      'Lançamentos: o atacante espera na linha do último defensor e a zaga recua junto, sem parecer impedimento quando não é.',
      'Chute para fora de ângulo fechado não passa mais por dentro do gol na animação.'
    ]
  },
  {
    version: '2.3.0',
    date: '2026-12-15',
    title: 'Arbitragem em campo, torcida viva e transmissão',
    summary: 'O árbitro, os médicos e a maca entram em campo, a torcida solta fumaça e vai embora quando o jogo está perdido, o gramado se desgasta com a temporada e a partida ganha faixas de transmissão e sons próprios.',
    highlights: [
      { demo: 'steps', title: 'Arbitragem em campo', text: 'O árbitro acompanha o lance, aponta a falta, mostra o cartão e marca a barreira e a bola com o spray. Na lesão, os médicos atendem o jogador e, se a substituição já foi pedida, ele sai de maca.' },
      { demo: 'steps', title: 'Torcida viva', text: 'Os sinalizadores soltam fumaça nas cores do clube, levada pelo vento. Na goleada ou na derrota no fim, a arquibancada esvazia e aparecem as cadeiras vazias.' }
    ],
    novidades: [
      'Novas jogadas na animação: tabela, inversão de jogo com bola longa e recuo para o goleiro quando o time é pressionado.',
      'Faixas de transmissão nas cores do clube: ao vivo, substituição, cartões, lesão e estatísticas no intervalo e no fim.',
      'Bateria da torcida, som de chute, trave e rede, e apito curto nas faltas e impedimentos.'
    ],
    melhorias: [
      'O gramado se desgasta ao longo da temporada conforme a qualidade do campo, com lama e poças na chuva.',
      'Carrinhos, quedas e defesas deixam marcas no gramado até o fim do jogo.',
      'Os balões de cartão e atendimento médico não usam mais emojis.'
    ],
    otimizacoes: [],
    correcoes: []
  },
  {
    version: '2.2.0',
    date: '2026-12-15',
    title: 'Beira do campo viva e torcida com identidade',
    summary: 'Os técnicos ganham temperamento e reagem ao placar, a comissão e os reservas aparecem ao lado do banco, a comemoração do gol depende do momento do jogo e as torcidas dos clubes brasileiros cantam com seus apelidos.',
    highlights: [
      { demo: 'steps', title: 'Técnicos com temperamento', text: 'Cada técnico tem seu jeito: protesta, grita, põe a mão na cabeça, senta, anota na prancheta, bebe água e às vezes chuta a garrafinha, que o auxiliar busca. No fim, os dois se cumprimentam.' },
      { demo: 'steps', title: 'Torcida com identidade', text: 'Os 64 clubes brasileiros do banco têm faixas com seus apelidos de verdade, e nos jogos grandes a torcida forma o mosaico com cartões (MENGÃO, LEÃO, TIMÃO...).' }
    ],
    novidades: [
      'Auxiliar técnico, quarto árbitro, isopor com garrafas, reservas no banco e dois jogadores aquecendo de colete.',
      'Comemoração conforme o placar: perdendo, quem marcou busca a bola no gol; no empate ou na virada, festa longa; na goleada, comemoração contida.'
    ],
    melhorias: [
      'As faixas da torcida ficam penduradas na arquibancada, à vista, e o setor visitante mostra o apelido do clube de fora.',
      'As marcas dos lances no estádio (escanteio, defesa, cartões, trave, falta, atendimento) são desenhos próprios, sem emojis.'
    ],
    otimizacoes: [],
    correcoes: [
      'O intervalo só abre quando a animação chega ao apito: a partida não volta mais aos 42 minutos do primeiro tempo.'
    ]
  },
  {
    version: '2.1.3',
    date: '2026-12-15',
    title: 'Técnicos sem vaivém',
    summary: 'Os técnicos saem do túnel uma vez só e ficam na área técnica durante a partida.',
    highlights: [],
    novidades: [],
    melhorias: [],
    otimizacoes: [],
    correcoes: [
      'Os técnicos não ficam mais saindo e entrando do campo na entrada dos times.',
      'Ao trocar de tela durante a partida, os técnicos continuam onde estavam.'
    ]
  },
  {
    version: '2.1.2',
    date: '2026-12-15',
    title: 'Lances fiéis e técnicos na beira do campo',
    summary: 'Na partida 2.5D cada lance acontece como o motor decidiu: o passe chega no tempo certo, o cruzamento encontra quem ataca a área, a defesa reage com a bola no ar e o relógio mostra o minuto do lance. Os técnicos agora acompanham o jogo da área técnica.',
    highlights: [
      { demo: 'steps', title: 'Técnicos na área técnica', text: 'Os dois técnicos ficam ao lado do banco, com o paletó na cor do clube, e reagem aos gols, às chances perdidas e às faltas. Toque ou passe o mouse para ver o nome.' },
      { demo: 'steps', title: 'Lance no tempo certo', text: 'Quem tem a bola espera o companheiro chegar, o finalizador ataca a área durante o cruzamento e os zagueiros acompanham os atacantes enquanto a bola viaja.' }
    ],
    novidades: ['Técnicos na beira do campo, incluindo o seu na carreira, com animações discretas que seguem o lance.'],
    melhorias: [
      'O goleiro só bate pênalti quando é um batedor de verdade e não finaliza em jogada.',
      'Relógio, lista de lances e resumo do intervalo mostram o minuto do próprio lance.',
      'Em 4x e 8x os lances menores viram texto na vez deles; finalizações, pênaltis, substituições e expulsões são sempre mostrados.',
      'Estacionamentos do estádio mais visíveis, com vagas, carros e placa.'
    ],
    otimizacoes: ['A partida continua com o mesmo motor rápido e os mesmos resultados.'],
    correcoes: [
      'A bola não rola mais devagar esperando o recebedor.',
      'Substituição e expulsão só mudam o campo quando aparecem na tela, inclusive depois de uma pausa por lesão.',
      'Números das Finanças não passam mais por cima do escudo do clube.'
    ]
  },
  {
    version: '2.1.1',
    date: '2026-12-14',
    title: 'Partida mais fluida e lances com sentido',
    summary: 'A partida 2.5D ficou mais suave e os lances respeitam o futebol: escanteio nasce do ataque, ninguém recebe impedido à toa, o goleiro fica na área e a defesa disputa a bola longa.',
    highlights: [
      { demo: 'steps', title: 'Lance em 1x só no que importa', text: 'Gol, bola na trave e defesa do goleiro voltam sozinhos para 1x; o resto segue na velocidade que você escolheu.' },
      { demo: 'steps', title: 'Defesa viva', text: 'Em lançamento longo o zagueiro corre para disputar a bola, e quem avança sem marcação é fechado pelo defensor mais próximo.' }
    ],
    novidades: ['Ícones desenhados no lugar dos emojis nos controles da partida.'],
    melhorias: [
      'Escanteio sempre nasce de um ataque de quem vai cobrar.',
      'Atacantes acompanham a linha da defesa e os passes evitam quem está impedido.',
      'O goleiro não sai da área; bola fora dela fica com um jogador de linha.',
      'Botões do Mercado alinhados em colunas.'
    ],
    otimizacoes: ['Ritmo da animação suavizado, placas de publicidade em cache e prévia do estádio pausada durante a partida.'],
    correcoes: [
      'A partida não mostra mais "Fim" com lances ainda acontecendo; os jogadores saem de campo no apito final.',
      'Atacante cortado no topo da Escalação.'
    ]
  },
  {
    version: '2.1.0',
    date: '2026-12-14',
    title: 'Imersão no futebol',
    summary: 'A partida 2D mostra a jogada que o motor gerou, o gol aparece do seu ponto de vista e os lances de perigo voltam para 1x. Na carreira, diretoria, torcida, imprensa e elenco reagem ao seu trabalho, com coletivas, reuniões, promessas e metas que mudam.',
    highlights: [
      { demo: 'steps', title: 'Jogadas do motor', text: 'Contra-ataque, cruzamento, troca de passes, enfiada ou jogada individual: cada finalização mostra a jogada que o motor gerou, saindo do ponto de chute que ele calculou.' },
      { demo: 'steps', title: 'Lance em 1x', text: 'Pênalti, cara a cara, contra-ataque e lance decisivo voltam sozinhos para 1x até o desfecho e depois retomam a sua velocidade. Desliga no botão 🎬.' },
      { demo: 'steps', title: 'Pressão de verdade', text: 'Diretoria, torcida, imprensa e elenco. Entrevistas coletivas com seis posturas, reuniões com promessas cobradas depois e meta da temporada que muda com o seu trabalho. Cada clube tem a sua paciência.' },
      { demo: 'steps', title: 'Arquibancada viva', text: 'A torcida fica mais animada ou mais quieta conforme a relação com você. Invasões raras: festa no título, acesso ou permanência; protesto em goleada ou clássico perdido, com multa e setor interditado.' }
    ],
    novidades: [
      'Gol pelo ponto de vista do treinador: o seu gol é festa, o gol sofrido é "Gol do adversário"; no confronto direto aparece o nome de quem marcou.',
      'Entrevistas coletivas e reuniões com a diretoria, com promessas de posição ou de pontos.',
      'Invasões de campo raras, decididas pelo motor, com consequência na carreira.'
    ],
    melhorias: [
      'A bola de gol entra sempre na rede, mesmo em ângulo fechado.',
      'Depois de defesa difícil ou chute para fora, o atacante lamenta.',
      'A demissão usa a confiança acumulada da diretoria, nunca um jogo isolado.'
    ],
    otimizacoes: [],
    correcoes: ['Animações da torcida que não tocavam em alguns gols.']
  },
  {
    version: '2.0.1',
    date: '2026-12-14',
    title: 'Tática em campo',
    summary: 'A partida 2D agora joga do jeito que você mandou: posse, laterais, bola longa, pressão e altura do bloco aparecem em campo, e os passes chegam no companheiro. No celular, imagem bem mais nítida.',
    highlights: [
      { demo: 'steps', title: 'Tática em campo', text: 'Posse troca passes curtos, bola longa liga direto, jogo pelas laterais abre o time e sobe os laterais, marcação alta pressiona com até três jogadores e o bloco alto, médio ou baixo muda a altura da defesa.' },
      { demo: 'steps', title: 'Passes de verdade', text: 'O passe vai para onde o companheiro vai estar, ele corre e domina. Nada de bola parando no meio do nada.' }
    ],
    novidades: [
      'Ao recuperar a bola o time contra-ataca ou segura; ao perder, pressiona ou recompõe, conforme as instruções.'
    ],
    melhorias: [
      'Celular: partida e cenários desenhados na resolução da tela (até 3x).',
      'Celular: um treinador e uma tela só; estatísticas e lances sem sobrepor.',
      'Barra superior: o Estádio só fica destacado quando aberto.'
    ],
    otimizacoes: [],
    correcoes: ['Passes que paravam longe do jogador e outro boneco pegava.']
  },
  {
    version: '2.0.0',
    date: '2026-12-14',
    title: 'Stadium Experience',
    summary: 'A partida ganhou estádio de verdade: UltraPitch 2D com torcida que reage, entrada pelo túnel e comemorações, o menu Estádio para evoluir o seu, MultiView para vários treinadores e a Tela de jogo para deixar tudo do seu jeito.',
    highlights: [
      { demo: 'steps', title: 'UltraPitch 2D', text: 'Câmera cinematográfica, estádio do mandante, torcida que levanta nos lances e painéis flutuantes com os titulares (energia e nota), estatísticas com gols esperados (xG) e lances. Arraste ou feche cada painel.' },
      { demo: 'steps', title: 'Menu Estádio', text: 'Amplie, reforme para outro estilo e faça melhorias: cobertura, assentos, iluminação, telão, acessos e gramado. Tudo aparece no estádio e muda o público e a renda. Os clubes da CPU também investem.' },
      { demo: 'steps', title: 'Entrada e festa', text: 'Os times saem do túnel e fazem a fila no meio-campo antes da saída de bola. No gol, o autor desliza na bandeirinha, os companheiros chegam para o abraço e quem sofreu fica cabisbaixo.' },
      { demo: 'steps', title: 'MultiView', text: 'Com vários treinadores, cada partida com treinador ganha a sua tela. No confronto direto, um painel de titulares para cada um.' }
    ],
    novidades: [
      'Tela de jogo: escolha entre Clássico e UltraPitch, qualidade (30, 60, 120 fps ou sem limite), cores, tema, campo, torcida, áudio, perfis e pacotes gráficos, com prévia ao vivo.',
      'Menu Estádio separado, com prévia de cada obra antes de pagar.',
      'Patches gráficos locais: pacotes com cores, arquitetura, faixas e sons, sem internet.'
    ],
    melhorias: [
      'Novas carreiras com até 5 treinadores (saves antigos com mais continuam abrindo).',
      'Animações nas obras do estádio e na troca de abas da Tela de jogo.'
    ],
    otimizacoes: ['O desenho é separado da simulação: o limite de quadros só muda a fluidez, nunca o resultado.'],
    correcoes: ['Removido o link de download espelho antigo.']
  },
  {
    version: '1.9.3',
    date: '2026-12-14',
    title: 'Campo mais claro',
    summary: 'Escalação com as linhas mais espaçadas e as vagas bem visíveis, Elenco do celular rolando e a animação de atualização também no celular.',
    highlights: [],
    novidades: [],
    melhorias: [
      'Escalação: as linhas do meio e do ataque ficam mais espaçadas no campo e as vagas livres aparecem como círculos com o nome da posição, no PC e no celular.',
      'No celular, as vagas livres só aparecem quando você escolhe ou arrasta um jogador, e aí os jogadores em campo mostram só o nome.',
      'A animação de atualização agora aparece sempre no celular, também no modo econômico.'
    ],
    otimizacoes: [],
    correcoes: [
      'No celular, a lista do Elenco à direita volta a rolar.'
    ]
  },
  {
    version: '1.9.2',
    date: '2026-12-14',
    title: 'Fim de jogo',
    summary: 'Tela pós-jogo com placar e tabela, acréscimos na medida certa e o Elenco do celular com o painel do clube ao lado.',
    highlights: [],
    novidades: [
      'Tela de fim de jogo: placar com os gols de cada time, a tabela do campeonato e o botão "Mais detalhes" para cartões, substituições e estatísticas. "Continuar" leva para a Escalação.',
      'No celular, os jogadores saem de campo depois do apito final.'
    ],
    melhorias: [
      'Elenco no celular com o painel do clube fixo à esquerda, como no PC.',
      'Na escalação, dá para soltar o jogador em qualquer ponto do campo: ele vai para a vaga mais próxima.'
    ],
    otimizacoes: [],
    correcoes: [
      'Acréscimos realistas: não são mais 5 a 8 minutos em todo jogo.',
      'Com um volante expulso, o que sobrou vai de verdade para o centro quando você o coloca lá.'
    ]
  },
  {
    version: '1.9.1',
    date: '2026-12-14',
    title: 'Celular afinado',
    summary: 'A tela de atualização volta a aparecer sempre que o jogo muda de versão, e várias telas ficaram melhores no celular.',
    highlights: [],
    novidades: ['A animação de atualização aparece toda vez que o jogo abre numa versão nova, mesmo quando ele já se atualizou sozinho.'],
    melhorias: [
      'Ranking de clubes e de treinadores cabe na tela do celular, com pódio mais compacto.',
      'Jogos salvos, peneira e juniores reorganizados no celular: nada sai do painel e os nomes não quebram mais letra por letra.'
    ],
    otimizacoes: [],
    correcoes: ['O botão de fechar as histórias não fica mais escondido embaixo da barra do celular.']
  },
  {
    version: '1.9.0',
    date: '2026-12-14',
    title: 'Mundo completo',
    summary: 'Todos os clubes do banco existem na carreira, votação dos melhores do Brasileirão, trocas com jogadores e um CT todo ilustrado.',
    highlights: [],
    novidades: [
      'Todos os clubes do banco existem na carreira, mesmo das ligas que você não escolheu: não dá para treiná-los, mas todos os jogadores estão no mercado. Os convidados das copas continentais mudam a cada temporada.',
      'Votação de fim de campeonato: craque, artilheiro, revelação, goleiro, técnico e seleção do campeonato, guardadas na História.',
      'Ranking separado por liga, também para treinadores. Clicar num técnico mostra a animação de aproveitamento.',
      'Proposta com jogadores + dinheiro: o clube recusa quem não serve, destaca os seus jogadores que ele quer e faz contraproposta.',
      'CT ilustrado: comissão técnica com rostos desenhados, sem repetição, e cenários animados para cada treino. Guia "Como o CT funciona" e explicações em cada número.'
    ],
    melhorias: [
      'Evolução dos jogadores mais variada e sem saltos fora da curva: cada jogador tem um auge próprio e o declínio vem com a idade.',
      'Todos os clubes começam a carreira com juniores na base.'
    ],
    otimizacoes: ['As fotos do CT foram trocadas por desenhos gerados pelo jogo, e o arquivo ficou menor.'],
    correcoes: [
      'Jogador emprestado não some mais ao fim do empréstimo: volta ao clube de origem ou fica livre no mercado.',
      'Os reservas não mudam mais sozinhos, e um não relacionado sempre pode entrar no banco.'
    ]
  },
  {
    version: '1.8.1',
    date: '2026-12-11',
    title: 'Distribuição Android',
    summary: 'Preparação da distribuição oficial do APK Android e do download direto pelo site.',
    highlights: [],
    novidades: [],
    melhorias: ['O APK oficial usa uma chave de assinatura persistente para permitir atualizações sem reinstalação.'],
    otimizacoes: [],
    correcoes: []
  },
  {
    version: '1.8.0',
    date: '2026-12-10',
    title: 'Centro de Treinamento',
    summary: 'A aba Treino virou o CT: comissão técnica de verdade, calendário de treinos dia a dia e departamento médico, tudo com efeito nos jogos.',
    highlights: [],
    novidades: [
      'Médico, preparador físico e auxiliar técnico são profissionais com nome, idade, país, salário e qualidade de 1 a 5 estrelas. Contrate, troque ou demita no mercado.',
      'Calendário de treinos entre as partidas, com oito modalidades. O plano automático cuida de tudo, e você muda os dias que quiser.',
      'Ao jogar a rodada, a semana de treinos passa dia a dia com os resultados. Dá para pular ou desligar a animação sem perder nenhum efeito.',
      'Departamento médico com diagnóstico, previsão de retorno e o quanto o médico adianta cada recuperação.'
    ],
    melhorias: [
      'Os clubes da CPU também contratam, treinam e cuidam dos salários da comissão.',
      'Carreiras antigas continuam: os níveis 2 e 3 da comissão viram profissionais equivalentes, e o nível 1 vira cargo vago.'
    ],
    otimizacoes: [],
    correcoes: []
  },
  {
    version: '1.7.4',
    date: '2026-12-10',
    title: 'Seletor de clubes clássico',
    summary: 'País em cima, clube com escudo no centro, divisão embaixo e a escalação ao lado. Use as setas ou deslize sobre o escudo para trocar de clube no celular.',
    highlights: [],
    novidades: [],
    melhorias: ['O seletor mostra a formação e os titulares de cada clube enquanto você navega.'],
    otimizacoes: [],
    correcoes: []
  },
  {
    version: '1.7.3',
    date: '2026-12-10',
    title: 'Nova carreira no celular',
    summary: 'Monte sua carreira em uma tela, com ligas em cartões, escolha de clube por país e divisão e acesso rápido a cada treinador.',
    highlights: [],
    novidades: [],
    melhorias: ['Busca de países e painéis de ligas, treinadores e opções com o botão Iniciar carreira sempre à vista.'],
    otimizacoes: [],
    correcoes: ['O logo do menu inicial respeita a área segura do celular.']
  },
  {
    version: '1.7.2',
    date: '2026-12-10',
    title: 'Telas e tática por toque',
    summary: 'Novidades, O início, Times e outras telas se ajustam melhor ao celular. Em Substituições e tática, toque e arraste um titular para outra posição ou para uma vaga livre.',
    highlights: [],
    novidades: [],
    melhorias: ['Jogadores de equipes com cores semelhantes ficam distintos no campo 2D.'],
    otimizacoes: [],
    correcoes: ['Controles visíveis nas telas de abertura e atualização, linhas de clubes com espaço para o nome e ajustes de posição aplicados antes de voltar ao jogo.']
  },
  {
    version: '1.7.1',
    date: '2026-12-10',
    title: 'Ajustes nas telas do celular',
    summary: 'A barra inferior mostra os ícones e os nomes completos das abas. O elenco aproveita a altura da tela e a energia fica alinhada com cada jogador.',
    highlights: [],
    novidades: [],
    melhorias: ['As telas respeitam a área segura do aparelho e se adaptam ao teclado.'],
    otimizacoes: [],
    correcoes: ['Painel Mais, opções e partida ao vivo ajustados para telas pequenas em pé e deitadas.']
  },
  {
    version: '1.7.0',
    date: '2026-12-10',
    title: 'Partida 2D de verdade',
    summary: 'A partida do celular virou um jogo de verdade no campinho: troca de passes, escanteio com área cheia e cabeçada, falta com barreira, pênalti, cartões, impedimento, tiro de meta e comemoração do gol na bandeirinha. Além disso, o 1x ficou mais calmo e a Escalação funciona no toque do iPhone.',
    highlights: [
      { demo: 'steps', title: 'Jogadas coreografadas', text: 'Cada lance do motor vira uma jogada: o time troca passes até o último terço, o garçom dá o último passe e o artilheiro finaliza; o goleiro voa na defesa, o chute para fora vira tiro de meta e o bloqueio sobra na área.' },
      { demo: 'steps', title: 'Bola parada', text: 'Escanteio com o cobrador na bandeirinha, atacantes e zagueiros na área e cruzamento pelo alto; falta perto da área com barreira a 9,15 m; pênalti com todo mundo fora da área e o batedor na marca.' },
      { demo: 'steps', title: 'Gol com festa', text: 'O placar e a narração só mudam quando a bola entra no campinho. Quem marcou corre para a bandeirinha, os companheiros vão atrás e o jogo recomeça do meio-campo.' },
      { demo: 'steps', title: 'Escalação no toque', text: 'Toque escolhe o jogador e outro toque o coloca (banco, disponíveis ou campo). Para arrastar, segure o dedo um instante no jogador; deslizar continua rolando a tela.' }
    ],
    novidades: ['Partida 2D do celular com passes, escanteios, faltas com barreira, pênaltis, cartões mostrados no jogador, impedimento com bandeira, tiro de meta, saída de bola e comemoração.', 'Marca do pênalti, meia-lua e bandeirinhas de escanteio no campinho; a rede balança no gol.'],
    melhorias: ['No celular, a velocidade 1x ficou bem mais calma (cerca de 2,5 minutos por jogo); 2x, 4x e 8x aceleram a partir daí.', 'O campinho acelera sozinho quando fica para trás do jogo, e lances pequenos viram só narração nas velocidades altas.'],
    otimizacoes: ['A coreografia fica num módulo separado e só mexe em posição (transform) a cada quadro.'],
    correcoes: ['iPhone: na Escalação dava para mexer só nos titulares; agora banco, disponíveis e trocas de posição funcionam no toque (um dedo que treme um pouco não vira mais arrasto).', 'Celular em pé: os botões de velocidade da partida sumiam embaixo da barra do iPhone.', 'Celular deitado: o menu da esquerda ficava espremido pelo recorte da câmera; agora abre inteiro, e o conteúdo da direita respeita o recorte.']
  },
  {
    version: '1.6.0',
    date: '2026-12-10',
    title: 'Celular redesenhado',
    summary: 'No celular, o BRASFC V2 ganhou um visual só dele, igual em todas as telas: noite de estádio, cartões escuros com verde-limão e o mesmo campo na Escalação, no Intervalo, em Times e na Partida. A rodada ao vivo mostra só o seu jogo, num campo animado.',
    highlights: [
      { demo: 'steps', title: 'Só o seu jogo, ao vivo', text: 'No celular, a rodada mostra apenas a partida do treinador: placar de TV, campo animado em que a bola e os dois times se mexem conforme os lances do motor, narração lance a lance e estatísticas. Com vários treinadores, cada jogo fica numa aba.' },
      { demo: 'steps', title: 'Gol com destaque', text: 'No gol, o campo acende, aparece quem marcou e quem deu a assistência (com o número da camisa) e os dois brilham no gramado. Os jogadores são círculos nas cores do clube com o número da camisa.' },
      { demo: 'steps', title: 'O mesmo campo em todas as telas', text: 'Escalação, Intervalo, Times e Partida usam o mesmo campo horizontal (goleiro à esquerda, ataque à direita), com as mesmas camisas e etiquetas, deitado ou em pé.' },
      { demo: 'steps', title: 'Intervalo de um time por vez', text: 'No intervalo, o celular mostra o seu time com o campo grande, o banco e a tática; o adversário fica a um toque, em Ver adversário.' }
    ],
    novidades: ['Opção nas Opções para desligar de vez o assistente nas trocas: desligado, toda partida começa com as substituições na sua mão (dá para religar no intervalo, só naquele jogo).', 'Partida do celular com campo animado pelos lances (finalizações, defesas, escanteios, faltas, gols), narração e estatísticas.'],
    melhorias: ['Visual novo no celular: fundo de estádio, cabeçalho com a cor do clube, botão Jogar rodada aceso, barra de baixo de vidro, títulos e cartões redesenhados.', 'No Elenco, a força de cada jogador vira um selo de ouro, prata ou bronze.', 'Celular deitado: Escalação e Intervalo com campo horizontal grande, sem nomes encavalados.'],
    otimizacoes: ['O campo animado só mexe em posição (transform), sem redesenhar a tela a cada quadro.'],
    correcoes: []
  },
  {
    version: '1.5.0',
    date: '2026-12-10',
    title: 'No celular e no navegador',
    summary: 'BRASFC V2 agora roda no Android (APK), no iPhone e em qualquer navegador, com um layout próprio para o celular: tela deitada com menu na lateral e tela em pé com uma coluna e abas embaixo. O APK se atualiza sozinho, como no Windows.',
    highlights: [
      { demo: 'steps', title: 'Tela deitada', text: 'Com o celular deitado, uma barra estreita na lateral mostra só o essencial (Elenco, Escalação, Tabelas, Mercado e Mais) e o jogo usa a largura toda: elenco, escalação com arrastar e soltar, partida ao vivo e substituições cabem na tela, no toque.' },
      { demo: 'steps', title: 'Tela em pé', text: 'Em pé, o jogo muda para uma coluna: Elenco, Escalação, Tabelas e Mercado ficam na barra de baixo e o resto num painel Mais com botões grandes. Tocar num jogador abre a ficha com Oferta, Observar, Vender e Emprestar.' },
      { demo: 'steps', title: 'APK que se atualiza', text: 'O app Android confere a versão nova sozinho, baixa o jogo, confere o SHA-256 e avisa com Reiniciar agora. As carreiras ficam salvas no aparelho.' },
      { demo: 'steps', title: 'Jogar no navegador', text: 'Em brasfc.pages.dev/jogar dá para jogar sem instalar nada. No iPhone, use Adicionar à Tela de Início para abrir em tela cheia; depois da primeira vez, abre até sem internet.' }
    ],
    novidades: ['APK para Android 7 ou mais novo, com atualização automática do jogo e aviso quando sair um app novo.', 'Versão para navegador (celular e PC) com modo offline e aviso de versão nova.', 'Layout para celular: tela deitada (barra lateral) e tela em pé (uma coluna com abas embaixo).', 'Opções → Tela do celular: girar com o celular, sempre deitada ou sempre em pé, e botão de tela cheia.', 'Botão voltar do Android fecha janelas e menus antes de sair.'],
    melhorias: ['Partida ao vivo, substituições, finanças, patrocínio, base, times e configurações gráficas reorganizados para telas pequenas, sem nomes cortados.', 'Toque no jogador abre a ficha com as ações no celular; backup da carreira salva onde você escolher.', 'Site com botões para Windows, Android e navegador.'],
    otimizacoes: ['No celular, a tela é desenhada em escala menor (86%) para caber mais coisa sem ficar ilegível, sem zoom por toque duplo.', 'Toda tela rola até o fim, sem nada escondido atrás da barra de baixo; na escalação e nas substituições dá para rolar arrastando pelo campo.', 'Tocar em patrocinadores e outras opções não faz mais a tela piscar.'],
    correcoes: []
  },
  {
    version: '1.4.1',
    date: '2026-12-10',
    title: 'Posições reais em todo o banco',
    summary: 'Volante, meia central e meia ofensivo voltam a ser posições diferentes, pontas e centroavantes também. Cerca de 20 mil atletas de todos os países usam a posição da ficha real do jogador, com principal e secundárias, inclusive nas carreiras já salvas.',
    highlights: [
      { demo: 'steps', title: 'Cada um na sua posição', text: 'O banco de dados só separa goleiro, zagueiro, lateral, meio-campo e ataque. O jogo deduzia o resto pelas características e quase ninguém virava meia ofensivo: Matheus Pereira aparecia de volante e Romero de meia. Agora a posição vem da ficha real de cada jogador, com a principal e as secundárias na ordem em que ele joga.' },
      { demo: 'steps', title: 'CPU escala direito', text: 'Com as posições certas, os técnicos da CPU montam o time com cada um na posição natural ou secundária: ninguém mais improvisado, e o equilíbrio das partidas continua o mesmo.' }
    ],
    novidades: ['Tabela de posições reais para o banco inteiro (todos os países e divisões), conferida em fonte pública: Wikidata, fichas da Wikipédia e, na Série A e B, o elenco atual de cada clube.', 'Meia ofensivo, volante e meia central separados de novo como posição principal; pontas separadas dos centroavantes.', 'Mercado de transferências mais realista: a CPU revê as carências do elenco ao longo da janela, faz propostas com prazo e procura outro alvo quando o jogador desejado não sai.'],
    melhorias: ['Quem não aparece nas fontes (base e ligas menores) usa uma regra ajustada pelos atletas conferidos, com posições secundárias.', 'Carreiras já salvas e categorias de base recebem as posições corrigidas ao abrir, sem mexer em força, contrato ou escalação gravada.', 'A posição acompanha o jogador quando ele muda de clube.'],
    otimizacoes: [],
    correcoes: ['Meias ofensivos importados do banco não ficam mais todos como meia central ou volante.', 'Laterais com o lado trocado no banco (Khellven, Alex Sandro, Ayrton Lucas, Emerson Royal e outros) jogam do lado certo.', 'Goleiros cadastrados no banco como jogadores de linha voltam a ser goleiros.']
  },
  {
    version: '1.4.0',
    date: '2026-12-09',
    title: 'Menu com estádio e atualização no jogo',
    summary: 'Menu principal no estilo console: a câmera sai do túnel e entra no estádio lotado, com a torcida nas cores do seu clube; lista à esquerda e destaque ao lado. E a atualização agora acontece dentro do jogo: baixa, confere e reinicia sozinha.',
    highlights: [
      { demo: 'steps', title: 'Saída do túnel', text: 'Ao abrir o jogo, a câmera atravessa o túnel do vestiário e sai no gramado. Depois ela fica passeando pelo estádio com torcida pulando, bandeiras, sinalizadores, flashes de celular, refletores e placas de LED.' },
      { demo: 'steps', title: 'Torcida do seu clube', text: 'A arquibancada e as bandeiras usam as cores da camisa da sua última carreira. Sem carreira, o estádio fica com as cores do BRASFC.' },
      { demo: 'steps', title: 'Atualização dentro do jogo', text: 'Em Verificar atualização, a versão nova aparece com os números girando até ela e a lista do que mudou. Baixar e instalar enche um anel de progresso enquanto o jogo baixa e confere o arquivo; no fim ele reinicia sozinho e abre com a vinheta da versão nova.' },
      { demo: 'steps', title: 'Menu estilo console', text: 'Opções em lista grande à esquerda e um painel de destaque que muda ao passar o mouse ou usar as setas do teclado. Qualquer tecla ou o botão Pular entrada vai direto ao menu.' }
    ],
    novidades: ['Cena do estádio no fundo do menu principal, desenhada pelo próprio jogo (sem vídeo).', 'Menu principal novo com lista à esquerda e painel de destaque.', 'Atualização pelo próprio jogo: pop-up com a versão nova, download com progresso, conferência SHA-256 e reinício automático.'],
    melhorias: ['Navegação do menu pelas setas do teclado.'],
    otimizacoes: ['Perfil Econômico roda a cena a 24 quadros sem efeitos; movimento reduzido mostra o estádio parado.'],
    correcoes: []
  },
  {
    version: '1.3.1',
    date: '2026-12-09',
    title: 'Sem voltar ao topo',
    summary: 'Clicar em patrocinadores, contratos e filtros não joga mais a tela para o início; contrato de TV com imagens e comparação clara.',
    highlights: [
      { demo: 'steps', title: 'Contrato de TV com imagens', text: 'Cada emissora tem a própria ilustração, o valor por rodada e por temporada, a duração e as vantagens e desvantagens lado a lado. Selos mostram qual rende mais por rodada e qual garante mais dinheiro.' }
    ],
    novidades: [],
    melhorias: ['Contrato de TV: cards grandes com imagem, emissora, valores, duração e prós e contras; resumo das finanças mostra a imagem do contrato atual.'],
    otimizacoes: [],
    correcoes: ['A tela mantém a posição da rolagem ao escolher patrocinador, contrato de TV, filtros e qualquer outro clique na mesma tela.']
  },
  {
    version: '1.3.0',
    date: '2026-12-09',
    title: 'Ranking e Finanças premium',
    summary: 'Ranking de todos os treinadores e clubes com vitórias, empates, derrotas, aproveitamento e títulos; a história de cada clube em tela cheia; e uma tela de Finanças nova, animada e interativa.',
    highlights: [
      { demo: 'steps', title: 'Ranking de treinadores', text: 'Todos os treinadores da carreira (humanos, da CPU e sem clube) com jogos, V/E/D, gols, aproveitamento e títulos. Pódio dos três primeiros, filtros por país e jogos mínimos, e a ficha de cada um com conquistas e passagens por clube.' },
      { demo: 'steps', title: 'História do clube', text: 'Clique num clube do ranking e veja a história em tela cheia: escudo e camisa, números que sobem, sala de troféus e a linha de todos os treinadores que passaram por lá, com os números de cada um. Cada clube abre com uma cena diferente.' },
      { demo: 'steps', title: 'Camisa com quatro patrocinadores', text: 'Além do master, o clube fecha material esportivo, manga e costas. Escolha entre valor fixo maior ou fixo menor com bônus por vitória; quem não escolher assina automaticamente na rodada seguinte.' },
      { demo: 'steps', title: 'Finanças premium', text: 'Saldo animado, nota de saúde financeira, projeção do fim da temporada, cards que levam a cada área, roscas de receitas e despesas que respondem ao mouse, gráfico com leitura por rodada e ingresso num controle deslizante que mostra público e renda na hora.' }
    ],
    novidades: [
      'Nova tela Ranking (também para quem está sem clube).',
      'Cada jogo passa a contar para o clube, para o treinador do momento e para a passagem dele pelo clube; títulos de liga e de copa ficam registrados com o treinador campeão.',
      'Quatro patrocinadores por clube: master no peito, material esportivo, manga e costas. A camisa mostra cada marca no lugar dela; cada espaço tem duas propostas por temporada.'
    ],
    melhorias: [
      'Finanças: movimentações em cards com filtro por entradas, saídas ou categoria (clique numa fatia da rosca).',
      'Estádio: medidor de ocupação e ampliações em cards.'
    ],
    otimizacoes: [],
    correcoes: ['Saves antigos começam o ranking do zero, sem títulos repetidos.']
  },
  {
    version: '1.2.1',
    date: '2026-12-09',
    title: 'Marcas com cara de futebol',
    summary: 'Patrocinadores inspirados nas marcas que vestem o futebol, com nomes próprios: material esportivo, cerveja, banco, aposta, telecom, companhia aérea.',
    highlights: [
      { demo: 'steps', title: 'Patrocinadores repaginados', text: 'Tribanda, Vitorex, Dunas Airways e Três Estrelas Eletrônicos para os grandes; Cerveja Braúna, Cofre Federal, Guaraná Ártico e Palpitex Bet no Brasil; empresas da região para os menores. Cada marca tem o próprio logo, uma imagem desenhada para o jogo que aparece nas propostas, no contrato e nas finanças.' }
    ],
    novidades: [],
    melhorias: [
      'Patrocinadores nacionais do Brasil com o jeitão das marcas do Brasileirão (bancos, cervejas, apostas, telecom e varejo); clubes de outros países recebem marcas genéricas.',
      'Logo de cada patrocinador como imagem (emblema e nome), gerado no próprio jogo e disponível offline.'
    ],
    otimizacoes: [],
    correcoes: []
  },
  {
    version: '1.2.0',
    date: '2026-12-09',
    title: 'Realismo',
    summary: 'Treinadores reais em todos os clubes do banco, com demissões, mercado e histórico; juniores do banco direto na base; patrocinadores internacionais, nacionais e regionais.',
    highlights: [
      { demo: 'profiles', title: 'Treinadores reais', text: 'Cada clube da CPU tem o treinador do banco do Brasfoot Next, com nacionalidade e perfil tático, que define como o time joga. Campanha ruim derruba o técnico; o clube contrata outro no mercado de treinadores, e cada um leva o histórico da carreira.' },
      { demo: 'steps', title: 'Patrocínio por alcance', text: 'Clube grande recebe propostas de marcas internacionais; os médios, de marcas nacionais; os pequenos, de empresas da região. Marcas reais entram só por pacote com licença de uso declarada, com o logo guardado no jogo.' }
    ],
    novidades: [
      'Treinadores reais: nome e nacionalidade de todos os clubes do banco, ligados ao clube certo e ao perfil tático da CPU.',
      'Demissões e contratações da CPU durante a temporada e na virada do ano, com notícias do país dos treinadores humanos.',
      'Mercado de treinadores (Times › Mercado de treinadores): quem está sem clube e quem trabalha no país, com reputação.',
      'Ficha do treinador (Times › Treinador): nacionalidade, perfil, mentalidade, estilo, formações preferidas e carreira.',
      'Patrocinadores internacionais, nacionais e regionais conforme o porte do clube, e pacote de patrocinadores licenciados com logo.'
    ],
    melhorias: [
      'Juniores do banco entram direto na aba Juniores, com nome, idade, posição, nacionalidade, potencial e características, sem passar pela peneira. A peneira continua trazendo garotos novos a cada temporada.',
      'Jogador que aparece no elenco e na base do banco fica só no profissional; linhas repetidas entram uma vez.',
      'Tela de substituições sem a legenda de instrução e sem o aviso a cada troca.',
      'Carreiras salvas recebem os treinadores do banco de origem ao abrir.'
    ],
    otimizacoes: [],
    correcoes: []
  },
  {
    version: '1.1.1',
    date: '2026-12-09',
    title: 'Ajustes de jogo',
    summary: 'Menos expulsões, vaga do expulso liberada nas substituições, energia na escalação, convites de seleção perto da Copa e o Elenco depois de cada jogo.',
    highlights: [
      { demo: 'moments', title: 'Cartões na medida', text: 'Vermelhos na frequência do futebol real, cerca de 0,2 por jogo; antes eram três vezes mais. O jogador já amarelado se cuida e o segundo amarelo ficou raro.' },
      { demo: 'shirts', title: 'Vaga do expulso', text: 'Se um jogador for expulso, a vaga dele continua no campo da tela de substituições: arraste outro titular para cobrir a posição, até o gol.' }
    ],
    novidades: [],
    melhorias: [
      'Escalação mostra a energia de cada jogador ao lado da força, com cor quando ela cai.',
      'Ao terminar a partida, o jogo volta para o Elenco, como no Brasfoot.',
      'Convites para treinar seleção chegam algumas semanas antes da Copa, e não mais no início da carreira.',
      'Tática avançada desativada: o time joga com formação, mentalidade, estilo, marcação e ataques.',
      'Estilo "Jogo pelas laterais" saiu da lista, porque os Ataques pelas laterais já fazem isso. Quem usava passa para Posse de bola com ataques pelas laterais.'
    ],
    otimizacoes: [],
    correcoes: [
      'Expulsões demais: eram 0,63 vermelho por jogo; agora são cerca de 0,2.',
      'Vaga de jogador expulso ficava bloqueada e não aceitava outro titular.'
    ]
  },
  {
    version: '1.1.0',
    date: '2026-12-09',
    title: 'Versão final',
    summary: 'Um só motor rápido para todas as partidas, afinidade tática do treinador, interface premium do 1024×600 ao 4K, gestão e economia completas e multiplayer local de até 10 treinadores.',
    highlights: [
      { demo: 'moments', title: 'Afinidade tática', text: 'Quanto mais você joga com uma formação e um estilo, mais domina a tática, e o elenco ganha entrosamento. O bônus é moderado e dá cerca de 0,30 ponto a mais por jogo. O conhecimento vai com você para outro clube; o entrosamento fica no elenco.' },
      { demo: 'profiles', title: 'Interface premium', text: 'Telas revisadas em todas as resoluções, do 1024×600 ao 4K, com escala automática em 2K e 4K. Mostram o banco e os reservas completos, sem cortes nem rolagem lateral.' },
      { demo: 'steps', title: 'Posições certas', text: 'Mais de 8 mil jogadores com a posição corrigida pelo banco do Brasfoot Next. Laterais e pontas jogam do lado certo, e volantes, meias e atacantes estão onde devem. Suas carreiras salvas são corrigidas ao abrir.' },
      { demo: 'split', title: 'Multiplayer local', text: 'De 1 a 10 treinadores na mesma carreira, com vez de cada um, fila de intervenções na rodada ao vivo e retomada depois de fechar o jogo.' }
    ],
    novidades: [
      'Afinidade tática do treinador (formação e estilo) e entrosamento do elenco. É a vantagem exclusiva do treinador humano contra a IA.',
      'Multiplayer local de 1 a 10 treinadores, com relógios e intervenções organizadas na rodada ao vivo.',
      'Gestão e economia do clube: diretoria, finanças, contratos e mercado integrados à carreira.'
    ],
    melhorias: [
      'Motor rápido como núcleo único de simulação: os jogos com e sem treinador humano saem da mesma simulação, com estatísticas, lances e notas dos atletas.',
      'Camada visual premium com escala automática em 2K e 4K, rolagem visível no banco e afinidade na tela de escalação sem empurrar o restante.',
      'Formatos antigos e adaptados das competições mantidos.'
    ],
    otimizacoes: [
      'Rodadas mais rápidas, já que todas as partidas usam o mesmo motor leve.'
    ],
    correcoes: [
      'Posições dos jogadores corrigidas pelo banco do Brasfoot Next: mais de 8 mil fichas acertadas, laterais e pontas no lado certo, e volantes, meias e pontas reclassificados. As carreiras salvas são corrigidas ao abrir.',
      'Tabelas e elenco sem estouro horizontal em 4K e em telas de até 1440 px.',
      'Substituições cabem em telas estreitas.'
    ]
  },
  {
    version: '1.0.6',
    date: '2026-12-09',
    title: 'Acabamento',
    summary: 'Cards dos treinadores na criação da carreira sem cortes e a prancheta do "O início" com a formação do clube.',
    highlights: [],
    novidades: [],
    melhorias: [],
    otimizacoes: [],
    correcoes: [
      'Card do clube de cada treinador nas configurações iniciais cortava e esticava o escudo e truncava o nome do clube.',
      'Prancheta do "O início" aparecia sem o nome da formação do clube.'
    ]
  },
  {
    version: '1.0.5',
    date: '2026-12-09',
    title: 'Vantagem do treinador',
    summary: 'O treinador de verdade faz diferença: até com o pior time do campeonato dá para ganhar jogos. E jogadores bons ficaram bem mais caros.',
    highlights: [
      { demo: 'moments', title: 'Vantagem do treinador', text: 'Seu time joga com mais força contra a IA, e a vantagem cresce quanto mais forte for o adversário. Com o pior time do campeonato você ganha jogos e briga no meio da tabela; com time grande, a vantagem é pequena.' }
    ],
    novidades: [
      'Vantagem do treinador de verdade contra a IA, maior quanto mais fraco o seu time for em relação ao adversário. Vale para todas as carreiras, inclusive as salvas; entre dois treinadores, se anula.'
    ],
    melhorias: [
      'Preços dos jogadores mais altos e mais íngremes: overall 60 ≈ 7 mi (era 4), 70 ≈ 33 mi (era 16), 75 ≈ 70 mi (era 32). Jogador fraco quase não muda.',
      'Painéis da rodada ao vivo mostram um personagem do treinador (terno e gravata na cor do clube) no lugar do escudo, que repetia o do jogo logo abaixo.'
    ],
    otimizacoes: [],
    correcoes: [
      'Rodada salva no meio com a revisão nova das regras era recusada como "dados inválidos" ao abrir.'
    ]
  },
  {
    version: '1.0.4',
    date: '2026-12-09',
    title: 'Jogo mais justo',
    summary: 'Os motores compartilham a progressão e as chances de gol. A carreira tem menos desfalques por cartão e lesão, e mantém as vagas da Escalação e os filtros do Mercado.',
    highlights: [
      { demo: 'moments', title: 'Jogo mais justo', text: 'A criação de chances considera os espaços, a pressão e a disputa pela bola. A suspensão ocorre a cada 5 amarelos, e pancadas podem tirar o atleta só da partida em andamento.' },
      { demo: 'shirts', title: 'Vagas no campo da partida', text: 'No intervalo e nas paradas, o campo mostra as vagas livres da Escalação (ATA, SA, MC, VOL…). Arraste um titular para uma delas e ele passa a jogar ali; a formação se ajusta sozinha.' },
      { demo: 'beginning', title: 'Retrato do técnico', text: 'Em "O início", o cartão do técnico mostra a silhueta e as iniciais com a tinta certa para a cor do clube: escura em clubes brancos ou amarelos, clara nos escuros.' }
    ],
    novidades: [
      'Vagas fixas da Escalação no campo da partida: arraste um titular para uma vaga livre para mudar a posição dele durante o jogo.'
    ],
    melhorias: [
      'Mercado: o filtro de overall agora é por faixa (até 45, 45 – 60, 60 – 75, 75+) no lugar de "45+, 50+, 55+…".',
      'Retrato do técnico em "O início" com silhueta e iniciais.'
    ],
    otimizacoes: [],
    correcoes: [
      'A vantagem de um elenco de melhor nível passa pela construção da jogada, pelas disputas de espaço e pela finalização.',
      'Desfalques demais: quase toda rodada alguém ficava fora. A suspensão por cartões passou de 3 para 5 amarelos (vermelho continua 1 jogo), e a maioria das lesões agora é pancada, sem perder jogo; as demais tiram 1 rodada, às vezes 2.',
      'Propostas de outros clubes pelos seus jogadores chegavam quase toda rodada: agora são raras, cerca de uma a cada 28 rodadas, nunca duas seguidas.',
      'Elenco com muitos jogadores era cortado no fim da tabela: agora a tabela rola, com o cabeçalho fixo.',
      'Retrato do técnico ficava todo branco em clubes de cor clara (como o Novorizontino).'
    ]
  },
  {
    version: '1.0.3',
    date: '2026-12-09',
    title: 'Nota ao vivo',
    summary: 'A tela de substituições mostra a nota de cada jogador durante a partida, e meio-campistas e meias deixaram de aparecer como improvisados na posição certa.',
    highlights: [
      { demo: 'shirts', title: 'Nota ao vivo', text: 'Cada jogador em campo tem a nota da partida no canto da camisa (verde, amarela ou vermelha), e o melhor do time ganha uma estrela. Ajuda a decidir quem sai.' }
    ],
    novidades: [
      'Nota ao vivo (0 a 10) de cada jogador em campo na tela de substituições, com estrela para o melhor do time.'
    ],
    melhorias: [
      'Meio-campista (MC) e meia ofensivo (MEI) contam um ao outro como posição secundária, como o "M" do Brasfoot: aparecem na posição e o melhor 11 já leva isso em conta.'
    ],
    otimizacoes: [],
    correcoes: [
      'A Escalação marcava como improvisado (vermelho) quem só estava adaptado (amarelo): a conta usava o rendimento, não o encaixe na vaga.'
    ]
  },
  {
    version: '1.0.2',
    date: '2026-12-09',
    title: 'Vários treinadores na rodada',
    summary: 'Com treinadores em ligas diferentes, cada liga ganha o seu painel e todo mundo joga ao mesmo tempo. Quem preferir o jeito do Brasfoot pode jogar uma liga por vez.',
    highlights: [
      { demo: 'split', title: 'Tela dividida', text: 'Cada liga com treinador vira um painel: placar grande, relógio, posse, finalizações, último lance e a rodada inteira daquela liga. De 2 a 10 treinadores, a grade se arruma sozinha.' },
      { demo: 'steps', title: 'Uma liga por vez', text: 'Como no Brasfoot: uma liga termina e a próxima começa, com o placar de quem já jogou. Dá para trocar na hora, no alto da rodada, ou em Opções.' }
    ],
    novidades: [
      'Tela dividida na rodada ao vivo: um painel por liga com treinador, todas jogando ao mesmo tempo.',
      'Modo uma liga por vez (estilo Brasfoot), com as etapas da rodada e o botão para a próxima liga.',
      'Opção "Rodada com vários treinadores" em Opções, salva na carreira.',
      'Resultado do treinador (vitória, empate ou derrota) no fim de cada jogo da tela dividida.'
    ],
    melhorias: [
      'Cada liga tem o seu relógio; a rodada salva o minuto de cada partida e retoma do ponto certo.',
      'Botão para ver um painel em tela cheia e voltar a todos.',
      'A faixa de gol saiu da rodada ao vivo.'
    ],
    otimizacoes: [
      'Na tela dividida, só as partes que mudaram são redesenhadas, e a rolagem de cada painel fica onde está.'
    ],
    correcoes: []
  },
  {
    version: '1.0.1',
    date: '2026-12-08',
    title: 'Ajustes da 1.0',
    summary: 'Correções do que vocês encontraram na 1.0: elenco que sumia, troca de posição no intervalo, gols do segundo treinador, força mais baixa na tela, mercado mais folgado e animações mais leves.',
    highlights: [
      { demo: 'shirts', title: 'Intervalo sem travas', text: 'Quem já vai ser substituído ainda pode trocar de posição arrastando, e a formação escolhida no intervalo vale na hora, sem desfazer as trocas.' },
      { demo: 'profiles', title: 'Animações mais leves', text: 'O cenário da abertura e de "O início" agora é desenhado uma vez e reaproveitado; câmera, clarão e escurecimento ficam com a placa de vídeo.' },
      { demo: 'window', title: 'Barra da janela nas cores do jogo', text: 'A barra de título do Windows deixou de ser branca: fica escura, ou clara no tema claro.' }
    ],
    novidades: [
      'Barra de título da janela nas cores do jogo, acompanhando o tema claro ou escuro.'
    ],
    melhorias: [
      'Força e atributos aparecem 12 pontos abaixo, mais perto da escala do Brasfoot (vale também para saves antigos; a economia e o motor não mudam).',
      'Mercado com linhas mais folgadas e quantidade de linhas pelo espaço real da tela (inclusive com zoom do Windows).',
      'Placar preto em todos os jogos dos treinadores na rodada ao vivo.'
    ],
    otimizacoes: [
      'Cenário da abertura e de "O início" guardado em imagem, com teto de resolução e sem brilho por sombra (shadowBlur).',
      'Animações só com transformação e opacidade (sem desfoque, sombra animada ou filtro SVG).'
    ],
    correcoes: [
      'Lista do elenco aparecia vazia depois de criar a carreira.',
      'Troca de posição entre titulares no intervalo não funcionava com substituições marcadas.',
      'Formação escolhida no intervalo desfazia as trocas de posição feitas depois.'
    ]
  },
  {
    version: '1.0.0',
    date: '2026-12-08',
    title: 'Premium Motion',
    summary: 'O jogo ganhou cara de simulador moderno sem perder a praticidade do Brasfoot: abertura de estádio, o início cinematográfico de cada carreira, momentos marcantes com identidade própria e uma janela só do jogo.',
    highlights: [
      { demo: 'opening', title: 'Abertura cinematográfica', text: 'Refletores acendendo, linhas do campo se desenhando e a revelação do BRASFC V2 enquanto o jogo carrega de verdade. Dá para pular ou desligar.' },
      { demo: 'beginning', title: 'O início da sua carreira', text: 'A criação da carreira virou a chegada ao clube: escudo, treinador, prancheta e cada etapa real do universo sendo montada, sem porcentagem inventada.' },
      { demo: 'moments', title: 'Momentos com identidade', text: 'Títulos, acessos, rebaixamentos, contratações, sorteios, prêmios, gols e virada de temporada têm cada um a sua animação e o seu som.' },
      { demo: 'profiles', title: 'Perfis gráficos', text: 'Econômico, Equilibrado, Premium e Ultra Cinematic. Partículas, efeitos, intensidade, sons, abertura e limite de FPS ajustáveis; animações acompanham monitores de até 500 Hz.' },
      { demo: 'window', title: 'Janela própria', text: 'O BRASFC-V2.exe abre o jogo numa janela dele, sem moldura nem atalhos de navegador, e grava o save antes de fechar.' },
      { demo: 'shirts', title: 'Substituições com camisas', text: 'Na partida, segure a camisa de quem está no banco e solte sobre o titular. Arraste um titular para outra posição para trocar os dois.' }
    ],
    novidades: [
      'Abertura cinematográfica com sons sintetizados no próprio jogo (100% offline).',
      'Tela "O início" na criação da carreira, com cada treinador e clube apresentados um a um.',
      'Tela de novidades na primeira abertura de cada versão e histórico de atualizações no menu.',
      'Animações próprias para títulos, acessos, rebaixamentos, contratações, vendas, sorteios de copas, prêmios da temporada, entrada em campo, e nova temporada.',
      'Indicador de salvamento que só confirma "Salvo" depois que o save foi gravado de fato.',
      'Configurações gráficas com quatro perfis e ajustes individuais.',
      'Escalação de qualquer time (aba Times) e consulta da tática do adversário durante a partida.'
    ],
    melhorias: [
      'Telas compactas que cabem inteiras na tela, sem barras de rolagem: agenda, times, mercado, finanças e substituições.',
      'Cartão do próximo jogo mostra a rodada da competição, não a semana do calendário.',
      'Copas nacionais com o nome de verdade (Copa do Brasil, Copa Argentina, Copa do Rei...).',
      'Janelas abrem e fecham com mola, e as telas trocam com transição.'
    ],
    otimizacoes: [
      'Motor de movimento Ultra Motion X: animações no compositor (GPU), laço de quadros só enquanto há animação e pausa com a janela oculta.',
      'Ajuste automático: se os quadros engasgarem, só a decoração diminui e o jogo sugere um perfil mais leve.',
      'Placa de vídeo integrada liberada na janela própria (PCs antigos como Intel HD 2000/3000).',
      'Sem desfoque de fundo e sombras pesadas nas telas do dia a dia.'
    ],
    correcoes: [
      'Carreiras com mais de quatro treinadores voltam a abrir pelo menu Carregar jogo.',
      'Cliques nos times durante a partida ao vivo não se perdem mais.',
      'Texto cortado na agenda ("a jog.") e listas com rolagem lateral.'
    ]
  },
  {
    version: '0.9.3',
    date: '2026-12-08',
    title: 'Patrocínio e TV',
    summary: 'Seletor visual de patrocínio master e contrato de TV.',
    highlights: [],
    novidades: ['Patrocínio e TV com marcas, ficha da proposta e comparação dos contratos.', 'O BRASFC-V2.exe passou a se atualizar sozinho e ganhou o ícone do jogo.'],
    melhorias: ['Semanas sem jogo de treinador humano são simuladas direto até o próximo jogo.', 'Até dez treinadores na mesma carreira.'],
    otimizacoes: ['Ultra Motion X 1.3.0 nas transições e no arrastar e soltar.'],
    correcoes: ['Estaduais e regionais saíram (os dados do banco estavam incompletos).']
  },
  {
    version: '0.9.2',
    date: '2026-12-08',
    title: 'Economia do Brasfoot',
    summary: 'Preços, salários, TV e patrocínio na curva do Brasfoot clássico.',
    highlights: [],
    novidades: ['Mercado com filtros e tela de oferta com valores por extenso.', 'Empréstimos bancários grandes, patrocínio master e contrato de TV.'],
    melhorias: ['Elenco enxuto com posição, lado, overall, energia, valor, características, idade e gols.', 'Características no estilo Brasfoot em siglas.'],
    otimizacoes: [],
    correcoes: ['Craques ficaram difíceis de contratar: clube pede acima do valor e jogador recusa time fraco.']
  },
  {
    version: '0.9.1',
    date: '2026-12-08',
    title: 'Overall do Brasfoot',
    summary: 'Overall dos jogadores na escala do Brasfoot.',
    highlights: [],
    novidades: [],
    melhorias: ['Overall do banco importado na escala do Brasfoot.'],
    otimizacoes: [],
    correcoes: ['Erro da janela Opções e escalação em telas menores.']
  },
  {
    version: '0.9.0',
    date: '2026-12-08',
    title: 'Competições',
    summary: 'Copas continentais, Mundial de Clubes, Copa do Mundo e seleções.',
    highlights: [],
    novidades: ['Copas continentais, Mundial de Clubes, Copa do Mundo e convites para treinar seleções.'],
    melhorias: ['Suspensão contada por competição.'],
    otimizacoes: [],
    correcoes: []
  },
  {
    version: '0.8.0',
    date: '2026-12-08',
    title: 'Escalação no estilo Brasfoot',
    summary: 'Campo com arrastar e soltar para montar o time.',
    highlights: [],
    novidades: ['Escalação no campo com arrastar e soltar e escalações salvas.', 'Mercado de treinadores: propostas com prazo e de fim de temporada.'],
    melhorias: [],
    otimizacoes: [],
    correcoes: []
  },
  {
    version: '0.7.0',
    date: '2026-12-08',
    title: 'Vida de clube',
    summary: 'Base, aposentadoria, demissão e empréstimos.',
    highlights: [],
    novidades: ['Categoria de base com peneira, aposentadoria, demissão de treinador e empréstimo de jogadores.', 'Renovação automática de contratos.'],
    melhorias: ['Seletor de time no novo jogo; rodada ao vivo centrada no jogo do treinador.'],
    otimizacoes: [],
    correcoes: []
  },
  {
    version: '0.3.0',
    date: '2026-12-08',
    title: 'Finanças',
    summary: 'Economia completa no motor da carreira.',
    highlights: [],
    novidades: ['Tela de finanças em abas, bilheteria, obras no estádio e compra com salário.', 'Rodada ao vivo no estilo Brasfoot, substituições e turnos entre treinadores.'],
    melhorias: ['Calendário com mando alternado.'],
    otimizacoes: [],
    correcoes: []
  },
  {
    version: '0.2.0',
    date: '2026-12-07',
    title: 'Motor do BRASFC',
    summary: 'O motor de partidas do BRASFC original ligado à carreira.',
    highlights: [],
    novidades: ['Motor de partidas do BRASFC original, táticas e escalação por posição.', 'Executável para Windows com atualização automática.'],
    melhorias: ['Nova interface de manager clássico.'],
    otimizacoes: [],
    correcoes: []
  }
];
