/* BRASFC ONLINE · Central Online (Next Generation).
 * A primeira tela depois do login: o próximo compromisso, as pendências e todas as carreiras com clube, competição,
 * posição, forma e próximo jogo. Tudo vem de um pedido só (/v1/careers?cards=1): o servidor calcula os cartões a cada
 * rodada e o aparelho só desenha. Nada aqui é inventado: sem cartão (servidor antigo ou sala lenta), o cartão mostra
 * só o que a lista sabe. */
globalThis.BrasfcOnlineHub = (() => {
  const O = () => globalThis.BrasfcOnline, C = () => globalThis.BrasfcOnlineCareer;
  const esc = text => O().esc(text);
  const button = (...args) => O().button(...args);
  const media = new Map(); // escudos já guardados no aparelho, por carreira
  let ticker = null, poll = null;

  const pad = n => String(n).padStart(2, '0');
  function countdown(at, now) {
    const left = Math.max(0, Math.ceil((at - now) / 1000));
    if (left >= 86400) { const d = Math.floor(left / 86400); return d + (d > 1 ? ' dias' : ' dia') + ' ' + pad(Math.floor(left / 3600) % 24) + 'h'; }
    return pad(Math.floor(left / 3600)) + ':' + pad(Math.floor(left / 60) % 60) + ':' + pad(left % 60);
  }
  const short = n => {
    const v = Math.abs(n), sign = n < 0 ? '−' : '';
    return 'R$ ' + sign + (v >= 1e9 ? (v / 1e9).toFixed(1) + ' bi' : v >= 1e6 ? (v / 1e6).toFixed(1) + ' mi' : v >= 1e3 ? Math.round(v / 1e3) + ' mil' : Math.round(v)).toString().replace('.', ',');
  };
  const ICON = {
    play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l8-8M16 7l3 3"/>',
    cloud: '<path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 9.2 4.5 4.5 0 0 0 7 18z"/>',
    user: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c1.2-3.6 4-5.2 7-5.2s5.8 1.6 7 5.2"/>',
    home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
    live: '<circle cx="12" cy="12" r="3" fill="currentColor"/><path d="M6.3 6.3a8 8 0 0 0 0 11.4M17.7 6.3a8 8 0 0 1 0 11.4"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
    swap: '<path d="M7 7h11l-3-3M17 17H6l3 3"/>',
    bell: '<path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15z"/><path d="M10 21h4"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    users: '<circle cx="9" cy="9" r="3"/><path d="M3.5 19c.9-3 3-4.4 5.5-4.4s4.6 1.4 5.5 4.4"/><circle cx="17" cy="8" r="2.5"/><path d="M16 13.6c2.3.1 3.9 1.4 4.6 3.9"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7"/>',
  };
  const icon = (name, size = 18) => '<svg class="og-ico" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICON[name] || '') + '</svg>';
  const greet = () => { const h = new Date().getHours(); return h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; };

  // Escudo: banco do jogo neste aparelho, depois a mídia da carreira já guardada, senão as iniciais na cor do clube.
  function crestFor(career, id, name, color, size) {
    const h = C().hub();
    const own = h.clubInfo(career, id);
    const info = { id, name: own?.name || name || id || '?', color: own?.color || color || null, crest: media.get(career.id)?.[id]?.crest || own?.crest || undefined };
    return h.crest(id, info, size);
  }
  function loadMedia(careers) {
    for (const c of careers) {
      if (c.status !== 'running' || media.has(c.id)) continue;
      media.set(c.id, null);
      C().cachedMedia?.(c.id).then(map => { if (map && Object.keys(map).length) { media.set(c.id, map); if (document.querySelector('.og-hub')) O().rerender(); } }).catch(() => {});
    }
  }

  // ---------- dados ----------
  function model() {
    const { lobby } = C().hub();
    const careers = lobby.careers || [];
    // Quem entrou numa liga em andamento e ainda escolhe o clube vê a liga como uma sala (botão "Escolher clube").
    const seat = c => c.status === 'running' && !c.coaches?.find(x => x.me)?.clubId;
    const running = careers.filter(c => c.status === 'running' && !seat(c));
    const rooms = careers.filter(c => c.status === 'lobby' || seat(c));
    const ended = careers.filter(c => c.status !== 'running' && c.status !== 'lobby');
    const now = C().hub().now();
    // Próximo compromisso: rodada ao vivo, depois a rodada marcada mais próxima, depois quem espera o meu "pronto".
    const score = c => c.live?.live ? -2 : c.live?.nextRoundAt ? c.live.nextRoundAt - now : c.live && !c.live.ready && !c.live.complete ? 9e12 : 9.9e12;
    const featured = [...running].sort((a, b) => score(a) - score(b))[0] || null;
    const pending = [];
    for (const c of running) {
      const l = c.live;
      if (!l) continue;
      if (l.live) pending.push({ kind: 'live', career: c, text: 'Rodada ao vivo agora', act: ['Assistir', 'online-oc-play'] });
      else if (l.mode === 'classico' && !l.ready && !l.complete) pending.push({ kind: 'ready', career: c, text: 'Os outros esperam o seu "Estou pronto" (' + l.readyCount + '/' + l.coachCount + ')', act: ['Abrir', 'online-oc-play'] });
      if (l.offers) pending.push({ kind: 'offer', career: c, text: l.offers + (l.offers > 1 ? ' propostas abertas' : ' proposta aberta') + ' entre treinadores', act: ['Ver', 'online-oc-play'] });
      if (l.complete) pending.push({ kind: 'season', career: c, text: 'Temporada encerrada: comece a próxima', act: ['Abrir', 'online-oc-play'] });
    }
    for (const c of running) for (const r of c.live?.joinRequests || []) pending.push({ kind: 'join', career: c, text: r.name + ' pediu para entrar com o ' + (C().hub().clubInfo(c, r.clubId)?.name || 'clube'), act: ['Ver pedido', 'online-oc-panel'] });
    for (const c of rooms) {
      const me = c.coaches.find(x => x.me), missing = c.coaches.filter(x => !x.clubId).length;
      if (me && !me.clubId) pending.push({ kind: 'club', career: c, text: 'Escolha o seu clube', act: ['Escolher', 'online-oc-lobby'] });
      else if (c.owner && !missing && c.coaches.length > 1) pending.push({ kind: 'start', career: c, text: 'Todos escolheram o clube: comece a carreira', act: ['Abrir sala', 'online-oc-lobby'] });
      else if (c.owner && c.coaches.length < 2) pending.push({ kind: 'invite', career: c, text: 'Chame amigos: a sala tem ' + c.coaches.length + '/' + c.maxCoaches, act: ['Convidar', 'online-oc-lobby'] });
    }
    return { careers, running, rooms, ended, featured, pending, now };
  }

  // ---------- peças ----------
  const formDots = form => '<span class="og-form" aria-label="Últimos jogos: ' + esc((form || []).join(' ')) + '">' + (form?.length ? form.map(r => '<i class="r-' + r + '">' + r + '</i>').join('') : '<small>sem jogos</small>') + '</span>';
  function clockLine(c) {
    const l = c.live;
    if (!l) return '<span class="og-clock">' + icon('clock', 14) + esc(C().hub().modeText(c)) + '</span>';
    if (l.live) return '<span class="og-clock on">' + icon('live', 14) + 'AO VIVO</span>';
    if (l.complete) return '<span class="og-clock">' + icon('trophy', 14) + 'Temporada encerrada</span>';
    if (l.nextRoundAt) return '<span class="og-clock">' + icon('clock', 14) + '<b data-og-at="' + l.nextRoundAt + '">' + countdown(l.nextRoundAt, C().hub().now()) + '</b></span>';
    return '<span class="og-clock">' + icon('users', 14) + (l.ready ? 'Você está pronto · ' : '') + l.readyCount + '/' + l.coachCount + ' prontos</span>';
  }
  function rivalCoach(c) {
    const i = c.live?.card?.next?.rivalCoach;
    return i >= 0 ? c.live.rivals?.find(r => r.index === i)?.name : '';
  }
  function feature(c) {
    const l = c.live, card = l?.card, me = c.coaches.find(x => x.me);
    const h = C().hub();
    if (!card) return '<article class="og-feature slim"><div class="og-feature-top"><span class="og-tag">' + esc(c.name) + '</span>' + clockLine(c) + '</div><h2>' + esc(h.clubInfo(c, me?.clubId)?.name || 'Sua carreira') + '</h2><p class="og-dim">Abra a liga para ver o próximo jogo.</p><footer>' + button(icon('play') + 'Jogar', 'online-oc-play', c.id, 'primary og-cta') + delBtn(c) + '</footer></article>';
    const next = card.next, rc = rivalCoach(c);
    const versus = next
      ? '<div class="og-versus"><div class="og-side">' + crestFor(c, card.clubId, card.club, card.color, 'xl') + '<b>' + esc(card.club) + '</b><small>' + esc(me?.name || 'Você') + '</small></div>' +
        '<div class="og-vs"><small>' + esc(next.comp || 'Partida') + (next.stage ? ' · ' + esc(next.stage) : '') + '</small><b>×</b><small>' + (next.home ? 'Em casa' : 'Fora') + '</small></div>' +
        '<div class="og-side">' + crestFor(c, next.rivalId, next.rival, next.rivalColor, 'xl') + '<b>' + esc(next.rival) + '</b><small' + (rc ? ' class="human"' : '') + '>' + esc(rc || 'Computador') + '</small></div></div>'
      : '<div class="og-versus solo"><div class="og-side">' + crestFor(c, card.clubId, card.club, card.color, 'xl') + '<b>' + esc(card.club) + '</b><small>' + esc(me?.name || '') + '</small></div></div>';
    return '<article class="og-feature" style="--club:' + esc(/^#[0-9a-f]{6}$/i.test(card.color || '') ? card.color : '#1c7f6c') + '">' +
      '<div class="og-feature-glow" aria-hidden="true"></div>' +
      '<div class="og-feature-top"><span class="og-tag">' + icon('bell', 14) + 'Próximo compromisso</span><span class="og-tag ghost">' + esc(c.name) + '</span>' + clockLine(c) + '</div>' + versus +
      '<div class="og-stats"><div><small>Posição</small><b>' + (card.rank ? card.rank + 'º' : '–') + '</b><span>' + (card.size ? 'de ' + card.size + ' · ' : '') + esc(card.league) + '</span></div>' +
      '<div><small>Pontos</small><b>' + card.points + '</b><span>' + card.games + (card.games === 1 ? ' jogo' : ' jogos') + '</span></div>' +
      '<div><small>Forma</small>' + formDots(card.form) + '</div>' +
      '<div><small>Caixa</small><b>' + short(card.budget) + '</b><span>Temporada ' + esc(l.year) + '</span></div></div>' +
      '<footer>' + button(icon('play') + (l.live ? 'Assistir ao vivo' : 'Jogar'), 'online-oc-play', c.id, 'primary og-cta') +
      (l.onlineCount > 1 ? '<span class="og-pill on">' + icon('users', 14) + (l.onlineCount - 1) + ' online agora</span>' : '') +
      (l.offers ? '<span class="og-pill warn">' + l.offers + ' proposta' + (l.offers > 1 ? 's' : '') + '</span>' : '') + delBtn(c) + '</footer></article>';
  }
  function careerCard(c, i) {
    const l = c.live, card = l?.card, me = c.coaches.find(x => x.me), h = C().hub();
    const color = /^#[0-9a-f]{6}$/i.test(card?.color || '') ? card.color : (h.clubInfo(c, me?.clubId)?.color || '#1c7f6c');
    const clubName = card?.club || h.clubInfo(c, me?.clubId)?.name || 'Seu clube';
    const next = card?.next;
    const faces = c.coaches.slice(0, 5).map(x => h.face(x.name, x.me ? ' me' : '')).join('') + (c.coaches.length > 5 ? '<span class="ocw-face more">+' + (c.coaches.length - 5) + '</span>' : '');
    return '<article class="og-card" style="--club:' + esc(color) + ';--d:' + Math.min(i, 10) * 40 + 'ms">' +
      '<header>' + crestFor(c, me?.clubId, clubName, color, 'large') + '<div><b>' + esc(clubName) + '</b><small>' + esc(c.name) + '</small></div>' + (l?.live ? '<span class="og-pill on">' + icon('live', 12) + 'Ao vivo</span>' : '') + '</header>' +
      '<div class="og-card-line"><span>' + (card?.rank ? '<b>' + card.rank + 'º</b> ' + esc(card.league) : esc(c.countries.map(h.countryName).join(' · '))) + '</span>' + (card ? formDots(card.form) : '') + '</div>' +
      (next ? '<div class="og-next"><small>Próximo</small>' + crestFor(c, next.rivalId, next.rival, next.rivalColor, 'tiny') + '<span>' + (next.home ? '' : '@ ') + esc(next.rival) + '</span><small>' + esc(next.comp) + '</small></div>' : '') +
      '<div class="og-card-foot"><span class="ocw-faces">' + faces + '</span>' + clockLine(c) + '</div>' +
      '<footer>' + button(l?.live ? 'Assistir' : 'Jogar', 'online-oc-play', c.id, 'primary og-cta') + delBtn(c) + '</footer></article>';
  }
  // Só quem criou a liga vê o botão; a confirmação (digitar o nome) fica na tela de exclusão.
  const delBtn = c => c.owner ? button('Excluir', 'online-oc-delete', c.id, 'small ghost og-del') : '';
  function roomCard(c, i) {
    const h = C().hub(), me = c.coaches.find(x => x.me), chosen = c.coaches.filter(x => x.clubId).length;
    const seats = Array.from({ length: c.maxCoaches }, (_, k) => { const x = c.coaches[k]; return x ? h.face(x.name, (x.me ? ' me' : '') + (x.clubId ? '' : ' wait')) : '<span class="ocw-face ghost">+</span>'; }).join('');
    return '<article class="og-room" style="--d:' + Math.min(i, 10) * 40 + 'ms"><header><span class="og-tag">' + icon('users', 14) + (c.status === 'running' ? 'Liga em andamento' : 'Sala de espera') + '</span>' + (c.owner ? '<span class="og-tag ghost">Você criou</span>' : '') + '</header>' +
      '<h3>' + esc(c.name) + '</h3><p class="og-dim">' + esc(c.countries.map(h.countryName).join(' · ')) + ' · ' + esc(h.modeText(c)) + '</p>' +
      '<div class="og-seats">' + seats + '</div><p class="og-dim">' + c.coaches.length + '/' + c.maxCoaches + ' treinadores · ' + chosen + ' com clube</p>' +
      '<footer>' + (me?.clubId ? '<span class="og-pill ok">' + icon('check', 12) + esc(h.clubInfo(c, me.clubId)?.name || 'Clube escolhido') + '</span>' : '<span class="og-pill warn">Sem clube</span>') + button(c.status === 'running' ? 'Escolher clube' : 'Abrir sala', 'online-oc-lobby', c.id, 'og-cta') + delBtn(c) + '</footer></article>';
  }
  // Painel da liga (só para quem criou): treinadores, quem está online e os pedidos para entrar, com aceitar e recusar.
  function leaguePanel(c) {
    const h = C().hub(), l = c.live || {}, reqs = l.joinRequests || [];
    const coaches = (l.coaches || c.coaches.map((x, i) => ({ index: i, name: x.name, clubId: x.clubId })));
    const when = at => new Date(at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    const room = c.maxCoaches - c.coaches.filter(x => x.clubId).length;
    return '<article class="og-league" id="og-league-' + esc(c.id) + '"><header><div><b>' + esc(c.name) + '</b><small>' + c.coaches.filter(x => x.clubId).length + '/' + c.maxCoaches + ' treinadores · ' + esc(h.modeText(c)) + '</small></div>' + button('Configurar', 'online-oc-lobby', c.id, 'small ghost') + '</header>' +
      (reqs.length ? '<div class="og-league-req"><h3>' + icon('bell', 15) + 'Pedidos para entrar <small>' + reqs.length + '</small></h3><ul>' + reqs.map(r => {
        const info = h.clubInfo(c, r.clubId), full = room <= 0;
        return '<li>' + h.face(r.name, '') + '<div><b>' + esc(r.name) + '</b><small>' + (r.username ? '@' + esc(r.username) + ' · ' : '') + when(r.at) + '</small><span>' + crestFor(c, r.clubId, info?.name, info?.color, 'tiny') + esc(info?.name || r.clubId) + '</span></div>' +
          '<div class="og-league-act">' + button('Recusar', 'online-oc-join-no', c.id + '|' + r.accountId, 'small danger') + button('Aceitar', 'online-oc-join-ok', c.id + '|' + r.accountId, 'small primary', full || l.live) + '</div></li>';
      }).join('') + '</ul>' + (l.live ? '<p class="og-dim">A rodada está sendo jogada: aceite depois do apito final.</p>' : room <= 0 ? '<p class="og-dim">A liga está cheia: em Configurar, aumente o limite de treinadores para aceitar.</p>' : '') + '</div>' : '<p class="og-dim og-league-none">Nenhum pedido para entrar agora.</p>') +
      '<ul class="og-league-coaches">' + coaches.map(x => { const info = x.clubId ? h.clubInfo(c, x.clubId) : null; return '<li>' + h.face(x.name, '') + '<b>' + esc(x.name) + '</b><span>' + (x.clubId ? crestFor(c, x.clubId, x.club || info?.name, info?.color, 'tiny') + esc(x.club || info?.name || '') : 'sem clube') + '</span>' + (x.online ? '<i class="on" title="Online agora"></i>' : '<i></i>') + '</li>'; }).join('') + '</ul></article>';
  }
  function pendingList(items) {
    if (!items.length) return '';
    return '<section class="og-sec og-pending"><header><h2>' + icon('bell') + 'Pendências</h2><small>' + items.length + '</small></header><ul>' +
      items.slice(0, 8).map(p => '<li class="k-' + p.kind + '"><i aria-hidden="true"></i><div><b>' + esc(p.career.name) + '</b><span>' + esc(p.text) + '</span></div>' + button(p.act[0], p.act[1], p.career.id, 'small') + '</li>').join('') + '</ul></section>';
  }
  function quickJoin() {
    return '<form class="og-join" onsubmit="return false"><label>' + icon('key', 16) + '<input data-online="oc-code" maxlength="12" autocapitalize="characters" autocomplete="off" placeholder="Código do convite" value="' + esc(O()._ui.form['oc-code'] || '') + '" aria-label="Código do convite"></label>' + button('Entrar', 'online-oc-join', '', 'small') + '</form>';
  }

  // ---------- tela ----------
  function page() {
    const { lobby } = C().hub();
    const me = O().me()?.profile || {};
    if (!lobby.loaded) return '<section class="og-hub"><div class="og-skeleton"><i></i><i></i><i></i></div></section>';
    const m = model();
    loadMedia(m.running);
    start();
    const facts = [[m.running.length, m.running.length === 1 ? 'carreira em andamento' : 'carreiras em andamento'], [m.rooms.length, m.rooms.length === 1 ? 'sala de espera' : 'salas de espera'], [m.pending.length, m.pending.length === 1 ? 'pendência' : 'pendências']];
    const hello = '<header class="og-hello"><div><small>' + esc(new Date(C().hub().now()).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })) + '</small><h1>' + greet() + ', ' + esc(me.displayName || 'treinador') + '</h1>' +
      '<p class="og-facts">' + facts.map(([n, label]) => '<span><b>' + n + '</b> ' + label + '</span>').join('') + '</p></div>' +
      '<div class="og-hello-act">' + button(icon('plus') + 'Criar liga', 'online-oc-new', '', 'primary') + quickJoin() + '</div></header>';
    const others = m.running.filter(c => c !== m.featured);
    const owned = m.running.filter(c => c.owner || c.live?.owner);
    const empty = !m.careers.length ? '<section class="og-empty"><div class="og-empty-art" aria-hidden="true"><i></i><i></i><i></i></div><h2>Sua primeira liga começa aqui</h2><p>Crie uma liga e chame seus amigos pelo WhatsApp, ou entre com o código que alguém te mandou.</p>' + button(icon('plus') + 'Criar liga', 'online-oc-new', '', 'primary') + '</section>' : '';
    return '<section class="og-hub">' + hello + empty +
      (m.featured ? feature(m.featured) : '') + pendingList(m.pending) +
      (others.length ? '<section class="og-sec"><header><h2>' + icon('swap') + 'Minhas carreiras</h2><small>' + m.running.length + '</small></header><div class="og-grid">' + others.map(careerCard).join('') + '</div></section>' : '') +
      (owned.length ? '<section class="og-sec og-panel-sec"><header><h2>' + icon('users') + 'Painel da liga</h2><small>' + owned.length + '</small></header><div class="og-grid">' + owned.map(leaguePanel).join('') + '</div></section>' : '') +
      (m.rooms.length ? '<section class="og-sec"><header><h2>' + icon('users') + 'Salas de espera</h2><small>' + m.rooms.length + '</small></header><div class="og-grid">' + m.rooms.map(roomCard).join('') + '</div></section>' : '') +
      (m.ended.length ? '<details class="og-sec og-ended"><summary><h2>' + icon('trophy') + 'Encerradas</h2><small>' + m.ended.length + '</small></summary><div class="og-grid">' + m.ended.map((c, i) => roomCard(c, i)).join('') + '</div></details>' : '') +
      '<p class="og-foot">Atualizado ' + (lobby.fetchedAt ? 'às ' + new Date(lobby.fetchedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : 'agora') + ' · ' + button('Atualizar', 'online-refresh', '', 'small ghost') + '</p></section>';
  }

  // Contagem regressiva com a hora do servidor; a lista se atualiza sozinha a cada minuto com a tela aberta.
  function start() {
    if (!ticker) ticker = setInterval(() => {
      const nodes = document.querySelectorAll('[data-og-at]');
      if (!nodes.length) return stop();
      const now = C().hub().now();
      for (const node of nodes) { const text = countdown(Number(node.dataset.ogAt), now); if (node.textContent !== text) node.textContent = text; }
    }, 1000);
    if (!poll) poll = setInterval(() => {
      if (!document.querySelector('.og-hub')) return stop();
      if (document.hidden || O()._ui.busy) return;
      C().refreshQuiet?.().then(() => { if (document.querySelector('.og-hub') && !document.activeElement?.matches?.('input,select,textarea')) O().rerender(); }).catch(() => {});
    }, 60000);
  }
  function stop() { clearInterval(ticker); clearInterval(poll); ticker = poll = null; }

  return { page, countdown, icon };
})();
