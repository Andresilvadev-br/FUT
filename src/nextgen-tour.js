/* BRASFC V2 · Next Generation em movimento.
 * Tela de novidades dinâmica: um capítulo para cada uma das 15 etapas, cada um com o estádio de verdade (UltraPitch 2D)
 * mostrando ao vivo o que a etapa trouxe: as 20 arquiteturas se revezando, os 15 entornos, a obra no estádio, as
 * famílias de jogada, as comemorações, a torcida, a beira do campo, a abertura da transmissão e o clima mudando.
 * É só desenho: nenhum lance passa pelo motor e nada é salvo (a câmera do tour não muda as preferências do jogador). */
globalThis.BrasfcNextGenTour = (() => {
  const esc = text => String(text ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const calm = () => document.documentElement.dataset.calm === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const UP = () => globalThis.UltraPitch, US = () => globalThis.UltraStadium, LW = () => globalThis.LivingWorld;
  const CHAPTER_SECONDS = 13, SEEN = 'brasfc-v2:ng-tour-visto';
  const pending = () => { try { return !localStorage.getItem(SEEN); } catch { return false; } };
  const markSeen = () => { try { localStorage.setItem(SEEN, '1'); } catch { /* sem armazenamento */ } };

  const FAMILY_LABEL = {
    construcao: 'Construção', 'chute-de-fora': 'Chute de fora', pivo: 'Pivô', 'terceiro-homem': 'Terceiro homem', sobra: 'Sobra',
    'cruzamento-fundo': 'Cruzamento da linha de fundo', 'cruzamento-antecipado': 'Cruzamento antecipado', 'cruzamento-recuado': 'Cruzamento recuado',
    'inversao-cruzamento': 'Inversão e cruzamento', ultrapassagem: 'Ultrapassagem do lateral', 'drible-corte': 'Drible e corte', arrancada: 'Arrancada',
    giro: 'Giro', tabelinha: 'Tabelinha', 'tabela-dupla': 'Tabela dupla', enfiada: 'Enfiada', cobertura: 'Cobertura', diagonal: 'Diagonal',
    'toque-toque': 'Toque a toque', triangulacao: 'Triangulação', 'contra-ataque': 'Contra-ataque', 'contra-lancamento': 'Contra-ataque por lançamento',
    'contra-conducao': 'Contra-ataque em condução', tabela: 'Tabela', inversao: 'Inversão', recuo: 'Recuo', conducao: 'Condução', parede: 'Parede',
    'entre-linhas': 'Entre linhas', 'apoio-lateral': 'Apoio pelo lado', protecao: 'Proteção', 'saida-rapida': 'Saída rápida', 'ligacao-direta': 'Ligação direta',
  };
  const CELEB_LABEL = {
    slide: 'Deslizando de joelhos', crowd: 'Correndo para a torcida', arms: 'Braços abertos', bench: 'Festa com o banco', badge: 'Beijo no escudo',
    fetch: 'Busca a bola para recomeçar', airplane: 'Aviãozinho', flip: 'Mortal', knees: 'De joelhos', shush: 'Silêncio para a torcida rival',
    dance: 'Dancinha', pile: 'Montinho', heart: 'Coração', cradle: 'Embalar o bebê', assist: 'Abraço no garçom',
  };
  const SCENERY_LABEL = name => LW()?.spec?.(name)?.label || name;
  const ARCH_LABEL = name => US()?.spec?.(name)?.label || name;
  const FAMILY_NAME = { modesto: 'Modesto', popular: 'Popular', classico: 'Clássico', europeu: 'Europeu', arena: 'Arena' };

  // ---------- capítulos ----------
  // scene: como o estádio de cada capítulo é montado e o que acontece nele. hud(): linha ao vivo sobre o campo.
  const CHAPTERS = [
    { k: 'Auditoria e correções', v: '2.7.0', lead: 'A partida 2.5D passou por uma auditoria automática com o motor real antes de tudo começar.',
      points: ['A bola nunca some nas bolas paradas: volta pelo ar até o ponto da cobrança', 'Ninguém corre mais que um arranque de verdade', 'Botões do mesmo time não se empilham', 'Lançamentos com altura de verdade'],
      scene: { arch: 'popular', time: 'dia', events: ['corner', 'foul', 'chance', 'goal'] },
      hud: () => 'Auditoria: 82.143 quadros · 0 bolas teletransportando · 0 jogadores fora do campo' },
    { k: 'Ultra Stadium', v: '2.8.0', lead: '20 arquiteturas modulares em 5 famílias, com centenas de combinações de anéis, coberturas, materiais e cores.',
      points: ['Bairro, interior, em obras, setores e ferradura', 'Inglês, caldeirão, olímpico e alçapão sul-americano', 'Anel duplo, teto retrátil e arenas modernas', 'Cada clube tem a sua; obras e pacotes gráficos escolhem outra'],
      scene: { cycle: 'arch', every: 2.6, time: 'dia' },
      hud: s => 'Arquitetura ' + (s.i + 1) + ' de 20 · ' + ARCH_LABEL(s.arch) + ' · família ' + (FAMILY_NAME[US()?.spec?.(s.arch)?.family] || '') },
    { k: 'Living World', v: '2.9.0', lead: 'O estádio não flutua no vazio: 15 entornos vivos ao redor, com gente chegando ao longo do jogo.',
      points: ['Estacionamentos que enchem e esvaziam, carros sem colisão', 'Bilheterias, catracas com fila e lanchonetes', 'Ônibus das delegações, metrô, ambulantes e policiamento', 'Do litoral ao cerrado, da metrópole ao morro'],
      scene: { cycle: 'scenery', every: 2.8, time: 'dia', aerial: true, cfg: { broadcast: false } },
      hud: s => 'Entorno ' + (s.i + 1) + ' de 15 · ' + SCENERY_LABEL(s.scenery) },
    { k: 'Melhorias do estádio', v: '2.10.0', lead: '20 categorias de melhoria em 4 grupos, cada uma com níveis, custo, manutenção e efeito. E a obra aparece no estádio.',
      points: ['Estrutura, torcedor, negócios e sustentabilidade', 'Guindaste, andaimes, tapume e setor interditado durante a obra', 'Escolha da arquitetura dentro do estilo do estádio', 'Quem nunca mexeu no estádio não muda nada na economia'],
      scene: { arch: 'setores', time: 'dia', works: true, cfg: { tvCamera: false, zoom: .7 } },
      hud: s => 'Melhoria ' + (s.i % 20 + 1) + ' de 20 · ' + (s.upgrade || '') },
    { k: 'Football Intelligence', v: '2.11.0', lead: 'Sem a bola o time também joga: cada jogador tem uma intenção e a defesa nunca congela.',
      points: ['Apoio em diagonal e infiltração no buraco da última linha', 'Ultrapassagem do lateral e cobertura', 'Marcação de quem infiltra', 'Linha defensiva que sobe e recua junta'],
      scene: { arch: 'olimpico', time: 'dia', cfg: { tvCamera: false, zoom: .92 }, events: ['chance', 'corner', 'chance'] },
      hud: () => 'Movimento sem bola ao vivo · linha defensiva, apoio, infiltração e cobertura' },
    { k: 'Football Motion', v: '2.12.0', lead: '33 famílias de jogada: 23 jeitos de chegar ao gol e 10 de ligar o jogo, escolhidos pelo que o motor decidiu.',
      points: ['Cruzamento da linha de fundo, antecipado, recuado e com inversão', 'Tabelinha, tabela dupla, triangulação e terceiro homem', 'Arrancada, drible e corte, giro, pivô e chute de fora', 'Contra-ataque por lançamento ou em condução'],
      scene: { arch: 'ferradura', time: 'dia', motion: true },
      hud: s => s.family ? 'Jogada: ' + (FAMILY_LABEL[s.family] || s.family) + ' · ' + s.seen + (s.seen === 1 ? ' família' : ' famílias') + ' neste tour' : 'Preparando a próxima jogada…' },
    { k: 'Ultra Celebration', v: '2.13.0', lead: '15 comemorações, escolhidas pelo placar: quem empata ou vira explode, quem ainda perde busca a bola no gol.',
      points: ['Deslizando de joelhos, aviãozinho, mortal, dancinha e montinho', 'Coração, embalar o bebê e silêncio para a torcida rival', 'Quem sofreu o gol reage', 'Final decidida com taça erguida e volta olímpica'],
      scene: { arch: 'caldeirao', time: 'noite', celebrate: true },
      hud: s => s.celeb ? 'Comemoração: ' + (CELEB_LABEL[s.celeb] || s.celeb) : 'Atacando…' },
    { k: 'Ultra Crowd', v: '2.14.0', lead: 'A torcida chega aos poucos, faz mosaico, ola, bandeirão e avalanche, vaia e vai embora na goleada.',
      points: ['Entrada aos poucos até os 15 minutos', 'Mosaico em etapas antes do jogo e na volta do intervalo', 'Ola, bandeirões, sinalizadores e avalanche no gol', 'Vaias, abandono na goleada e saída no fim'],
      scene: { arch: 'sulamericano', time: 'noite', crowd: true },
      hud: s => 'Torcida: ' + (s.crowdAct || 'cantando') },
    { k: 'Living Touchline', v: '2.15.0', lead: 'A beira do campo ganhou vida própria, junto dos técnicos, dos reservas aquecendo e dos gandulas.',
      points: ['Bandeirinhas acompanhando a linha de impedimento', 'Oito fotógrafos atrás dos gols, com flash nas chances', 'Seguranças de colete e cinegrafista no trilho', 'Médicos de plantão'],
      scene: { arch: 'ingles', time: 'noite', touchline: true, events: ['chance', 'chance', 'goal'] },
      hud: s => 'Beira do campo: ' + (s.crew ? s.crew.bandeirinhas + ' bandeirinhas · ' + s.crew.fotografos + ' fotógrafos · ' + s.crew.segurancas + ' seguranças · ' + s.crew.cinegrafista + ' cinegrafista · ' + s.crew.medicos + ' médicos' : 'bandeirinhas, fotógrafos, seguranças, cinegrafista e médicos') },
    { k: 'Ultra Cinematic', v: '2.16.0', lead: 'Cada jogo abre como uma transmissão de TV: tomada aérea, selo AO VIVO, ônibus chegando e escalações na entrada.',
      points: ['Tomada aérea do estádio e do entorno', 'Ônibus das delegações com batedores', 'Entrada pelo túnel com as escalações na tela', 'Replays em três ângulos; um toque pula a abertura'],
      scene: { arch: 'anel-duplo', time: 'tarde', opening: true, cfg: { broadcast: true } },
      hud: s => s.opening ? 'Abertura da transmissão · vista aérea' : 'Entrada dos times · escalações' },
    { k: 'Ultra Atmosphere', v: '2.17.0', lead: 'O tempo muda durante o jogo: a tarde escurece, os refletores acendem, a chuva aperta e alivia.',
      points: ['Jogos de manhã com sol baixo e sombras longas', 'Fim de tarde que escurece, com refletores acendendo no segundo tempo', 'Chuva inclinada pelo vento, gramado molhando e com poças', 'Neblina passando e gramado gastando nas áreas'],
      scene: { arch: 'retratil', cycle: 'weather', every: 3.2 },
      hud: s => 'Clima: ' + (s.weatherLabel || '') },
    { k: 'Ultra Performance', v: '2.18.0', lead: 'Tudo isso tinha que rodar liso, inclusive em vários jogos ao mesmo tempo no MultiView.',
      points: ['Quadros no ritmo do monitor e resolução adaptativa', 'Camadas do estádio guardadas em cache', 'MultiView 21% mais leve em memória', 'Painel fora da tela não gasta processamento'],
      scene: { arch: 'arena', time: 'noite', events: ['chance', 'corner', 'goal'] },
      hud: s => 'Neste aparelho, agora: ' + (s.ms != null ? s.ms.toFixed(2).replace('.', ',') + ' ms por quadro' : 'medindo…') },
    { k: 'Validação e testes', v: '2.19.0', lead: 'Uma validação completa confere a Next Generation inteira com o motor real e quadros reais.',
      stats: [['233', 'testes automáticos'], ['82.143', 'quadros auditados'], ['0', 'desfechos escondidos'], ['0,6 ms', 'por quadro à noite']],
      points: ['20 estádios, 7 climas, torcida e beira do campo', 'Partidas em 1x, 4x e 8x', 'MultiView com 1, 4 e 8 painéis', 'Jogo noturno 14 vezes mais leve'],
      scene: { arch: 'bairro', time: 'noite', speed: 4, events: ['chance', 'goal', 'corner', 'foul'] },
      hud: () => 'Rodando em 4x · os lances continuam fiéis em qualquer velocidade' },
    { k: 'Regras e compatibilidade', v: '2.20.0', lead: 'Nada do que já existia ficou para trás. Cada versão confere automaticamente as regras do jogo.',
      points: ['Jogadores de botão e vista 2.5D como padrão; tela Clássica no PC', '100% offline; o motor decide, a animação só mostra', 'Saves antigos abrem com a mesma economia', 'Multiplayer local, MultiView e pacotes gráficos preservados'],
      scene: { arch: 'interior', time: 'dia', events: ['chance', 'goal'] },
      hud: () => 'Seus saves, seu estilo de jogo e seu modo offline continuam iguais' },
    { k: 'Entrega', v: '2.21.0', lead: 'A Next Generation está completa. Estes são os números do que chegou:',
      stats: [['20', 'arquiteturas'], ['15', 'entornos vivos'], ['20', 'melhorias de estádio'], ['33', 'famílias de jogada'], ['15', 'comemorações']],
      points: [],
      scene: { cycle: 'arch', every: 1.6, time: 'noite', events: ['goal'] },
      hud: () => 'Next Generation · 15 de 15 etapas concluídas', final: true },
  ];

  const WEATHER = [
    { label: 'manhã de sol baixo', time: 'manha', weather: 'limpo', minute: 20 },
    { label: 'fim de tarde, refletores acendendo', time: 'tarde', weather: 'limpo', minute: 82 },
    { label: 'noite de refletores', time: 'noite', weather: 'limpo', minute: 40 },
    { label: 'chuva forte com vento', time: 'tarde', weather: 'chuva', minute: 60, rain: .95 },
    { label: 'neblina passando', time: 'noite', weather: 'neblina', minute: 30 },
  ];
  const CROWD_ACTS = [['mosaico', v => v.touchTest.mosaic()], ['ola', v => v.touchTest.ola()], ['sinalizadores', v => { v.touchTest.flares('home'); v.touchTest.flares('away'); }], ['bandeirão', v => v.touchTest.bandeirao('home')]];
  const MOTION_KINDS = ['cross', 'onetwo', 'solo', 'through', 'tiki', 'counter', 'build'];

  // ---------- estilo ----------
  let styled = false;
  function css() {
    if (styled) return; styled = true;
    const style = document.createElement('style');
    style.textContent = `
.ngt{position:fixed;inset:0;z-index:10001;background:#050806;color:#e9f3e2;font-family:inherit;opacity:0;transition:opacity .35s ease;overflow:hidden;touch-action:pan-y}
.ngt.on{opacity:1}
.ngt canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.ngt-shade{position:absolute;inset:0;pointer-events:none;background:linear-gradient(90deg,rgba(5,8,6,.94) 0,rgba(5,8,6,.78) 30%,rgba(5,8,6,0) 58%),linear-gradient(0deg,rgba(5,8,6,.92) 0,rgba(5,8,6,0) 26%)}
.ngt-top{position:absolute;left:clamp(16px,3vw,40px);right:clamp(16px,3vw,40px);top:clamp(12px,2.4vw,28px);display:flex;align-items:center;gap:12px;z-index:2}
.ngt-brand{font-size:11px;font-weight:900;letter-spacing:.2em;text-transform:uppercase;color:#0b1408;background:#c5fb79;border-radius:99px;padding:6px 12px;white-space:nowrap}
.ngt-count{font-weight:800;color:#dfe9d9;font-size:13px;font-variant-numeric:tabular-nums;background:rgba(8,13,10,.7);border-radius:99px;padding:5px 10px;backdrop-filter:blur(6px)}
.ngt-x{margin-left:auto;appearance:none;border:1px solid rgba(255,255,255,.18);background:rgba(10,16,12,.6);color:#fff;width:40px;height:40px;border-radius:12px;font-size:18px;cursor:pointer;backdrop-filter:blur(6px)}
.ngt-panel{position:absolute;left:clamp(16px,3vw,40px);top:clamp(70px,11vh,120px);width:min(460px,44vw);z-index:2}
.ngt-ver{display:inline-block;font-size:12px;font-weight:900;color:#c5fb79;letter-spacing:.12em;text-transform:uppercase;margin-bottom:8px}
.ngt-panel h2{margin:0 0 10px;font-size:clamp(28px,4.2vw,54px);line-height:1;font-weight:900;letter-spacing:-.02em}
.ngt-lead{margin:0 0 16px;color:#cbd8c4;font-size:clamp(14px,1.35vw,17px);line-height:1.45}
.ngt-points{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.ngt-points li{position:relative;padding-left:22px;color:#dfe9d9;font-size:clamp(13px,1.15vw,15px);line-height:1.35;opacity:0;transform:translateX(-12px);transition:opacity .45s ease,transform .45s cubic-bezier(.2,.8,.2,1);transition-delay:calc(var(--k)*.12s + .25s)}
.ngt-points li::before{content:'';position:absolute;left:0;top:.45em;width:10px;height:10px;border-radius:3px;background:#c5fb79;box-shadow:0 0 12px rgba(197,251,121,.6)}
.ngt-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(96px,1fr));gap:10px;margin:0 0 16px}
.ngt-stats div{background:rgba(197,251,121,.08);border:1px solid rgba(197,251,121,.28);border-radius:14px;padding:10px 12px;opacity:0;transform:translateY(10px);transition:opacity .45s ease,transform .45s ease;transition-delay:calc(var(--k)*.1s + .2s)}
.ngt-stats b{display:block;font-size:clamp(22px,2.6vw,34px);font-weight:900;color:#c5fb79;font-variant-numeric:tabular-nums;line-height:1.05}
.ngt-stats small{color:#b9c7b3;font-size:12px}
.ngt-panel.in .ngt-points li,.ngt-panel.in .ngt-stats div{opacity:1;transform:none}
.ngt-panel h2,.ngt-lead,.ngt-ver{transition:opacity .35s ease,transform .35s ease}
.ngt-panel.out h2,.ngt-panel.out .ngt-lead,.ngt-panel.out .ngt-ver{opacity:0;transform:translateY(8px)}
.ngt-hud{position:absolute;right:clamp(16px,3vw,40px);bottom:clamp(92px,15vh,128px);z-index:2;max-width:min(560px,52vw);background:rgba(8,13,10,.72);border:1px solid rgba(197,251,121,.3);border-radius:12px;padding:9px 14px;font-weight:800;font-size:13px;color:#e9f3e2;backdrop-filter:blur(8px);display:flex;align-items:center;gap:9px}
.ngt-hud i{width:8px;height:8px;border-radius:50%;background:#ff3b3b;box-shadow:0 0 10px #ff3b3b;flex:none;animation:ngt-live 1.2s ease-in-out infinite}
@keyframes ngt-live{50%{opacity:.35}}
.ngt-bottom{position:absolute;left:clamp(16px,3vw,40px);right:clamp(16px,3vw,40px);bottom:clamp(14px,2.6vh,26px);z-index:2;display:flex;align-items:center;gap:12px}
.ngt-rail{flex:1;display:flex;gap:4px;min-width:0}
.ngt-rail button{flex:1;appearance:none;border:0;background:none;padding:14px 0 6px;cursor:pointer;position:relative;min-width:0}
.ngt-rail button span{display:block;height:5px;border-radius:3px;background:rgba(255,255,255,.18);overflow:hidden}
.ngt-rail button span i{display:block;height:100%;width:0;background:#c5fb79;border-radius:3px}
.ngt-rail button.done span i{width:100%;opacity:.55}
.ngt-rail button em{position:absolute;left:0;right:0;top:-14px;font-style:normal;font-size:11px;font-weight:800;color:#c5fb79;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:0;transition:opacity .2s}
.ngt-rail button.on em,.ngt-rail button:hover em{opacity:1}
.ngt-btn{appearance:none;border:1px solid rgba(255,255,255,.18);background:rgba(10,16,12,.7);color:#fff;height:42px;min-width:42px;border-radius:12px;font:inherit;font-weight:900;cursor:pointer;padding:0 12px;backdrop-filter:blur(6px)}
.ngt-btn.go{background:#c5fb79;color:#0b1408;border-color:#c5fb79}
.ngt-btn:focus-visible,.ngt-x:focus-visible,.ngt-rail button:focus-visible{outline:3px solid #fff;outline-offset:2px}
.ngt-btn svg{width:16px;height:16px;display:block}
@media (max-width:760px),(orientation:portrait){
  .ngt canvas{height:46%}
  .ngt-shade{background:linear-gradient(0deg,#050806 0,#050806 54%,rgba(5,8,6,0) 64%)}
  .ngt-panel{top:auto;bottom:86px;left:16px;right:16px;width:auto;max-height:calc(54% - 96px);overflow:auto}
  .ngt-panel h2{font-size:30px}
  .ngt-hud{left:16px;right:16px;max-width:none;bottom:auto;top:calc(46% - 52px);font-size:12px}
  .ngt-rail button em{display:none}
}
html[data-calm="1"] .ngt,html[data-calm="1"] .ngt *{transition:none!important;animation:none!important}
@media (prefers-reduced-motion:reduce){.ngt,.ngt *{transition:none!important;animation:none!important}}`;
    document.head.appendChild(style);
  }

  const ICON = {
    prev: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    next: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    pause: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3v10M11 3v10" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    play: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3l8 5-8 5z" fill="currentColor"/></svg>',
  };

  // ---------- cena ao vivo ----------
  const TEAMS = { home: { id: 'ng-tour-casa', name: 'Atlético Rubro', color: '#c4161c' }, away: { id: 'ng-tour-fora', name: 'Esporte Celeste', color: '#2f6fd6' } };
  const LOOKS = { homeLook: { a: '#c4161c', b: '#111111' }, awayLook: { a: '#2f6fd6', b: '#ffffff' } };
  function squad() {
    const list = [], labels = new Map();
    const spots = [[50, 95], [15, 75], [38, 78], [62, 78], [85, 75], [30, 55], [50, 58], [70, 55], [20, 30], [50, 25], [80, 30]];
    const names = ['Goleiro', 'Lateral', 'Zagueiro', 'Zagueiro', 'Lateral', 'Volante', 'Meia', 'Meia', 'Ponta', 'Centroavante', 'Ponta'];
    for (const side of ['home', 'away']) spots.forEach(([x, y], i) => {
      const id = side + i, keeper = !i, f = keeper ? 0 : Math.max(.08, (100 - y) / 90);
      list.push({ id, side, keeper, f, bu: keeper ? 3 : 8 + f * 38, bv: 10 + x * .8, seed: i * 1.7 });
      labels.set(id, { number: i + 1, name: names[i] });
    });
    return { list, labels };
  }
  function model(sc, over = {}) {
    const arch = over.arch || sc.arch || 'arena', spec = US()?.spec?.(arch) || { family: 'arena', cap: 40000 };
    const capacity = spec.cap || 40000;
    const arena = { style: spec.family, architecture: arch, custom: true, roof: 2, seats: 2, lights: 2, screen: 1, access: 2, pitch: 1 };
    if (sc.works) arena.works = { key: 'estrutura', total: 10, left: 5 };
    const m = UP().stadiumFor(TEAMS.home, TEAMS.away, { capacity, crowd: capacity * .86, big: true, week: 5, time: over.time || sc.time || 'dia', weather: over.weather || sc.weather || 'limpo', arena, ...LOOKS });
    if (over.scenery) m.scenery = over.scenery;
    if (sc.touchline) m.coaches = { home: 'Técnico da casa', away: 'Técnico visitante' };
    return m;
  }

  function createScene(canvas, chapter) {
    const sc = chapter.scene, view = UP().createView(canvas, { mine: ['home'], cfg: sc.cfg || null });
    const s = { i: 0, t: 0, next: 1.6, sub: 0, minute: 30, ms: null, seen: 0, family: null, celeb: null, crowdAct: null, opening: false, arch: sc.arch };
    const archs = US()?.ARCHITECTURES || [], sceneries = LW()?.SURROUNDINGS || [];
    const upgrades = globalThis.V2?.ARENA_UPGRADES ? Object.values(globalThis.V2.ARENA_UPGRADES).map(u => u.name) : [];
    const { list, labels } = squad();
    const dir = globalThis.BrasfcPitch.create();
    dir.sync(list);
    if (sc.opening || sc.aerial) dir.start('home', { entrance: true, opening: sc.aerial ? 600 : 6 }); else { dir.start('home'); dir.snap(); }
    const apply = () => {
      if (sc.cycle === 'arch') { s.arch = archs[s.i % archs.length]; view.setup(model(sc, { arch: s.arch })); }
      else if (sc.cycle === 'scenery') { s.scenery = sceneries[s.i % sceneries.length]; view.setup(model(sc, { scenery: s.scenery })); }
      else if (sc.cycle === 'weather') {
        const w = WEATHER[s.i % WEATHER.length]; s.weatherLabel = w.label; s.minute = w.minute;
        view.setup(model(sc, { time: w.time, weather: w.weather })); view.forceRain = w.rain ?? null;
      } else view.setup(model(sc));
    };
    if (sc.cycle === 'arch') s.i = Math.max(0, archs.indexOf(sc.arch));
    apply();
    s.upgrade = upgrades[0] || '';
    const plays = () => Object.keys(dir.plays || {});
    let lastPlays = {};
    const push = kind => {
      const side = Math.random() < .62 ? 'home' : 'away', rival = side === 'home' ? 'away' : 'home';
      const ev = (type, react, data = {}) => dir.push({ type, side, player: side + (type === 'goal' || type === 'shot' ? 9 : 7), other: rival + '0', data, tick: 0, reveal: react ? () => view.react(react, side) : () => {} });
      if (kind === 'goal') { ev('shot', null, { buildup: { kind: MOTION_KINDS[s.sub++ % MOTION_KINDS.length] } }); ev('goal', 'goal', { assist: side + 6 }); }
      else if (kind === 'chance') { ev('shot', null, { buildup: { kind: MOTION_KINDS[s.sub++ % MOTION_KINDS.length] } }); ev('shot_saved', 'chance'); }
      else ev(kind, kind);
    };
    return {
      view,
      tick(dt, now) {
        s.t += dt; s.next -= dt;
        if (sc.cycle && s.t >= (s.cycleAt ?? sc.every)) { s.cycleAt = s.t + sc.every; s.i++; apply(); }
        if (sc.works && s.t >= (s.upAt ?? 1.1)) { s.upAt = s.t + .55; s.i++; s.upgrade = upgrades[s.i % (upgrades.length || 1)] || ''; }
        if (!dir.intro && s.next <= 0 && dir.backlog < 2) {
          if (sc.motion || sc.celebrate) { push(sc.celebrate ? 'goal' : Math.random() < .5 ? 'goal' : 'chance'); s.next = sc.celebrate ? 7.5 : 5; }
          else if (sc.crowd) { const [name, act] = CROWD_ACTS[s.sub++ % CROWD_ACTS.length]; s.crowdAct = name; act(view); if (name === 'bandeirão' || name === 'sinalizadores') push('goal'); s.next = 3.2; }
          else if (sc.events) { push(sc.events[s.sub % sc.events.length]); s.sub++; s.next = 3.4 + Math.random() * 2; }
          else s.next = 99;
        }
        const now2 = dir.plays || {};
        for (const [fam, n] of Object.entries(now2)) if (n !== lastPlays[fam] && FAMILY_LABEL[fam] && !globalThis.BrasfcPitch.FAMILIES.link.includes(fam)) s.family = fam;
        lastPlays = { ...now2 }; s.seen = plays().length;
        if (dir.celebration) s.celeb = dir.celebration.style;
        s.opening = Boolean(dir.opening);
        const speed = sc.speed || 1;
        dir.update(dt * speed, { running: true, share: .5 });
        const a = performance.now();
        view.draw({ dir, labels, running: true, minute: dir.intro ? 0 : s.minute }, now);
        const cost = performance.now() - a;
        if (s.t > 1.5) s.ms = s.ms == null ? cost : s.ms * .92 + cost * .08; // sem a montagem inicial do estádio
        if (sc.touchline && view.crew?.fotografos) s.crew = view.crew;
        if (!sc.cycle) s.minute = Math.min(89, s.minute + dt * .6);
      },
      skipOpening() { dir.skipOpening?.(); },
      state: s,
      destroy() { view.destroy?.(); },
    };
  }

  // ---------- tela ----------
  function markupChapter(ch, i) {
    return '<span class="ngt-ver">Etapa ' + (i + 1) + ' · v' + esc(ch.v) + '</span><h2>' + esc(ch.k) + '</h2><p class="ngt-lead">' + esc(ch.lead) + '</p>' +
      (ch.stats ? '<div class="ngt-stats">' + ch.stats.map(([n, l], k) => '<div style="--k:' + k + '"><b data-n="' + esc(n) + '">' + esc(n) + '</b><small>' + esc(l) + '</small></div>').join('') + '</div>' : '') +
      (ch.points.length ? '<ul class="ngt-points">' + ch.points.map((p, k) => '<li style="--k:' + k + '">' + esc(p) + '</li>').join('') + '</ul>' : '');
  }
  // Conta os números de 0 até o valor (mantém o formato: "82.143", "0,6 ms").
  function countUp(root) {
    if (calm()) return;
    root.querySelectorAll('.ngt-stats b').forEach(el => {
      const raw = el.dataset.n, m = raw.match(/^([\d.]+)(,\d+)?(.*)$/);
      if (!m) return;
      const target = Number(m[1].replace(/\./g, '')), dec = m[2] || '', tail = m[3];
      if (!target || dec) return;
      const t0 = performance.now(), dur = 1100;
      const step = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(target * e).toLocaleString('pt-BR') + tail; if (k < 1 && el.isConnected) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
  }

  function show({ start = 0 } = {}) {
    if (!UP() || !globalThis.BrasfcPitch) return Promise.resolve();
    markSeen(); css();
    const host = document.createElement('div');
    host.className = 'ngt'; host.setAttribute('role', 'dialog'); host.setAttribute('aria-modal', 'true'); host.setAttribute('aria-label', 'Next Generation em movimento');
    host.innerHTML = '<canvas aria-hidden="true"></canvas><div class="ngt-shade"></div>' +
      '<div class="ngt-top"><span class="ngt-brand">Next Generation</span><span class="ngt-count" aria-live="polite"></span><button type="button" class="ngt-x" aria-label="Fechar">✕</button></div>' +
      '<section class="ngt-panel"></section><div class="ngt-hud"><i></i><span></span></div>' +
      '<div class="ngt-bottom"><button type="button" class="ngt-btn" data-prev aria-label="Etapa anterior">' + ICON.prev + '</button>' +
      '<div class="ngt-rail" role="tablist">' + CHAPTERS.map((c, i) => '<button type="button" role="tab" aria-label="Etapa ' + (i + 1) + ': ' + esc(c.k) + '" data-go="' + i + '"><em>' + esc(c.k) + '</em><span><i></i></span></button>').join('') + '</div>' +
      '<button type="button" class="ngt-btn" data-pause aria-label="Pausar">' + ICON.pause + '</button><button type="button" class="ngt-btn go" data-next aria-label="Próxima etapa">' + ICON.next + '</button></div>';
    document.body.appendChild(host);
    const canvas = host.querySelector('canvas'), panel = host.querySelector('.ngt-panel'), hud = host.querySelector('.ngt-hud span'), count = host.querySelector('.ngt-count');
    const rail = [...host.querySelectorAll('.ngt-rail button')], pauseBtn = host.querySelector('[data-pause]'), nextBtn = host.querySelector('[data-next]');
    let index = -1, scene = null, raf = 0, last = performance.now(), elapsed = 0, paused = false, hudAt = 0, closed = false, resolveDone;
    const done = new Promise(r => { resolveDone = r; });

    function go(i) {
      i = Math.max(0, Math.min(CHAPTERS.length - 1, i));
      if (i === index) return;
      index = i; elapsed = 0;
      const ch = CHAPTERS[i];
      scene?.destroy(); scene = null;
      try { scene = createScene(canvas, ch); } catch (error) { console.error(error); }
      panel.classList.remove('in'); panel.classList.add('out');
      setTimeout(() => {
        if (closed || index !== i) return;
        panel.innerHTML = markupChapter(ch, i); panel.scrollTop = 0;
        panel.classList.remove('out');
        requestAnimationFrame(() => { panel.classList.add('in'); countUp(panel); });
      }, calm() ? 0 : 180);
      count.textContent = (i + 1) + ' de ' + CHAPTERS.length;
      rail.forEach((b, k) => { b.classList.toggle('on', k === i); b.classList.toggle('done', k < i); b.setAttribute('aria-selected', String(k === i)); const bar = b.querySelector('i'); if (k >= i) bar.style.width = ''; });
      nextBtn.setAttribute('aria-label', ch.final ? 'Fechar' : 'Próxima etapa');
      nextBtn.innerHTML = ch.final ? 'Concluir' : ICON.next;
      hud.textContent = ch.hud(scene?.state || {});
    }
    function setPaused(p) { paused = p; pauseBtn.innerHTML = p ? ICON.play : ICON.pause; pauseBtn.setAttribute('aria-label', p ? 'Continuar' : 'Pausar'); }
    function close() {
      if (closed) return; closed = true;
      cancelAnimationFrame(raf);
      removeEventListener('keydown', onKey, true);
      host.classList.remove('on');
      setTimeout(() => { scene?.destroy(); host.remove(); resolveDone(); }, calm() ? 0 : 350);
    }
    const loop = now => {
      if (closed) return;
      raf = requestAnimationFrame(loop);
      const dt = Math.min(.1, (now - last) / 1000); last = now;
      if (!scene) return;
      try { scene.tick(dt, now); } catch (error) { console.error(error); scene = null; return; }
      if (!paused) {
        elapsed += dt;
        const bar = rail[index]?.querySelector('i');
        if (bar) bar.style.width = Math.min(100, elapsed / CHAPTER_SECONDS * 100) + '%';
        if (elapsed >= CHAPTER_SECONDS && !CHAPTERS[index].final) go(index + 1);
      }
      if (now - hudAt > 250) { hudAt = now; hud.textContent = CHAPTERS[index].hud(scene.state); }
    };
    const onKey = event => {
      if (event.key === 'Escape') { event.preventDefault(); close(); }
      else if (event.key === 'ArrowRight') { event.preventDefault(); go(index + 1); }
      else if (event.key === 'ArrowLeft') { event.preventDefault(); go(index - 1); }
      else if (event.key === ' ') { event.preventDefault(); setPaused(!paused); }
    };
    addEventListener('keydown', onKey, true);
    host.querySelector('.ngt-x').addEventListener('click', close);
    host.querySelector('[data-prev]').addEventListener('click', () => go(index - 1));
    nextBtn.addEventListener('click', () => CHAPTERS[index].final ? close() : go(index + 1));
    pauseBtn.addEventListener('click', () => setPaused(!paused));
    rail.forEach((b, i) => b.addEventListener('click', () => go(i)));
    canvas.addEventListener('pointerdown', () => { if (!CHAPTERS[index].scene.aerial) scene?.skipOpening(); });
    // Deslizar para os lados troca de etapa (celular).
    let sx = null, sy = null;
    host.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    host.addEventListener('touchend', e => {
      if (sx == null) return;
      const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.4) go(index + (dx < 0 ? 1 : -1));
    }, { passive: true });
    go(start);
    requestAnimationFrame(() => requestAnimationFrame(() => host.classList.add('on')));
    raf = requestAnimationFrame(loop);
    setTimeout(() => nextBtn.focus({ preventScroll: true }), 80);
    return done;
  }

  return { show, pending, CHAPTERS, FAMILY_LABEL, CELEB_LABEL };
})();
if (typeof module !== 'undefined') module.exports = globalThis.BrasfcNextGenTour;
