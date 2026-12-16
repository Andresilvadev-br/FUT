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

  // ---------- telas ----------
  const modeText = c => MODES[c.mode] + (c.schedule ? ' · ' + c.schedule.roundsPerDay + (c.schedule.roundsPerDay > 1 ? ' rodadas' : ' rodada') + ' por dia (' + c.schedule.times.join(', ') + ')' : ' · a rodada roda quando todos confirmam');
  function listView() {
    const rows = lobby.careers.map(c => {
      const me = c.coaches.find(x => x.me);
      const status = c.status === 'lobby' ? '<span class="ol-st ol-pendente">No lobby</span>' : c.status === 'running' ? '<span class="ol-st ol-ok">Em andamento</span>' : '<span class="ol-st">Encerrada</span>';
      return '<div class="save-row"><div><b>' + esc(c.name) + '</b><small>' + status + ' · ' + esc(modeText(c)) + ' · ' + c.coaches.length + '/' + c.maxCoaches + ' treinadores · ' +
        esc(c.countries.map(countryName).join(', ')) + (me?.clubId ? ' · você: ' + esc(clubName(c, me.clubId)) : '') + '</small></div><div class="actions">' +
        (c.status === 'running' ? button('Jogar', 'online-oc-play', c.id, 'small primary') : button(c.status === 'lobby' ? 'Abrir lobby' : 'Ver', 'online-oc-lobby', c.id, 'small primary')) + '</div></div>';
    }).join('');
    return '<div class="group"><div class="group-head"><h2>Carreiras online</h2><div class="actions">' + button('Criar carreira', 'online-oc-new', '', 'small primary') + '</div></div>' +
      (rows ? '<div class="save-list">' + rows + '</div>' : '<p class="empty">Você ainda não está em nenhuma carreira online. Crie uma e mande o convite, ou entre com um código.</p>') +
      '<form class="ol-form oc-join" onsubmit="return false"><label class="field">Código de convite<input data-online="oc-code" maxlength="12" autocapitalize="characters" autocomplete="off" placeholder="EX: K7PM2QXA"></label>' +
      '<label class="field">Seu nome de treinador<input data-online="oc-coach" maxlength="32" placeholder="' + esc(O().me()?.profile?.displayName || '') + '" value="' + esc(O()._ui.form['oc-coach'] || '') + '"></label>' +
      button('Entrar na carreira', 'online-oc-join', '', 'small') + '</form></div>';
  }
  function createView() {
    const countries = (lobby.catalog?.countries || []).map(c => '<button type="button" class="oc-chip' + (lobby.picks.has(c.code) ? ' on' : '') + '" data-action="online-oc-country" data-value="' + c.code + '" aria-pressed="' + lobby.picks.has(c.code) + '">' +
      esc(c.name) + ' <small>' + c.clubs + '</small></button>').join('');
    const mode = Object.entries(MODES).map(([k, v]) => '<button type="button" class="oc-chip' + (lobby.mode === k ? ' on' : '') + '" data-action="online-oc-mode" data-value="' + k + '">' + v + '</button>').join('');
    const per = PER_DAY.map(n => '<button type="button" class="oc-chip' + (lobby.perDay === n ? ' on' : '') + '" data-action="online-oc-perday" data-value="' + n + '">' + n + '/dia</button>').join('');
    const max = [2, 3, 4, 5, 6, 8, 10].map(n => '<button type="button" class="oc-chip' + (lobby.max === n ? ' on' : '') + '" data-action="online-oc-max" data-value="' + n + '">' + n + '</button>').join('');
    return '<div class="group oc-create"><div class="group-head"><h2>Nova carreira online</h2><div class="actions">' + button('Voltar', 'online-oc-back', '', 'small') + '</div></div><form class="ol-form" onsubmit="return false">' +
      '<label class="field">Nome da carreira<input data-online="oc-name" maxlength="32" placeholder="Liga dos amigos" value="' + esc(O()._ui.form['oc-name'] || '') + '"></label>' +
      '<label class="field">Seu nome de treinador<input data-online="oc-coach" maxlength="32" placeholder="' + esc(O().me()?.profile?.displayName || '') + '" value="' + esc(O()._ui.form['oc-coach'] || '') + '"></label>' +
      '<div class="field">Modo<div class="oc-chips">' + mode + '</div><small class="ol-hint">' + (lobby.mode === 'classico'
        ? 'Clássico: a rodada é jogada quando todos os treinadores confirmam o time.'
        : 'Agendado: a rodada é jogada no horário marcado (horário de Brasília), mesmo com gente offline. Quem não confirmou joga com o time como está, e o auxiliar faz as substituições.') + '</small></div>' +
      (lobby.mode === 'agendado' ? '<div class="field">Rodadas por dia<div class="oc-chips">' + per + '</div></div>' : '') +
      '<div class="field">Treinadores (máximo)<div class="oc-chips">' + max + '</div></div>' +
      '<div class="field">Países jogáveis (até 8) <small class="ol-hint">' + lobby.picks.size + ' escolhido' + (lobby.picks.size === 1 ? '' : 's') + '</small><div class="oc-chips oc-countries">' + countries + '</div></div>' +
      button('Criar e abrir o lobby', 'online-oc-create', '', 'primary', !lobby.picks.size) + '</form></div>';
  }
  function lobbyView() {
    const c = lobby.open, me = c.coaches.find(x => x.me);
    const taken = new Map(c.coaches.filter(x => x.clubId).map(x => [x.clubId, x]));
    const coaches = c.coaches.map(x => '<div class="save-row"><div class="oc-coach">' + (x.clubId && app?.crest ? app.crest(x.clubId) : '') + '<div><b>' + esc(x.name) + (x.owner ? ' · dono' : '') + (x.me ? ' · você' : '') + '</b><small>@' + esc(x.username) + ' · ' +
      (x.clubId ? esc(clubName(c, x.clubId)) : '<span class="ol-pendente">escolhendo o clube…</span>') + '</small></div></div></div>').join('');
    const tabs = c.countries.map(code => '<button type="button" class="ol-tab' + (code === lobby.country ? ' on' : '') + '" data-action="online-oc-tab" data-value="' + code + '">' + esc(countryName(code)) + '</button>').join('');
    const list = (lobby.clubs[c.id + ':' + lobby.country] || []).slice().sort((a, b) => a.division - b.division || b.strength - a.strength);
    let division = 0;
    const clubs = list.map(club => {
      const owner = taken.get(club.id), mine = owner?.me;
      const head = club.division !== division ? '<li class="oc-div">' + (division = club.division) + 'ª divisão</li>' : '';
      return head + '<li class="oc-club' + (mine ? ' mine' : '') + '">' + (app?.crest ? app.crest(club.id) : '') + '<span><b>' + esc(club.name) + '</b><small>Força ' + club.strength + '</small></span>' +
        (mine ? '<span class="ol-ok">Seu clube</span>' : owner ? '<span class="ol-hint">' + esc(owner.name) + '</span>' : c.status === 'lobby' ? button('Escolher', 'online-oc-club', club.id, 'small') : '') + '</li>';
    }).join('');
    const missing = c.coaches.filter(x => !x.clubId).length;
    const actions = c.status === 'running' ? button('Jogar', 'online-oc-play', c.id, 'primary') :
      (c.owner ? button('Começar carreira', 'online-oc-start', c.id, 'primary', missing > 0) + (missing ? '<span class="ol-hint">Falta' + (missing > 1 ? 'm ' + missing + ' treinadores escolherem' : ' 1 treinador escolher') + ' o clube.</span>' : '') +
        button('Apagar lobby', 'online-oc-leave', 'me', 'small danger') : button('Sair do lobby', 'online-oc-leave', 'me', 'small danger'));
    return '<div class="group oc-lobby"><div class="group-head"><h2>' + esc(c.name) + '</h2><div class="actions">' + button('Voltar', 'online-oc-back', '', 'small') + '</div></div>' +
      '<p class="ol-hint">' + esc(modeText(c)) + ' · ' + esc(c.countries.map(countryName).join(', ')) + '</p>' +
      (c.status === 'lobby' && c.inviteCode ? '<div class="oc-invite"><small>Código de convite</small><b class="ol-code">' + esc(c.inviteCode) + '</b>' + '<div class="oc-share">' + button('Copiar link', 'online-oc-copy', inviteLink(c.inviteCode), 'small') +
        '<a class="button small primary oc-wa" href="https://wa.me/?text=' + encodeURIComponent('Bora jogar BRASFC online comigo? Entra na minha carreira "' + c.name + '": ' + inviteLink(c.inviteCode)) + '" target="_blank" rel="noopener">Enviar no WhatsApp</a>' +
        button('Copiar código', 'online-oc-copy', c.inviteCode, 'small') + '</div><small class="ol-hint">Quem abrir o link cai direto nesta sala (se não tiver conta, cria na hora e entra).</small></div>' : '') +
      '<h3>Treinadores (' + c.coaches.length + '/' + c.maxCoaches + ')</h3><div class="save-list">' + coaches + '</div>' +
      (c.status === 'lobby' ? '<h3>' + (me?.clubId ? 'Trocar de clube' : 'Escolha seu clube') + '</h3><div class="ol-tabs">' + tabs + '</div><ul class="oc-clubs">' + clubs + '</ul>' : '') +
      '<div class="actions oc-actions">' + actions + '</div></div>';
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
.oc-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.oc-chip{padding:7px 11px;border-radius:999px;border:1px solid var(--line-2,#2c5a43);background:transparent;color:inherit;font:inherit;font-size:.9em;cursor:pointer}
.oc-chip small{opacity:.6}.oc-chip.on{background:var(--accent,#1f8a4c);border-color:transparent;color:#fff}.oc-countries{max-height:220px;overflow:auto}
.oc-invite{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:6px 0 10px}.oc-share{display:flex;gap:8px;flex-wrap:wrap}.oc-wa{background:#25d366!important;color:#06240f!important;border-color:transparent!important;text-decoration:none}.oc-invite .ol-hint{flex-basis:100%}.oc-invite .ol-code{margin:0}.oc-invite small{opacity:.7}
.oc-coach{display:flex;align-items:center;gap:10px}.oc-coach img,.oc-club img{width:28px;height:28px;object-fit:contain;flex:none}
.oc-clubs{list-style:none;margin:6px 0 0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:6px;max-height:420px;overflow:auto}
.oc-club{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:10px;border:1px solid var(--line,#2c5a43)}.oc-club>span:first-of-type{flex:1;min-width:0}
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
