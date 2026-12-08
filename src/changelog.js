/* BRASFC V2 · manifesto de novidades por versão (a tela "Novidades" e o histórico leem daqui).
 * Cada versão: destaques (com a demonstração animada que a tela mostra), novidades, melhorias,
 * otimizações e correções. A mais nova vem primeiro. */
window.BRASFC_CHANGELOG = [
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
      'Animações próprias para títulos, acessos, rebaixamentos, contratações, vendas, sorteios de copas, prêmios da temporada, entrada em campo, gols e nova temporada.',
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
