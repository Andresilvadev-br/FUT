// BRASFC World · carreiras online (Fases 03–05). Lobby (criar, convidar, entrar, escolher clube, começar) e a ligação
// da carreira com o servidor: estado oficial, comandos, "pronto", aviso de rodada por WebSocket. O servidor é quem
// simula e guarda; aqui o jogo só mostra e manda as decisões do treinador.
globalThis.BrasfcOnlineCareer = (() => {
  const O = () => globalThis.BrasfcOnline;
  const esc = text => O().esc(text);
  const button = (...args) => O().button(...args);
  const MODES = { classico: 'Clássico', agendado: 'Agendado' };
  const PER_DAY = [1, 3, 5, 10];
  const lobby = { careers: [], catalog: null, open: null, clubs: {}, country: '', picks: new Set(['BRA']), mode: 'classico', perDay: 3, max: 4, view: 'list', poll: null, loaded: false };
  let app = null; // ganchos do jogo (app.js): play(id), crest(clubId), announce
  const call = (...args) => O().call(...args);
  // O que foi digitado sobrevive ao redesenho (os botões de modo, país e treinadores redesenham a tela).
  const keep = () => { for (const el of document.querySelectorAll('[data-online]')) if ('value' in el) O()._ui.form[el.dataset.online] = el.value; };
  const rerender = () => { if (typeof document !== 'undefined') keep(); O().rerender(); };
  const busy = (label, task) => O().busy(label, task);
  const field = name => document.querySelector('[data-online="' + name + '"]');

  // Convite por link: https://brasfc.pages.dev/jogar/?convite=CÓDIGO. O código fica guardado até a pessoa entrar na
  // conta (criar conta conta também) e então ela cai direto na sala.
  const INVITE_KEY = 'brasfc-online:convite';
  const PLAY_URL = 'https://brasfc.pages.dev/jogar/';
  const inviteLink = code => PLAY_URL + '?convite=' + encodeURIComponent(code);
  const pendingInvite = () => { try { return localStorage.getItem(INVITE_KEY) || ''; } catch { return ''; } };
  try {
    const url = new URL(location.href);
    const code = (url.searchParams.get('convite') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
    if (code) {
      localStorage.setItem(INVITE_KEY, code);
      url.searchParams.delete('convite');
      history.replaceState(null, '', url.pathname + url.search + url.hash);
    }
  } catch { /* sem localStorage: o código ainda pode ser digitado */ }
  async function acceptInvite() {
    const code = pendingInvite();
    if (!code || !O().signedIn()) return;
    try { localStorage.removeItem(INVITE_KEY); } catch { /* segue */ }
    try {
      const made = (await call('POST', '/v1/careers/join', { body: { code } })).data;
      const list = await call('GET', '/v1/careers');
      lobby.careers = list.data.careers;
      if (made.status === 'running') app?.announce?.('Você já faz parte de "' + made.name + '". Toque em Jogar.');
      else { await openLobby(made.id); app?.announce?.('Você entrou em "' + made.name + '". Escolha o seu clube.'); }
    } catch (error) { app?.announce?.('Convite ' + code + ': ' + error.message, true); }
  }
  async function refresh() {
    const [list, catalog] = await Promise.all([call('GET', '/v1/careers'), lobby.catalog ? null : call('GET', '/v1/careers/catalog').catch(() => null)]);
    lobby.careers = list.data.careers;
    if (catalog) lobby.catalog = catalog.data;
    lobby.loaded = true;
    if (pendingInvite()) await acceptInvite();
    // Nome e escudo do meu clube nos cartões (listas de clubes ficam em cache; no máximo 10 pedidos).
    const wanted = lobby.careers.filter(c => c.coaches.some(x => x.me && x.clubId)).flatMap(c => c.countries.map(code => [c, code])).filter(([c, code]) => !lobby.clubs[c.id + ':' + code]).slice(0, 10);
    if (wanted.length) Promise.all(wanted.map(([c, code]) => clubsOf(c, code).catch(() => null))).then(() => { if (!lobby.open && lobby.view === 'list') rerender(); });
    if (lobby.open) {
      const fresh = lobby.careers.find(c => c.id === lobby.open.id);
      if (fresh) lobby.open = fresh; else closeLobby();
    }
  }
  const countryName = code => lobby.catalog?.countries.find(c => c.code === code)?.name || code;
  async function clubsOf(career, code) {
    const key = career.id + ':' + code;
    if (!lobby.clubs[key]) lobby.clubs[key] = (await call('GET', `/v1/careers/${career.id}/clubs?country=${encodeURIComponent(code)}`)).data.clubs;
    return lobby.clubs[key];
  }
  const clubName = (career, id) => {
    for (const code of career.countries) { const club = lobby.clubs[career.id + ':' + code]?.find(c => c.id === id); if (club) return club.name; }
    return id || '';
  };
  function closeLobby() { lobby.open = null; lobby.view = 'list'; clearInterval(lobby.poll); lobby.poll = null; }
  async function openLobby(id) {
    lobby.open = lobby.careers.find(c => c.id === id) || (await call('GET', '/v1/careers/' + id)).data;
    lobby.view = 'lobby';
    lobby.country = lobby.open.countries[0];
    await Promise.all(lobby.open.countries.map(code => clubsOf(lobby.open, code)));
    clearInterval(lobby.poll);
    // Enquanto o lobby está aberto, acompanha quem entrou e quem escolheu clube.
    lobby.poll = setInterval(async () => {
      if (!lobby.open || !document.querySelector('.oc-lobby')) return closeLobby();
      try {
        const fresh = (await call('GET', '/v1/careers/' + lobby.open.id)).data;
        if (JSON.stringify(fresh) !== JSON.stringify(lobby.open)) { lobby.open = fresh; rerender(); }
      } catch { /* sem conexão: tenta de novo */ }
    }, 5000);
  }

  // ---------- telas (Fase 09: Ultra Motion X) ----------
  const modeText = c => MODES[c.mode] + (c.schedule ? ' · ' + c.schedule.roundsPerDay + (c.schedule.roundsPerDay > 1 ? ' rodadas' : ' rodada') + ' por dia (' + c.schedule.times.join(', ') + ')' : ' · a rodada roda quando todos confirmam');
  const hue = name => [...String(name || '?')].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 360, 7);
  const face = (name, extra = '') => '<span class="ocw-face' + extra + '" style="--h:' + hue(name) + '" aria-hidden="true">' + esc(String(name || '?').trim().slice(0, 1).toUpperCase()) + '</span>';
  const clubInfo = (career, id) => { for (const code of career.countries) { const club = lobby.clubs[career.id + ':' + code]?.find(c => c.id === id); if (club) return club; } return null; };
  const crestOf = (career, id) => app?.crest ? app.crest(id, clubInfo(career, id)) : '';
  const stagger = i => ' style="--d:' + Math.min(i, 12) * 45 + 'ms"';
  function listView() {
    const cards = lobby.careers.map((c, i) => {
      const me = c.coaches.find(x => x.me);
      const status = c.status === 'lobby' ? ['lobby', 'No lobby'] : c.status === 'running' ? ['run', 'Em andamento'] : ['end', 'Encerrada'];
      const faces = c.coaches.slice(0, 6).map(x => face(x.name, x.me ? ' me' : '')).join('') + (c.coaches.length > 6 ? '<span class="ocw-face more">+' + (c.coaches.length - 6) + '</span>' : '');
      const cta = c.status === 'running' ? button('Jogar', 'online-oc-play', c.id, 'primary') : button(c.status === 'lobby' ? 'Abrir sala' : 'Ver', 'online-oc-lobby', c.id, 'primary');
      return '<article class="ocw-card st-' + status[0] + '"' + stagger(i) + '><header><span class="ocw-badge">' + MODES[c.mode] + '</span><span class="ocw-status"><i></i>' + status[1] + '</span></header>' +
        '<h3>' + esc(c.name) + '</h3><p class="ocw-meta">' + esc(c.countries.map(countryName).join(' · ')) + (c.schedule ? ' · ' + c.schedule.roundsPerDay + '/dia' : '') + '</p>' +
        '<div class="ocw-people"><span class="ocw-faces">' + faces + '</span><small>' + c.coaches.length + '/' + c.maxCoaches + ' treinadores</small></div>' +
        '<footer><span class="ocw-you">' + (me?.clubId ? crestOf(c, me.clubId) + '<span>' + esc(clubInfo(c, me.clubId)?.name || 'Seu clube') + '</span>' : '<span class="ol-pendente">sem clube ainda</span>') + '</span>' + cta + '</footer></article>';
    }).join('');
    return '<section class="ocw"><div class="ocw-hero"><div><small class="ocw-kicker">BRASFC World</small><h2>Carreiras online</h2><p>Monte uma liga com os amigos: o servidor joga as rodadas, guarda tudo e ninguém mexe no resultado.</p></div>' +
      '<div class="ocw-hero-actions">' + button('Criar carreira', 'online-oc-new', '', 'primary') + '</div></div>' +
      (cards ? '<div class="ocw-grid">' + cards + '</div>' : '<div class="ocw-empty"><b>Nenhuma carreira ainda</b><p>Crie uma e mande o link no WhatsApp, ou entre com o código que um amigo mandou.</p></div>') +
      '<form class="ocw-join" onsubmit="return false"><div class="ocw-join-head"><b>Recebeu um convite?</b><small>Quem abre o link entra direto. Se tiver só o código, digite aqui.</small></div>' +
      '<label class="field">Código<input data-online="oc-code" maxlength="12" autocapitalize="characters" autocomplete="off" placeholder="EX: K7PM2QXA"></label>' +
      '<label class="field">Seu nome de treinador<input data-online="oc-coach" maxlength="32" placeholder="' + esc(O().me()?.profile?.displayName || '') + '" value="' + esc(O()._ui.form['oc-coach'] || '') + '"></label>' +
      button('Entrar na carreira', 'online-oc-join', '', '') + '</form></section>';
  }
  function createView() {
    const countries = (lobby.catalog?.countries || []).map(c => '<button type="button" class="oc-chip' + (lobby.picks.has(c.code) ? ' on' : '') + '" data-action="online-oc-country" data-value="' + c.code + '" aria-pressed="' + lobby.picks.has(c.code) + '">' +
      esc(c.name) + ' <small>' + c.clubs + '</small></button>').join('');
    const modes = { classico: 'A rodada é jogada quando todos confirmam o time. Ideal para jogar junto, ao vivo.', agendado: 'A rodada é jogada no horário marcado (Brasília), com ou sem todo mundo online. O auxiliar comanda quem faltar.' };
    const mode = Object.entries(MODES).map(([k, v]) => '<button type="button" class="ocw-mode' + (lobby.mode === k ? ' on' : '') + '" data-action="online-oc-mode" data-value="' + k + '" aria-pressed="' + (lobby.mode === k) + '"><b>' + v + '</b><small>' + modes[k] + '</small></button>').join('');
    const per = PER_DAY.map(n => '<button type="button" class="oc-chip' + (lobby.perDay === n ? ' on' : '') + '" data-action="online-oc-perday" data-value="' + n + '">' + n + '/dia</button>').join('');
    const max = [2, 3, 4, 5, 6, 8, 10].map(n => '<button type="button" class="oc-chip' + (lobby.max === n ? ' on' : '') + '" data-action="online-oc-max" data-value="' + n + '">' + n + '</button>').join('');
    return '<section class="ocw oc-create"><div class="ocw-hero slim"><div><small class="ocw-kicker">Nova carreira</small><h2>Monte a sua liga</h2></div><div class="ocw-hero-actions">' + button('Voltar', 'online-oc-back', '', 'small') + '</div></div><form class="ol-form ocw-form" onsubmit="return false">' +
      '<div class="ocw-two"><label class="field">Nome da carreira<input data-online="oc-name" maxlength="32" placeholder="Liga dos amigos" value="' + esc(O()._ui.form['oc-name'] || '') + '"></label>' +
      '<label class="field">Seu nome de treinador<input data-online="oc-coach" maxlength="32" placeholder="' + esc(O().me()?.profile?.displayName || '') + '" value="' + esc(O()._ui.form['oc-coach'] || '') + '"></label></div>' +
      '<div class="field">Modo<div class="ocw-modes">' + mode + '</div></div>' +
      (lobby.mode === 'agendado' ? '<div class="field">Rodadas por dia<div class="oc-chips">' + per + '</div></div>' : '') +
      '<div class="field">Treinadores (máximo)<div class="oc-chips">' + max + '</div></div>' +
      '<div class="field">Países jogáveis <small class="ol-hint">' + lobby.picks.size + ' de 8</small><div class="oc-chips oc-countries">' + countries + '</div></div>' +
      button('Criar e abrir a sala', 'online-oc-create', '', 'primary', !lobby.picks.size) + '</form></section>';
  }
  function lobbyView() {
    const c = lobby.open, me = c.coaches.find(x => x.me);
    const taken = new Map(c.coaches.filter(x => x.clubId).map(x => [x.clubId, x]));
    const seats = c.coaches.map((x, i) => '<li class="ocw-seat' + (x.clubId ? ' set' : '') + (x.me ? ' me' : '') + '"' + stagger(i) + '>' + face(x.name) + '<span><b>' + esc(x.name) + '</b><small>' + (x.owner ? 'dono · ' : '') + '@' + esc(x.username) + '</small></span>' +
      '<span class="ocw-seat-club">' + (x.clubId ? crestOf(c, x.clubId) + '<em>' + esc(clubName(c, x.clubId)) + '</em>' : '<em class="ol-pendente">escolhendo…</em>') + '</span></li>').join('') +
      Array.from({ length: Math.max(0, c.maxCoaches - c.coaches.length) }, (_, i) => '<li class="ocw-seat vacant"' + stagger(c.coaches.length + i) + '><span class="ocw-face ghost">+</span><span><b>Vaga livre</b><small>mande o convite</small></span></li>').join('');
    const tabs = c.countries.length > 1 ? '<div class="ocw-tabs">' + c.countries.map(code => '<button type="button" class="ocw-tab' + (code === lobby.country ? ' on' : '') + '" data-action="online-oc-tab" data-value="' + code + '">' + esc(countryName(code)) + '</button>').join('') + '</div>' : '';
    const list = (lobby.clubs[c.id + ':' + lobby.country] || []).slice().sort((a, b) => a.division - b.division || b.strength - a.strength);
    const top = Math.max(1, ...list.map(x => x.strength));
    let division = 0;
    const clubs = list.map(club => {
      const owner = taken.get(club.id), mine = owner?.me;
      const head = club.division !== division ? '<li class="oc-div">' + (division = club.division) + 'ª divisão</li>' : '';
      return head + '<li class="oc-club' + (mine ? ' mine' : owner ? ' taken' : '') + '">' + (app?.crest ? app.crest(club.id, club) : '') + '<span class="oc-name"><b>' + esc(club.name) + '</b><small><i class="ocw-bar"><i style="width:' + Math.round(club.strength / top * 100) + '%"></i></i>Força ' + club.strength + '</small></span>' +
        (mine ? '<span class="ol-ok">Seu clube</span>' : owner ? '<span class="ol-hint">' + esc(owner.name) + '</span>' : c.status === 'lobby' ? button('Escolher', 'online-oc-club', club.id, 'small') : '') + '</li>';
    }).join('');
    const missing = c.coaches.filter(x => !x.clubId).length;
    const actions = c.status === 'running' ? button('Jogar', 'online-oc-play', c.id, 'primary') :
      (c.owner ? button('Começar carreira', 'online-oc-start', c.id, 'primary', missing > 0) + (missing ? '<span class="ol-hint">Falta' + (missing > 1 ? 'm ' + missing + ' treinadores escolherem' : ' 1 treinador escolher') + ' o clube.</span>' : '') +
        button('Apagar sala', 'online-oc-leave', 'me', 'small danger') : '<span class="ol-hint">Quem criou a sala começa a carreira.</span>' + button('Sair da sala', 'online-oc-leave', 'me', 'small danger'));
    const ticket = c.status === 'lobby' && c.inviteCode ? '<div class="ocw-ticket"><div class="ocw-ticket-code"><small>Convite</small><b class="ol-code">' + esc(c.inviteCode) + '</b></div><div class="ocw-ticket-share">' +
      '<a class="button primary oc-wa" href="https://wa.me/?text=' + encodeURIComponent('Bora jogar BRASFC online comigo? Entra na minha carreira "' + c.name + '": ' + inviteLink(c.inviteCode)) + '" target="_blank" rel="noopener">Enviar no WhatsApp</a>' +
      button('Copiar link', 'online-oc-copy', inviteLink(c.inviteCode), 'small') + button('Copiar código', 'online-oc-copy', c.inviteCode, 'small') +
      '<small class="ol-hint">Quem abrir o link cai direto nesta sala (se não tiver conta, cria na hora e entra).</small></div></div>' : '';
    return '<section class="ocw oc-lobby"><div class="ocw-hero slim"><div><small class="ocw-kicker">' + (c.status === 'lobby' ? 'Sala de espera' : 'Carreira') + '</small><h2>' + esc(c.name) + '</h2><p>' + esc(modeText(c)) + ' · ' + esc(c.countries.map(countryName).join(', ')) + '</p></div>' +
      '<div class="ocw-hero-actions">' + button('Voltar', 'online-oc-back', '', 'small') + '</div></div>' + ticket +
      '<h3>Treinadores <small>' + c.coaches.length + '/' + c.maxCoaches + '</small></h3><ul class="ocw-seats">' + seats + '</ul>' +
      (c.status === 'lobby' ? '<h3>' + (me?.clubId ? 'Trocar de clube' : 'Escolha seu clube') + '</h3>' + tabs + '<ul class="oc-clubs">' + clubs + '</ul>' : '') +
      '<div class="actions oc-actions">' + actions + '</div></section>';
  }
  function section() {
    style();
    if (!lobby.loaded) return '<div class="group"><div class="group-head"><h2>Carreiras online</h2></div><p class="empty">Carregando…</p></div>';
    return lobby.view === 'new' ? createView() : lobby.view === 'lobby' && lobby.open ? lobbyView() : listView();
  }

  // ---------- ações ----------
  async function act(action, data) {
    switch (action) {
      case 'online-oc-new': lobby.view = 'new'; rerender(); return true;
      case 'online-oc-back': closeLobby(); await busy('Atualizando…', refresh); return true;
      case 'online-oc-country': if (lobby.picks.has(data)) lobby.picks.delete(data); else if (lobby.picks.size < 8) lobby.picks.add(data); else app?.announce?.('No máximo 8 países por carreira.'); rerender(); return true;
      case 'online-oc-mode': lobby.mode = data; rerender(); return true;
      case 'online-oc-perday': lobby.perDay = Number(data); rerender(); return true;
      case 'online-oc-max': lobby.max = Number(data); rerender(); return true;
      case 'online-oc-tab': lobby.country = data; await busy('Carregando clubes…', () => clubsOf(lobby.open, data)); return true;
      case 'online-oc-create': { const body = { name: field('oc-name')?.value, coachName: field('oc-coach')?.value, countries: [...lobby.picks], mode: lobby.mode, roundsPerDay: lobby.perDay, maxCoaches: lobby.max };
        await busy('Criando carreira…', async () => {
        const made = (await call('POST', '/v1/careers', { body })).data;
        await refresh(); await openLobby(made.id);
        app?.announce?.('Carreira criada. Mande o link do convite (WhatsApp) para os seus amigos.');
      }); return true; }
      case 'online-oc-join': { const body = { code: field('oc-code')?.value, coachName: field('oc-coach')?.value };
        await busy('Entrando…', async () => {
        const made = (await call('POST', '/v1/careers/join', { body })).data;
        await refresh();
        if (made.status === 'running') app?.announce?.('Você já faz parte desta carreira.'); else await openLobby(made.id);
      }); return true; }
      case 'online-oc-lobby': await busy('Abrindo lobby…', () => openLobby(data)); return true;
      case 'online-oc-club': await busy('Escolhendo clube…', async () => { lobby.open = (await call('PUT', `/v1/careers/${lobby.open.id}/club`, { body: { clubId: data } })).data; }); return true;
      case 'online-oc-copy': { const what = data.startsWith('http') ? 'Link' : 'Código'; try { await navigator.clipboard.writeText(data); app?.announce?.(what + ' copiado.'); } catch { app?.announce?.('Copie: ' + data); } return true; }
      case 'online-oc-leave': await busy('Saindo…', async () => { await call('DELETE', `/v1/careers/${lobby.open.id}/members/${data}`); closeLobby(); await refresh(); }); return true;
      case 'online-oc-start': await busy('Montando a carreira no servidor…', async () => { await call('POST', `/v1/careers/${data}/start`); await refresh(); }); await app?.play?.(data); return true;
      case 'online-oc-play': closeLobby(); await app?.play?.(data); return true;
      default: return false;
    }
  }

  // ---------- carreira em jogo ----------
  // Estado oficial (gzip). which: 'estado' (atual) ou 'anterior' (antes da última rodada, para o replay).
  async function download(id, which = 'estado') {
    const res = await call('GET', `/v1/careers/${id}/state${which === 'anterior' ? '?which=anterior' : ''}`, { response: true });
    if (!res.ok) throw Error((await res.json().catch(() => ({}))).message || 'Não foi possível baixar a carreira.');
    const text = await O().gunzip(res.body);
    return { state: JSON.parse(text), version: Number(res.headers.get('X-Career-Version')), index: Number(res.headers.get('X-Coach-Index')), engine: res.headers.get('X-Engine') || '' };
  }
  const summary = id => call('GET', `/v1/careers/${id}/summary`).then(r => r.data);
  const commands = (id, list, baseVersion) => call('POST', `/v1/careers/${id}/commands`, { body: { commands: list, baseVersion } }).then(r => r.data);
  const ready = (id, on) => call('POST', `/v1/careers/${id}/ready`, { body: { ready: on } }).then(r => r.data);
  const playNow = id => call('POST', `/v1/careers/${id}/play-now`).then(r => r.data);
  const offers = (id, body) => call('POST', `/v1/careers/${id}/offers`, { body }).then(r => r.data);
  async function sha256(text) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  // WebSocket com bilhete de uso único; reconecta sozinho (com espera crescente) enquanto a carreira estiver aberta.
  function connect(id, onEvent) {
    let socket = null, closed = false, wait = 1000, ping = null, seq = 0;
    const waiting = new Map(); // ações da rodada ao vivo esperando a confirmação do servidor
    const open = async () => {
      if (closed) return;
      try {
        const { data } = await call('POST', `/v1/careers/${id}/ws-ticket`);
        socket = new WebSocket(O().api.replace(/^http/, 'ws') + `/v1/careers/${id}/ws?ticket=${encodeURIComponent(data.ticket)}`);
        socket.onopen = () => { wait = 1000; onEvent({ type: 'socket', online: true }); };
        socket.onmessage = event => {
          if (event.data === 'pong') return;
          let data; try { data = JSON.parse(event.data); } catch { return; }
          if (data.type === 'ack') { const done = waiting.get(data.id); if (done) { waiting.delete(data.id); done(data); } return; }
          onEvent(data);
        };
        socket.onclose = () => {
          for (const done of waiting.values()) done({ ok: false, error: 'Conexão caiu. Tente de novo.' });
          waiting.clear();
          onEvent({ type: 'socket', online: false }); if (!closed) setTimeout(open, wait = Math.min(30000, wait * 2));
        };
      } catch { if (!closed) setTimeout(open, wait = Math.min(30000, wait * 2)); }
    };
    open();
    ping = setInterval(() => { if (socket?.readyState === 1) socket.send('ping'); }, 25000);
    return {
      close() { closed = true; clearInterval(ping); try { socket?.close(); } catch { /* já fechado */ } },
      // Ação da rodada ao vivo (decisão, voto, pausa): resolve com a resposta do servidor ({ ok, error, d }).
      ask(message) {
        if (socket?.readyState !== 1) return Promise.resolve({ ok: false, error: 'Sem conexão com o servidor agora.' });
        const id = ++seq;
        return new Promise(resolve => {
          const timer = setTimeout(() => { waiting.delete(id); resolve({ ok: false, error: 'O servidor não respondeu a tempo.' }); }, 8000);
          waiting.set(id, data => { clearTimeout(timer); resolve(data); });
          socket.send(JSON.stringify({ ...message, id }));
        });
      },
    };
  }

  let styled = false;
  function style() {
    if (styled || typeof document === 'undefined') return;
    styled = true;
    const css = document.createElement('style');
    css.textContent = `
.ocw{display:grid;gap:14px;--ocw-r:16px}
.ocw-hero{position:relative;display:flex;align-items:flex-end;justify-content:space-between;gap:16px;padding:20px 22px;border-radius:var(--ocw-r);overflow:hidden;border:1px solid var(--line,#2a3846);
  background:radial-gradient(120% 160% at 0% 0%,color-mix(in srgb,var(--accent,#c5fb79) 22%,transparent) 0,transparent 55%),radial-gradient(90% 120% at 100% 100%,#5ee7ff1f 0,transparent 60%),linear-gradient(135deg,var(--panel-2,#1b2631),var(--panel,#151e27));animation:ocwIn .5s var(--ease-out,ease) both}
.ocw-hero::after{content:'';position:absolute;inset:0;pointer-events:none;background:linear-gradient(110deg,transparent 40%,#ffffff12 50%,transparent 60%);transform:translateX(-100%);animation:ocwSheen 6s 1s ease-in-out infinite}
.ocw-hero h2{margin:2px 0 4px;font-size:clamp(1.3rem,2.4vw,1.9rem);letter-spacing:-.02em}.ocw-hero p{margin:0;color:var(--dim,#93a3b3);max-width:60ch}.ocw-hero.slim{padding:16px 18px}
.ocw-kicker{font-size:.7rem;text-transform:uppercase;letter-spacing:.14em;font-weight:800;color:var(--accent,#c5fb79)}
.ocw-hero-actions{display:flex;gap:8px;flex:none;position:relative;z-index:1}
.ocw-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:12px}
.ocw-card{display:grid;gap:8px;padding:14px 16px;border-radius:var(--ocw-r);border:1px solid var(--line,#2a3846);background:linear-gradient(160deg,var(--panel-2,#1b2631),var(--panel,#151e27));
  transition:transform var(--t-mid,.18s) var(--ease-out,ease),border-color var(--t-mid,.18s),box-shadow var(--t-mid,.18s);animation:ocwUp .45s var(--ease-out,ease) both;animation-delay:var(--d,0ms)}
.ocw-card:hover{transform:translateY(-2px);border-color:color-mix(in srgb,var(--accent,#c5fb79) 45%,var(--line,#2a3846));box-shadow:var(--shadow-s,0 2px 8px #0005)}
.ocw-card header{display:flex;justify-content:space-between;align-items:center;gap:8px}.ocw .ocw-card h3{margin:0;font-size:1.15rem;text-transform:none;letter-spacing:-.01em;color:var(--ink,#eef3f7);display:block}
.ocw-badge{font-size:.68rem;font-weight:800;text-transform:uppercase;letter-spacing:.08em;padding:3px 8px;border-radius:999px;background:var(--accent-soft,#c5fb7922);color:var(--accent,#c5fb79)}
.ocw-status{display:inline-flex;align-items:center;gap:6px;font-size:.8rem;color:var(--dim,#93a3b3)}.ocw-status i{width:8px;height:8px;border-radius:50%;background:var(--faint,#64758a)}
.st-run .ocw-status i{background:var(--good,#7fdc6a);box-shadow:0 0 0 0 #7fdc6a88;animation:ocwPing 2s infinite}.st-lobby .ocw-status i{background:var(--mid,#f2c14e)}
.ocw-meta{margin:0;color:var(--dim,#93a3b3);font-size:.85rem}
.ocw-people{display:flex;align-items:center;gap:10px}.ocw-people small{color:var(--dim,#93a3b3)}.ocw-faces{display:flex}.ocw-faces .ocw-face{margin-left:-7px;box-shadow:0 0 0 2px var(--panel,#151e27)}.ocw-faces .ocw-face:first-child{margin-left:0}
.ocw-face{width:30px;height:30px;border-radius:50%;display:inline-grid;place-items:center;flex:none;font-weight:800;font-size:.85rem;color:#0c1116;background:hsl(var(--h,140) 70% 68%)}
.ocw-face.me{outline:2px solid var(--accent,#c5fb79);outline-offset:1px}.ocw-face.more{background:var(--raise,#223040);color:var(--ink,#eef3f7)}.ocw-face.ghost{background:transparent;border:1.5px dashed var(--line-2,#354657);color:var(--faint,#64758a)}
.ocw-card footer{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:4px;padding-top:10px;border-top:1px solid var(--line,#2a3846)}
.ocw-you{display:flex;align-items:center;gap:8px;min-width:0;font-weight:650}.ocw-you span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ocw-empty{padding:26px;border-radius:var(--ocw-r);border:1.5px dashed var(--line-2,#354657);text-align:center;color:var(--dim,#93a3b3)}.ocw-empty b{display:block;color:var(--ink,#eef3f7);font-size:1.05rem;margin-bottom:4px}.ocw-empty p{margin:0}
.ocw-join{display:grid;grid-template-columns:1fr 1fr auto;gap:10px;align-items:end;padding:14px 16px;border-radius:var(--ocw-r);background:var(--panel,#151e27);border:1px solid var(--line,#2a3846)}
.ocw-join-head{grid-column:1/-1;display:flex;flex-direction:column}.ocw-join-head small{color:var(--dim,#93a3b3)}
.ocw-two{display:grid;grid-template-columns:1fr 1fr;gap:10px}.ocw-form{gap:14px}
.ocw-modes{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:6px}
.ocw-mode{display:grid;gap:4px;text-align:left;padding:14px;border-radius:14px;border:1px solid var(--line-2,#354657);background:var(--panel,#151e27);color:inherit;font:inherit;cursor:pointer;transition:border-color var(--t-mid,.18s),background var(--t-mid,.18s),transform var(--t-fast,.11s)}
.ocw-mode small{color:var(--dim,#93a3b3);line-height:1.35}.ocw-mode:hover{transform:translateY(-1px)}.ocw-mode.on{border-color:var(--accent,#c5fb79);background:color-mix(in srgb,var(--accent,#c5fb79) 10%,var(--panel,#151e27));box-shadow:0 0 0 1px var(--accent,#c5fb79) inset}
.ocw-ticket{display:grid;grid-template-columns:auto 1fr;gap:16px;align-items:center;padding:16px 18px;border-radius:var(--ocw-r);border:1.5px dashed color-mix(in srgb,var(--accent,#c5fb79) 55%,transparent);
  background:linear-gradient(135deg,color-mix(in srgb,var(--accent,#c5fb79) 8%,var(--panel,#151e27)),var(--panel,#151e27));animation:ocwUp .45s .08s var(--ease-out,ease) both}
.ocw-ticket-code{display:grid;gap:2px}.ocw-ticket-code small{font-size:.7rem;text-transform:uppercase;letter-spacing:.12em;color:var(--dim,#93a3b3);font-weight:700}.ocw-ticket .ol-code{margin:0}
.ocw-ticket-share{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.ocw-ticket-share .ol-hint{flex-basis:100%}
.oc-wa{background:#25d366!important;color:#06240f!important;border-color:transparent!important;text-decoration:none;font-weight:800}
.ocw h3{margin:4px 0 0;display:flex;align-items:baseline;gap:8px}.ocw h3 small{color:var(--dim,#93a3b3);font-weight:600}
.ocw-seats{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:8px}
.ocw-seat{display:grid;grid-template-columns:auto 1fr;gap:4px 10px;align-items:center;padding:10px 12px;border-radius:14px;border:1px solid var(--line,#2a3846);background:var(--panel,#151e27);animation:ocwUp .4s var(--ease-out,ease) both;animation-delay:var(--d,0ms)}
.ocw-seat>span:nth-child(2){display:flex;flex-direction:column;min-width:0}.ocw-seat small{color:var(--dim,#93a3b3)}
.ocw-seat-club{grid-column:1/-1;display:flex;align-items:center;gap:8px;font-size:.88rem;min-width:0}.ocw-seat-club em{font-style:normal;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ocw-seat.set{border-color:color-mix(in srgb,var(--good,#7fdc6a) 45%,var(--line,#2a3846))}.ocw-seat.me{box-shadow:0 0 0 1px var(--accent,#c5fb79) inset}.ocw-seat.vacant{border-style:dashed;opacity:.65}
.ocw-tabs{display:flex;gap:6px;flex-wrap:wrap}.ocw-tab{padding:7px 14px;border-radius:999px;border:1px solid var(--line-2,#354657);background:transparent;color:inherit;font:inherit;font-weight:650;cursor:pointer}.ocw-tab.on{background:var(--accent,#c5fb79);color:var(--accent-ink,#13210c);border-color:transparent}
.ocw-bar{display:inline-block;width:46px;height:5px;border-radius:9px;background:var(--line,#2a3846);margin-right:6px;vertical-align:middle;overflow:hidden}.ocw-bar i{display:block;height:100%;border-radius:inherit;background:linear-gradient(90deg,var(--accent,#c5fb79),#5ee7ff)}
.oc-club.taken{opacity:.6}.oc-club{transition:border-color var(--t-mid,.18s),background var(--t-mid,.18s)}.oc-club:hover{border-color:var(--line-2,#354657);background:var(--hover,#ffffff08)}
@keyframes ocwIn{from{opacity:0;transform:translateY(-6px)}}@keyframes ocwUp{from{opacity:0;transform:translateY(10px)}}
@keyframes ocwSheen{0%,70%{transform:translateX(-100%)}100%{transform:translateX(100%)}}@keyframes ocwPing{70%{box-shadow:0 0 0 7px #7fdc6a00}100%{box-shadow:0 0 0 0 #7fdc6a00}}
@media (max-width:700px){.ocw-hero{flex-direction:column;align-items:stretch;padding:16px}.ocw-hero-actions .button{flex:1}.ocw-join,.ocw-two,.ocw-modes{grid-template-columns:1fr}.ocw-ticket{grid-template-columns:1fr;text-align:center}
  .ocw-ticket-share{justify-content:center}.ocw-ticket-share .oc-wa{flex-basis:100%;justify-content:center;padding:12px}.ocw-grid,.ocw-seats{grid-template-columns:1fr}.oc-offer{grid-template-columns:auto 1fr auto}.oc-dir{display:none}.oc-act .button{flex:1}}
@media (prefers-reduced-motion:reduce){.ocw *,.ocw-hero,.ocw-hero::after{animation:none!important;transition:none!important}}
:root[data-calm="1"] .ocw *,:root[data-calm="1"] .ocw-hero::after{animation:none!important}
.ocw-wait{text-align:center}.ocw-ring{--p:0;width:108px;height:108px;margin:4px auto 8px;border-radius:50%;display:grid;place-content:center;position:relative;
  background:conic-gradient(var(--accent,#c5fb79) calc(var(--p)*1%),var(--line,#2a3846) 0);transition:background .6s var(--ease-out,ease)}
.ocw-ring::before{content:'';position:absolute;inset:9px;border-radius:50%;background:var(--panel,#151e27)}.ocw-ring b,.ocw-ring small{position:relative}.ocw-ring b{font-size:1.6rem;line-height:1}.ocw-ring small{color:var(--dim,#93a3b3);font-size:.72rem;text-transform:uppercase;letter-spacing:.1em}
.ocw-wait .turn-order{text-align:left}
.oc-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.oc-chip{padding:7px 11px;border-radius:999px;border:1px solid var(--line-2,#2c5a43);background:transparent;color:inherit;font:inherit;font-size:.9em;cursor:pointer}
.oc-chip small{opacity:.6}.oc-chip.on{background:var(--accent,#1f8a4c);border-color:transparent;color:#fff}.oc-countries{max-height:220px;overflow:auto}
.oc-invite{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:6px 0 10px}.oc-share{display:flex;gap:8px;flex-wrap:wrap}.oc-wa{background:#25d366!important;color:#06240f!important;border-color:transparent!important;text-decoration:none}.oc-invite .ol-hint{flex-basis:100%}.oc-invite .ol-code{margin:0}.oc-invite small{opacity:.7}
.oc-coach{display:flex;align-items:center;gap:10px}.oc-coach img,.oc-club img{width:28px;height:28px;object-fit:contain;flex:none}
.oc-clubs{list-style:none;margin:6px 0 0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:6px;max-height:420px;overflow:auto}
.oc-club{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:10px;border:1px solid var(--line,#2c5a43)}.oc-club>.oc-name{flex:1;min-width:0}.oc-club>.crest,.ocw-you>.crest,.ocw-seat-club>.crest{flex:none}
.oc-club b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.oc-club small{opacity:.7}.oc-club.mine{border-color:#4cc38a;background:rgba(76,195,138,.08)}
.oc-div{grid-column:1/-1;font-weight:700;opacity:.75;margin-top:6px}.oc-actions{margin-top:12px;align-items:center}.oc-lobby h3{margin:14px 0 6px}
.oc-offers{margin:0 0 14px}.oc-offers h3{margin:0 0 8px}.oc-offers ul{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.oc-offer{display:grid;grid-template-columns:auto auto 1fr auto;align-items:center;gap:10px;padding:10px 12px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08)}
.oc-offer.my-turn{border-color:var(--accent,#c5fb79);box-shadow:0 0 0 1px var(--accent,#c5fb79) inset;animation:ocPulse 2.4s ease-in-out infinite}
@keyframes ocPulse{50%{box-shadow:0 0 0 1px var(--accent,#c5fb79) inset,0 0 18px rgba(197,251,121,.18)}}
.oc-dir{font-size:.72em;text-transform:uppercase;letter-spacing:.08em;font-weight:800;opacity:.7}
.oc-what{display:flex;flex-direction:column;min-width:0}.oc-what small{opacity:.7}.oc-price{white-space:nowrap}
.oc-act{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:flex-end}
.turn-order li.away{opacity:.6}
@media (prefers-reduced-motion:reduce){.oc-offer.my-turn{animation:none}}
.ol-live-note{display:inline-flex;align-items:center;padding:4px 10px;border-radius:999px;background:rgba(255,255,255,.08);font-size:.85em;font-weight:650;white-space:nowrap}.ol-vote{display:inline-flex;gap:4px}.ol-vote .voted{box-shadow:inset 0 0 0 2px var(--accent,#c5fb79)}.ol-vote small{opacity:.75;margin-left:2px}
.live-replay button[data-action="live-subs"],.live-replay button[data-action="live-advanced"],.live-replay button[data-action="live-tactic"],.live-replay [data-input="live-tactic"],.live-replay [data-input="live-assistant"]{display:none!important}
.oc-join{margin-top:14px;grid-template-columns:1fr 1fr auto;align-items:end}
@media (max-width:600px){.oc-join{grid-template-columns:1fr}.oc-clubs{grid-template-columns:1fr;max-height:none}}`;
    document.head.appendChild(css);
  }

  return { section, act, refresh: () => refresh().then(rerender), setApp: hooks => { app = hooks; style(); }, download, summary, commands, ready, playNow, offers, connect, sha256, hasInvite: () => !!pendingInvite(), inviteLink };
})();
