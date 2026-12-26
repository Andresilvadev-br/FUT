/* BRASFC V2 · tela inicial exclusiva do celular (em pé e deitado).
 * Só é usada quando o jogo está no layout de celular (html[data-mob]); o menu do computador continua o de sempre.
 * Tudo aqui é isolado: classes com prefixo "mh-", estilos em mobile-home.css, nenhum componente compartilhado mexido.
 * O app (app.js) monta os dados reais (última carreira, novidades, conta online, versão) e chama html(data);
 * depois de desenhar chama mount(raiz, { umx }) e, ao sair da tela, unmount().
 * Os botões usam o mesmo data-action do menu do computador: o app trata o clique como sempre.
 * Cenário: o estádio do menu (MenuStadium, canvas) ao fundo, com paralaxe leve, luz ambiente e partículas em CSS
 * (só transform e opacity). Ao esconder a tela o canvas para (MenuStadium.hide) e as camadas saem do DOM. */
globalThis.BrasfcMobileHome = (() => {
  const HAPTIC = 'brasfc-v2:tatil';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const ICON = {
    online: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.6-3.9-9S9.4 5.6 12 3z"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z"/>',
    ball: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5l4 2.9-1.5 4.7h-5L8 10.4z"/><path d="M12 3v4.5M16 10.4l4.4-1.3M14.5 15.1l2.7 3.8M9.5 15.1l-2.7 3.8M8 10.4L3.6 9.1"/>',
    folder: '<path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h4.2l2 2h8.8A1.5 1.5 0 0 1 21 9.5v8A1.5 1.5 0 0 1 19.5 19h-15A1.5 1.5 0 0 1 3 17.5z"/>',
    db: '<ellipse cx="12" cy="6" rx="7.5" ry="2.8"/><path d="M4.5 6v6c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8V6M4.5 12v6c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8v-6"/>',
    spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    screen: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
    pulse: '<path d="M3 12h4l2-5 4 10 2-5h6"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.6-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5L20 16M20 20v-4h-4"/>',
    history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    chevron: '<path d="M9 6l6 6-6 6"/>',
    hand: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11M11 10.5V4.5a1.5 1.5 0 0 1 3 0V11M14 10.5V6a1.5 1.5 0 0 1 3 0v7.5c0 4-2.5 7-6.5 7-2.3 0-3.7-1-5-2.8L3.2 14a1.5 1.5 0 0 1 2.3-1.9L8 14.5"/>'
  };
  const icon = (name, size = 20) => '<svg class="mh-ico" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICON[name] || '') + '</svg>';
  const reduced = () => document.documentElement.dataset.calm === '1' || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function hapticOn() { try { return localStorage.getItem(HAPTIC) !== '0'; } catch { return true; } }
  function setHaptic(on) { try { localStorage.setItem(HAPTIC, on ? '1' : '0'); } catch { /* sem armazenamento */ } }
  const canVibrate = () => typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  function buzz(ms = 8) { if (hapticOn() && canVibrate()) { try { navigator.vibrate(ms); } catch { /* sem vibração */ } } }

  const act = (action, value = '') => ' data-action="' + esc(action) + '" data-value="' + esc(value) + '"';
  // Data relativa curta para a última carreira ("há 3 h", "ontem").
  function ago(time) {
    if (!time) return '';
    const min = Math.round((Date.now() - time) / 60000);
    if (min < 1) return 'agora há pouco';
    if (min < 60) return 'há ' + min + ' min';
    const h = Math.round(min / 60);
    if (h < 24) return 'há ' + h + ' h';
    const d = Math.round(h / 24);
    return d === 1 ? 'ontem' : 'há ' + d + ' dias';
  }
  const shortDate = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? m[3] + '/' + m[2] : ''; };

  /* ---------- marcação ---------- */
  // data: { version, year, recent, recentColors, signedIn, me, online (navigator.onLine), news[], nextgen, catalog,
  //         stats: { countries, clubs, players }, imported, theme, update: { checking, newer, latest }, screenName }
  function html(d) {
    const accent = d.recentColors?.[0] || '#c5fb79', second = d.recentColors?.[1] || '#1c7f6c';
    const brand = '<div class="mh-brand" data-mh-seq="0"><span class="mh-mark" aria-hidden="true"><b>B</b><i></i></span>' +
      '<span class="mh-word"><span class="mh-name">' + 'BRASFC'.split('').map((ch, i) => '<span style="--l:' + i + '">' + ch + '</span>').join('') + ' <b>V2</b></span>' +
      '<small><span class="mh-tag">Manager de futebol · </span>' + esc(d.year) + '</small></span></div>';
    const who = d.me?.displayName || d.me?.username || '';
    const status = '<button type="button" class="mh-chip mh-status' + (d.online ? '' : ' off') + (d.signedIn ? ' in' : '') + '" data-umx-press' + act('online') +
      ' aria-label="' + esc(d.signedIn ? 'Conta online' + (who ? ' de ' + who : '') : 'Entrar na conta online') + '">' +
      (d.signedIn ? '<span class="mh-avatar" aria-hidden="true">' + esc((who || '?').slice(0, 1).toUpperCase()) + '</span>' : icon('online', 16)) +
      '<span class="mh-chip-text"><b>' + esc(d.signedIn ? (who.split(/\s+/)[0] || 'Conectado') : 'Entrar') + '</b><small data-mh-net>' + (d.online ? (d.signedIn ? 'Online' : 'Conta online') : 'Sem conexão') + '</small></span>' +
      '<i class="mh-dot" aria-hidden="true"></i></button>';
    const settings = '<button type="button" class="mh-round" data-umx-press data-mh="settings" aria-haspopup="dialog" aria-label="Configurações">' + icon('gear', 20) + '</button>';
    const top = '<header class="mh-top">' + brand + '<div class="mh-top-actions" data-mh-seq="1">' + status + settings + '</div></header>';

    const hero = '<button type="button" class="mh-hero" data-umx-press data-mh-portal data-mh-seq="2"' + act('online') + '>' +
      '<span class="mh-hero-glow" aria-hidden="true"></span><span class="mh-hero-pitch" aria-hidden="true"><i></i><i></i><i></i></span>' +
      '<span class="mh-hero-top"><span class="mh-beta">BETA</span>' + liveTag(d.online) + '</span>' +
      '<span class="mh-hero-title">' + icon('online', 26) + '<span>Jogar Online</span></span>' +
      '<span class="mh-hero-text">' + (d.signedIn ? 'Suas ligas com os amigos, rodadas ao vivo e mercado entre treinadores.' : 'Crie sua liga, chame os amigos e dispute rodadas ao vivo.') + '</span>' +
      '<span class="mh-hero-go">' + (d.signedIn ? 'Entrar no World Online' : 'Entrar ou criar conta') + icon('chevron', 18) + '</span></button>';

    const r = d.recent;
    const cont = r ? '<button type="button" class="mh-continue" data-umx-press data-mh-portal data-mh-seq="3"' + act('load', r.id) + ' style="--c1:' + esc(accent) + ';--c2:' + esc(second) + '">' +
      '<span class="mh-kit" aria-hidden="true"><i></i></span><span class="mh-cont-body"><small>Continuar carreira · offline</small><b>' + esc(r.label) + '</b>' +
      '<span>Temporada ' + esc(r.year) + ' · rodada ' + esc(r.week) + (r.updated ? ' · ' + esc(ago(r.updated)) : '') + '</span></span>' +
      '<span class="mh-cont-play" aria-hidden="true">' + icon('play', 18) + '</span></button>' : '';

    const tile = (ic, title, sub, action, value, extra = '') => '<button type="button" class="mh-tile" data-umx-press' + act(action, value) + extra + '>' +
      '<span class="mh-tile-ico">' + icon(ic, 22) + '</span><b>' + esc(title) + '</b><small>' + esc(sub) + '</small></button>';
    const tiles = '<nav class="mh-tiles" data-mh-seq="4" aria-label="Modo offline e opções">' +
      tile('ball', 'Novo jogo', 'Modo offline', 'new', '') +
      tile('folder', 'Carregar', d.saves === 1 ? '1 jogo salvo' : d.saves + ' jogos salvos', 'route', 'saves') +
      tile('db', 'Banco de dados', d.imported ? 'Banco completo ativo' : fmt(d.stats.clubs) + ' clubes', 'route', 'packs') +
      (d.nextgen ? tile('spark', 'Next Generation', d.nextgen.sub, d.nextgen.action, '') : tile('screen', 'Tela de jogo', d.screenName, 'screen-ui', '')) + '</nav>';

    const cards = (d.news || []).slice(0, 5).map((n, i) => '<button type="button" class="mh-news' + (i ? '' : ' fresh') + '" data-umx-press' + act('news') + '>' +
      '<span class="mh-news-top"><span class="mh-ver">v' + esc(n.version) + '</span>' + (i ? '' : '<span class="mh-new">Novo</span>') + '<small>' + esc(shortDate(n.date)) + '</small></span>' +
      '<b>' + esc(n.title) + '</b><span>' + esc(n.summary) + '</span></button>').join('');
    const news = cards ? '<section class="mh-feed" data-mh-seq="5" aria-label="Novidades e atualizações"><header><h2>Novidades</h2><button type="button" class="mh-link" data-umx-press' + act('news') + '>Ver tudo' + icon('chevron', 14) + '</button></header>' +
      '<div class="mh-rail" data-mh-rail tabindex="0">' + cards + '</div><div class="mh-dots" aria-hidden="true">' + (d.news || []).slice(0, 5).map((_, i) => '<i' + (i ? '' : ' class="on"') + '></i>').join('') + '</div></section>' : '';

    const up = d.update || {};
    const foot = '<footer class="mh-foot" data-mh-seq="6"><span class="mh-version">Versão <b>' + esc(d.version) + '</b>' + (up.newer ? ' · <em>' + esc(up.latest) + ' disponível</em>' : '') + '</span>' +
      '<span class="mh-db">' + esc(d.catalog) + '</span></footer>';

    const sheet = '<div class="mh-sheet-back" data-mh="sheet-close" hidden></div><section class="mh-sheet" role="dialog" aria-modal="true" aria-label="Configurações" hidden>' +
      '<span class="mh-grab" aria-hidden="true"></span><header><h2>Configurações</h2><button type="button" class="mh-round small" data-mh="sheet-close" aria-label="Fechar">' + icon('close', 18) + '</button></header>' +
      '<div class="mh-sheet-list">' +
      row('spark', 'Gráficos e animações', 'Do Econômico ao Ultra Cinematic', act('graphics')) +
      row('screen', 'Tela de jogo', d.screenName, act('screen-ui')) +
      row(d.theme === 'dark' ? 'sun' : 'moon', 'Tema ' + (d.theme === 'dark' ? 'claro' : 'escuro'), 'Trocar as cores da interface', act('theme')) +
      '<label class="mh-row mh-switch-row"><span class="mh-row-ico">' + icon('hand', 20) + '</span><span class="mh-row-text"><b>Feedback tátil</b><small>' + (canVibrate() ? 'Vibração curta ao tocar' : 'Este aparelho não vibra pelo navegador') + '</small></span>' +
      '<input type="checkbox" class="mh-switch" data-mh-haptic' + (hapticOn() ? ' checked' : '') + (canVibrate() ? '' : ' disabled') + '></label>' +
      row('db', 'Banco de dados', d.imported ? 'Banco completo ativo' : 'Baixar ou importar patch', act('route', 'packs')) +
      row('history', 'Histórico de atualizações', 'Tudo o que mudou em cada versão', act('news')) +
      row('refresh', up.checking ? 'Verificando…' : 'Verificar atualização', 'Versão ' + d.version + (up.newer ? ' · ' + up.latest + ' disponível' : ''), act('check-update')) +
      '</div></section>';
    function row(ic, title, sub, attrs) {
      return '<button type="button" class="mh-row" data-umx-press' + attrs + '><span class="mh-row-ico">' + icon(ic, 20) + '</span><span class="mh-row-text"><b>' + esc(title) + '</b><small>' + esc(sub) + '</small></span>' + icon('chevron', 16) + '</button>';
    }

    const scene = '<div class="mh-scene" aria-hidden="true"><i class="mh-beam a"></i><i class="mh-beam b"></i><i class="mh-haze"></i>' +
      Array.from({ length: 14 }, (_, i) => '<i class="mh-spark" style="--x:' + ((i * 37 + 11) % 100) + '%;--d:' + (7 + (i * 13) % 9) + 's;--w:' + (i % 5) * -1.7 + 's;--s:' + (.6 + (i % 4) * .25) + '"></i>').join('') + '</div>';
    return '<main class="mh' + (played ? ' mh-settled' : '') + '" style="--mh-club:' + esc(accent) + ';--mh-club2:' + esc(second) + '">' + scene +
      '<div class="mh-frame">' + top + '<div class="mh-main"><div class="mh-col primary">' + hero + cont + '</div><div class="mh-col secondary">' + tiles + news + '</div></div>' + foot + '</div>' + sheet + '</main>';
  }
  const fmt = n => Number(n || 0).toLocaleString('pt-BR');
  // Situação real do servidor online: consulta /v1/health (no máximo uma vez por minuto) em vez de supor.
  let server = '', serverAt = 0, checking = null;
  function liveText(net) { return !net ? 'Sem conexão' : server === 'ok' ? 'Servidor online' : server === 'down' ? 'Servidor indisponível' : 'Verificando servidor…'; }
  function liveTag(net) { return '<span class="mh-live ' + (!net ? 'off' : server || 'wait') + '"><i></i><span>' + liveText(net) + '</span></span>'; }
  function checkServer(force = false) {
    const api = window.BrasfcOnline?.api;
    if (!api || checking || !navigator.onLine || (!force && Date.now() - serverAt < 60000)) return;
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = setTimeout(() => ctrl?.abort(), 6000);
    checking = fetch(api + '/v1/health', { cache: 'no-store', signal: ctrl?.signal }).then(res => res.ok ? res.json() : null).then(data => data?.ok ? 'ok' : 'down', () => 'down')
      .then(state => { server = state; serverAt = Date.now(); paintLive(); }).finally(() => { clearTimeout(timer); checking = null; });
  }
  function paintLive() {
    const tag = root?.querySelector('.mh-live');
    if (tag) tag.outerHTML = liveTag(navigator.onLine !== false);
  }

  /* ---------- comportamento ---------- */
  let root = null, umx = null, played = false, tiltRaf = 0, tilt = { x: 0, y: 0, tx: 0, ty: 0 }, bound = false, portal = null, railRaf = 0;
  function seq() {
    // Entrada em sequência só na primeira vez da sessão; os redesenhos seguintes (verificar atualização, conta) aparecem parados.
    if (played || reduced()) { root.classList.add('mh-settled'); played = true; return; }
    played = true;
    const items = [...root.querySelectorAll('[data-mh-seq]')].sort((a, b) => a.dataset.mhSeq - b.dataset.mhSeq);
    root.classList.add('mh-enter');
    items.forEach((el, i) => {
      const delay = 120 + i * 70;
      setTimeout(() => {
        el.classList.add('mh-in');
        if (umx) { try { umx.animate(el, { y: 0, scale: 1, opacity: 1 }, { spring: i < 2 ? 'gentle' : 'snappy', from: { y: 22, scale: .97, opacity: 0 } }); } catch { /* sem mola */ } }
      }, delay);
    });
    setTimeout(() => { root?.classList.add('mh-settled'); root?.classList.remove('mh-enter'); }, 120 + items.length * 70 + 700);
  }
  // Paralaxe: inclinação do aparelho (quando o navegador entrega o giroscópio sem pedir permissão) ou o dedo arrastando.
  function aim(x, y) {
    tilt.tx = Math.max(-1, Math.min(1, x)); tilt.ty = Math.max(-1, Math.min(1, y));
    if (!tiltRaf) tiltRaf = requestAnimationFrame(stepTilt);
  }
  function stepTilt() {
    tiltRaf = 0;
    if (!root) return;
    tilt.x += (tilt.tx - tilt.x) * .12; tilt.y += (tilt.ty - tilt.y) * .12;
    const s = document.documentElement.style;
    s.setProperty('--mh-px', (tilt.x * 14).toFixed(2) + 'px'); s.setProperty('--mh-py', (tilt.y * 10).toFixed(2) + 'px');
    if (Math.abs(tilt.tx - tilt.x) > .004 || Math.abs(tilt.ty - tilt.y) > .004) tiltRaf = requestAnimationFrame(stepTilt);
  }
  function onOrient(event) {
    if (!root || reduced() || event.gamma == null) return;
    const land = innerWidth > innerHeight;
    const g = (land ? event.beta : event.gamma) / 30, b = ((land ? -event.gamma : event.beta) - 45) / 30;
    aim(g, b);
  }
  function onMove(event) {
    if (!root || reduced() || event.pointerType === 'mouse' && !root.contains(event.target)) return;
    aim((event.clientX / innerWidth - .5) * 2, (event.clientY / innerHeight - .5) * 2);
  }
  function onRail(event) {
    const rail = event.target.closest?.('[data-mh-rail]');
    if (!rail || railRaf) return;
    railRaf = requestAnimationFrame(() => {
      railRaf = 0;
      const cards = [...rail.children], center = rail.scrollLeft + rail.clientWidth / 2;
      let best = 0, dist = Infinity;
      cards.forEach((card, i) => { const d = Math.abs(card.offsetLeft + card.offsetWidth / 2 - center); if (d < dist) { dist = d; best = i; } });
      rail.parentElement.querySelectorAll('.mh-dots i').forEach((dot, i) => dot.classList.toggle('on', i === best));
    });
  }
  function sheet(open) {
    const s = root?.querySelector('.mh-sheet'), back = root?.querySelector('.mh-sheet-back');
    if (!s) return false;
    if (open === undefined) open = s.hidden;
    if (open) {
      s.hidden = false; back.hidden = false;
      requestAnimationFrame(() => { s.classList.add('on'); back.classList.add('on'); });
      if (umx && !reduced()) { try { umx.animate(s, { y: 0 }, { spring: 'snappy', from: { y: s.offsetHeight || 320 } }); } catch { /* sem mola */ } }
      s.querySelector('button, input')?.focus({ preventScroll: true });
    } else if (!s.hidden) {
      s.classList.remove('on'); back.classList.remove('on');
      setTimeout(() => { if (!s.classList.contains('on')) { s.hidden = true; back.hidden = true; } }, reduced() ? 0 : 220);
      root.querySelector('[data-mh="settings"]')?.focus({ preventScroll: true });
    } else return false;
    return true;
  }
  // Transição compartilhada: o card tocado cresce até ocupar a tela e se dissolve quando a tela seguinte aparece.
  function grow(card) {
    if (reduced() || portal) return;
    const r = card.getBoundingClientRect();
    portal = document.createElement('div');
    portal.className = 'mh-portal' + (card.classList.contains('mh-continue') ? ' cont' : '');
    portal.style.cssText = 'left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;--c1:' + (getComputedStyle(card).getPropertyValue('--c1') || '') + ';--c2:' + (getComputedStyle(card).getPropertyValue('--c2') || '');
    document.body.append(portal);
    const sx = innerWidth / r.width, sy = innerHeight / r.height;
    const dx = innerWidth / 2 - (r.left + r.width / 2), dy = innerHeight / 2 - (r.top + r.height / 2);
    requestAnimationFrame(() => { if (portal) portal.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(' + sx + ',' + sy + ')'; });
    const node = portal;
    const end = () => { node.classList.add('out'); setTimeout(() => node.remove(), 320); if (portal === node) portal = null; };
    // Some quando a tela inicial sai (a próxima tela já está desenhada) ou, no máximo, em 1,8 s.
    const watch = setInterval(() => { if (!root || !document.body.contains(root)) { clearInterval(watch); setTimeout(end, 60); } }, 60);
    setTimeout(() => { clearInterval(watch); if (node.isConnected && !node.classList.contains('out')) end(); }, 1800);
  }
  function onClick(event) {
    if (!root || !root.contains(event.target)) return;
    const mh = event.target.closest('[data-mh]');
    if (mh) { event.preventDefault(); buzz(6); if (mh.dataset.mh === 'settings') sheet(true); else sheet(false); return; }
    const button = event.target.closest('[data-action]');
    if (!button) return;
    buzz(button.classList.contains('mh-hero') ? 14 : 8);
    if (button.closest('.mh-sheet')) sheet(false);
    if (button.hasAttribute('data-mh-portal')) grow(button);
  }
  function onChange(event) {
    if (event.target.matches?.('[data-mh-haptic]')) { setHaptic(event.target.checked); if (event.target.checked) buzz(12); }
  }
  function onKey(event) { if (event.key === 'Escape' && root && sheet(false)) event.stopPropagation(); }
  function onNet() {
    const net = root?.querySelector('[data-mh-net]'), chip = root?.querySelector('.mh-status');
    if (!net || !chip) return;
    chip.classList.toggle('off', !navigator.onLine);
    net.textContent = navigator.onLine ? (chip.classList.contains('in') ? 'Online' : 'Conta online') : 'Sem conexão';
    if (navigator.onLine) checkServer(true); else paintLive();
  }
  function bind() {
    if (bound) return;
    bound = true;
    document.addEventListener('click', onClick, true);
    document.addEventListener('change', onChange);
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('scroll', onRail, { capture: true, passive: true });
    addEventListener('pointermove', onMove, { passive: true });
    addEventListener('deviceorientation', onOrient, { passive: true });
    addEventListener('online', onNet); addEventListener('offline', onNet);
  }
  function unbind() {
    if (!bound) return;
    bound = false;
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('change', onChange);
    document.removeEventListener('keydown', onKey, true);
    document.removeEventListener('scroll', onRail, { capture: true });
    removeEventListener('pointermove', onMove);
    removeEventListener('deviceorientation', onOrient);
    removeEventListener('online', onNet); removeEventListener('offline', onNet);
  }
  function mount(node, options = {}) {
    if (!node) return unmount();
    const fresh = node !== root;
    root = node; umx = options.umx || null;
    document.documentElement.classList.add('mh-on');
    bind();
    // No celular a entrada é a da própria tela (logo, cards em sequência): o estádio já aparece aceso, sem o túnel.
    if (window.MenuStadium?.intro) MenuStadium.skip();
    if (fresh) seq();
    checkServer();
    askOrientation();
  }
  function unmount() {
    if (!root && !bound) return;
    root = null;
    unbind();
    cancelAnimationFrame(tiltRaf); tiltRaf = 0; cancelAnimationFrame(railRaf); railRaf = 0;
    document.documentElement.classList.remove('mh-on');
    document.documentElement.style.removeProperty('--mh-px'); document.documentElement.style.removeProperty('--mh-py');
  }
  // Primeira abertura depois desta atualização: pergunta se o jogador quer jogar em pé ou deitado (uma vez só).
  // A escolha vira a preferência "Tela do celular" (a mesma das Opções), que trava a rotação no app Android e,
  // no navegador, vale em tela cheia: por isso o navegador entra em tela cheia ao escolher, quando pode.
  const ASKED = 'brasfc-v2:tela-escolhida';
  function askOrientation() {
    const mobile = window.BRASFCMobile;
    // Celular joga sempre em pé: não há o que perguntar (a pergunta fica só para o tablet).
    if (!mobile?.setPref || mobile.phone || document.querySelector('.mh-ask')) return;
    try { if (localStorage.getItem(ASKED)) return; } catch { return; }
    const phone = (w, h) => '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true"><rect x="2" y="2" width="' + (w - 4) + '" height="' + (h - 4) + '" rx="7" fill="none" stroke="currentColor" stroke-width="2.4"/>' +
      '<rect x="7" y="7" width="' + (w - 14) + '" height="' + (h - 14) + '" rx="3" fill="currentColor" opacity=".22"/></svg>';
    const web = !mobile.android && mobile.canFullscreen?.();
    const box = document.createElement('div');
    box.className = 'mh-ask';
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'mh-ask-title');
    box.innerHTML = '<section class="mh-ask-card"><span class="mh-beta">NOVO</span><h2 id="mh-ask-title">Como você quer jogar?</h2>' +
      '<p>Escolha a posição da tela. Dá para trocar depois em Opções › Tela do tablet.' + (web ? ' No navegador o jogo entra em tela cheia para manter a posição.' : '') + '</p>' +
      '<div class="mh-ask-opts"><button type="button" data-umx-press data-mh-ask="em-pe">' + phone(34, 56) + '<b>Em pé</b><small>Uma coluna, barra embaixo</small></button>' +
      '<button type="button" data-umx-press data-mh-ask="deitada">' + phone(56, 34) + '<b>Deitado</b><small>Mais completo, tela larga</small></button></div></section>';
    box.addEventListener('click', event => {
      const pick = event.target.closest('[data-mh-ask]')?.dataset.mhAsk;
      if (!pick) return;
      buzz(12);
      try { localStorage.setItem(ASKED, pick); } catch { /* sem armazenamento */ }
      mobile.setPref(pick);
      if (web && !document.fullscreenElement) mobile.fullscreen?.();
      box.classList.add('out');
      setTimeout(() => box.remove(), reduced() ? 0 : 220);
    });
    document.body.append(box);
    if (umx && !reduced()) { try { umx.animate(box.firstChild, { y: 0, scale: 1, opacity: 1 }, { spring: 'gentle', from: { y: 30, scale: .96, opacity: 0 } }); } catch { /* sem mola */ } }
    box.querySelector('button')?.focus({ preventScroll: true });
  }
  // Botão Voltar do Android com as configurações abertas: fecha a folha.
  function back() { return sheet(false); }
  return { html, mount, unmount, back, buzz, icon, get mounted() { return !!root; } };
})();
