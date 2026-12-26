// BRASFC World · carreiras online (Fases 03–05). Lobby (criar, convidar, entrar, escolher clube, começar) e a ligação
// da carreira com o servidor: estado oficial, comandos, "pronto", aviso de rodada por WebSocket. O servidor é quem
// simula e guarda; aqui o jogo só mostra e manda as decisões do treinador.
globalThis.BrasfcOnlineCareer = (() => {
  const O = () => globalThis.BrasfcOnline;
  const esc = text => O().esc(text);
  const button = (...args) => O().button(...args);
  const MODES = { classico: 'Clássico', agendado: 'Agendado' };
  const PER_DAY = Array.from({length:30}, (_,i)=>i+1);
  const DURATION = [10,20,30,45];
  // Limite de treinadores: o dono muda a qualquer momento, nunca abaixo de quem já está na liga.
  const maxField = (name, c) => { const seated = c.status === 'lobby' ? c.coaches.length : c.coaches.filter(x => x.clubId).length;
    const opts = [...new Set([2, 3, 4, 5, 6, 8, 10, 12, 16, 20, c.maxCoaches])].filter(n => n >= Math.max(2, seated)).sort((a, b) => a - b);
    return '<label class="field">Limite de treinadores<select data-online="' + name + '">' + opts.map(n => '<option value="' + n + '"' + (n === c.maxCoaches ? ' selected' : '') + '>' + n + ' treinadores</option>').join('') + '</select><small>Pode mudar com a liga em andamento; nunca abaixo de ' + seated + '.</small></label>'; };
  const durationField = (name, value=45) => '<label class="field">Duração de cada tempo<select data-online="' + name + '">' + DURATION.map(n => '<option value="' + n + '"' + (Number(value)===n ? ' selected' : '') + '>' + n + ' segundos</option>').join('') + '</select><small>45 s é o padrão: dá tempo de ver os lances e mexer no time. Intervalo de até 15 s (acaba antes se todos estiverem prontos).</small></label>';
  const lobby = { careers: [], catalog: null, open: null, clubs: {}, country: '', division: null, clubId: null, picks: new Set(['BRA']), mode: 'agendado', scheduleType: 'daily', perDay: 3, sequenceCount: 10, max: 4, view: 'list', poll: null, loaded: false, clock: 0, fetchedAt: 0 };
  let app = null; // ganchos do jogo (app.js): play(id), crest(clubId), announce
  const call = (...args) => O().call(...args);
  // O que foi digitado sobrevive ao redesenho (os botões de modo, país e treinadores redesenham a tela).
  const keep = () => { for (const el of document.querySelectorAll('[data-online]')) if ('value' in el) O()._ui.form[el.dataset.online] = el.value; };
  const rerender = () => { if (typeof document !== 'undefined') keep(); O().rerender(); };
  const busy = (label, task) => O().busy(label, task);
  // Volta ao topo depois do redesenho (página e área rolável do shell).
  const toTop = () => { if (typeof window === 'undefined') return; requestAnimationFrame(() => { window.scrollTo?.(0, 0); for (const el of document.querySelectorAll('.og-shell, .og-main, .og-body')) el.scrollTop = 0; }); };
  const field = name => typeof document === 'undefined' ? null : document.querySelector('[data-online="' + name + '"]');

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
      if (made.status === 'running' && made.coaches.find(x => x.me)?.clubId) app?.announce?.('Você já faz parte de "' + made.name + '". Toque em Jogar.');
      else { O()._ui.page = 'leagues'; await openLobby(made.id); app?.announce?.(made.status === 'running' ? 'A liga "' + made.name + '" já começou: escolha um clube livre e peça ao dono para assumir.' : 'Você entrou em "' + made.name + '". Escolha o seu clube.'); }
    } catch (error) { app?.announce?.('Convite ' + code + ': ' + error.message, true); }
  }
  async function refresh() {
    const asked = Date.now();
    const [list, catalog] = await Promise.all([call('GET', '/v1/careers?cards=1'), lobby.catalog ? null : call('GET', '/v1/careers/catalog').catch(() => null)]);
    lobby.careers = list.data.careers;
    // Relógio do servidor: a contagem regressiva da Central usa a hora oficial, não a do aparelho.
    if (Number.isFinite(list.data.serverTime)) lobby.clock = list.data.serverTime - (asked + Date.now()) / 2;
    lobby.fetchedAt = Date.now();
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
    // Escudos do país em segundo plano: a lista aparece já com as cores e os escudos entram quando chegam.
    if (!crestsLoaded.has(crestKey(career, code))) crestPack(career, code).then(() => rerender()).catch(() => {});
    return lobby.clubs[key];
  }
  const clubName = (career, id) => {
    for (const code of career.countries) { const club = lobby.clubs[career.id + ':' + code]?.find(c => c.id === id); if (club) return club.name; }
    return id || '';
  };
  function closeLobby() { lobby.open = null; lobby.view = 'list'; clearInterval(lobby.poll); lobby.poll = null; }
  async function openLobby(id) {
    const listed = lobby.careers.find(c => c.id === id);
    // Liga em andamento sem clube: busca de novo para saber se o pedido ainda espera o dono.
    lobby.open = listed && !seatOpen(listed) ? listed : (await call('GET', '/v1/careers/' + id)).data;
    lobby.view = 'lobby';
    lobby.country = lobby.open.countries[0];
    const opened = lobby.open;
    await clubsOf(opened, lobby.country);
    Promise.allSettled(opened.countries.filter(code=>code!==lobby.country).map(code=>clubsOf(opened,code))).then(()=>{if(lobby.open===opened) rerender();});
    const mine = lobby.open.coaches.find(x => x.me)?.clubId;
    if (mine) {
      const country = lobby.open.countries.find(code => (lobby.clubs[lobby.open.id + ':' + code] || []).some(club => club.id === mine));
      if (country) lobby.country = country;
    }
    lobby.division = null; lobby.clubId = mine || null;
    clearInterval(lobby.poll);
    // Enquanto o lobby está aberto, acompanha quem entrou e quem escolheu clube.
    lobby.poll = setInterval(async () => {
      if (!lobby.open || !document.querySelector('.oc-lobby')) return closeLobby();
      try {
        const was = lobby.open;
        const fresh = (await call('GET', '/v1/careers/' + was.id)).data;
        if (lobby.open !== was) return;
        const before = was.coaches.find(x => x.me), after = fresh.coaches.find(x => x.me);
        // Pedido para entrar na liga em andamento: o dono aceitou (agora tem clube) ou recusou (pedido sumiu).
        if (was.joinRequest?.pending && after?.clubId && !before?.clubId) app?.announce?.('O dono aceitou! Você assumiu o ' + clubName(fresh, after.clubId) + '. Toque em Jogar.');
        else if (was.joinRequest?.pending && fresh.joinRequest && !fresh.joinRequest.pending && !after?.clubId) app?.announce?.('O dono não aceitou esse pedido. Escolha outro clube ou desista.', true);
        if (JSON.stringify(fresh) !== JSON.stringify(was)) { lobby.open = fresh; lobby.careers = lobby.careers.map(c => c.id === fresh.id ? fresh : c); rerender(); }
      } catch (error) {
        // Recusado: a pessoa sai da lista de membros da liga.
        if (error?.status === 403 || error?.status === 404) { const name = lobby.open?.name; closeLobby(); app?.announce?.('O dono da liga "' + name + '" recusou o seu pedido.', true); refresh().then(rerender).catch(() => {}); }
      }
    }, 5000);
  }

  // ---------- telas (Fase 09: Ultra Motion X) ----------
  const modeText = c => c.schedule?.kind === 'sequence' ? 'Sessão · ' + c.schedule.roundsPerDay + ' rodadas a partir de ' + c.schedule.times[0] + ' · a cada ' + c.schedule.intervalMinutes + ' min' : c.schedule?.kind === 'marathon' ? 'Maratona · início às ' + c.schedule.times[0] + ' · pausa de ' + c.schedule.intervalMinutes + ' min' : MODES[c.mode] + (c.schedule?.times?.length ? ' · ' + c.schedule.roundsPerDay + (c.schedule.roundsPerDay > 1 ? ' rodadas' : ' rodada') + ' por dia (' + c.schedule.times.join(', ') + ')' : ' · a rodada roda quando todos confirmam');
  const hue = name => [...String(name || '?')].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 360, 7);
  const face = (name, extra = '') => '<span class="ocw-face' + extra + '" style="--h:' + hue(name) + '" aria-hidden="true">' + esc(String(name || '?').trim().slice(0, 1).toUpperCase()) + '</span>';
  // Entrou numa liga já em andamento e ainda não assumiu clube.
  const seatOpen = c => c.status === 'running' && !!c.coaches?.find(x => x.me) && !c.coaches.find(x => x.me).clubId;
  const clubInfo = (career, id) => {
    for (const code of career.countries) {
      const club = lobby.clubs[career.id + ':' + code]?.find(c => c.id === id);
      if (club) { const crest = club.crest || crestsLoaded.get(crestKey(career, code))?.[id]; return crest ? { ...club, crest } : club; }
    }
    return null;
  };
  const crestOf = (career, id, size = 'small') => app?.crest ? app.crest(id, clubInfo(career, id), size) : '';
  const stagger = i => ' style="--d:' + Math.min(i, 12) * 45 + 'ms"';
  function listView() {
    const cards = lobby.careers.map((c, i) => {
      const me = c.coaches.find(x => x.me);
      const status = c.status === 'lobby' ? ['lobby', 'No lobby'] : c.status === 'running' ? ['run', 'Em andamento'] : ['end', 'Encerrada'];
      const faces = c.coaches.slice(0, 6).map(x => face(x.name, x.me ? ' me' : '')).join('') + (c.coaches.length > 6 ? '<span class="ocw-face more">+' + (c.coaches.length - 6) + '</span>' : '');
      const cta = seatOpen(c) ? button('Escolher clube', 'online-oc-lobby', c.id, 'primary') : c.status === 'running' ? button('Jogar', 'online-oc-play', c.id, 'primary') : button(c.status === 'lobby' ? 'Abrir sala' : 'Ver', 'online-oc-lobby', c.id, 'primary');
      return '<article class="ocw-card st-' + status[0] + '"' + stagger(i) + '><header><span class="ocw-badge">' + (c.schedule?.kind === 'sequence' ? 'Sessão · ' + c.schedule.roundsPerDay + ' rodadas a partir de ' + c.schedule.times[0] + ' · a cada ' + c.schedule.intervalMinutes + ' min' : c.schedule?.kind === 'marathon' ? 'Maratona' : MODES[c.mode]) + '</span><span class="ocw-status"><i></i>' + status[1] + '</span></header>' +
        '<h3>' + esc(c.name) + '</h3><p class="ocw-meta">' + esc(c.countries.map(countryName).join(' · ')) + (c.schedule?.kind === 'marathon' ? ' · temporada em sequência' : c.schedule?.times?.length ? ' · ' + c.schedule.roundsPerDay + '/dia' : '') + '</p>' +
        '<div class="ocw-people"><span class="ocw-faces">' + faces + '</span><small>' + c.coaches.length + '/' + c.maxCoaches + ' treinadores</small></div>' +
        '<footer><span class="ocw-you">' + (me?.clubId ? crestOf(c, me.clubId) + '<span>' + esc(clubInfo(c, me.clubId)?.name || 'Seu clube') + '</span>' : '<span class="ol-pendente">sem clube ainda</span>') + '</span>' + cta + '</footer></article>';
    }).join('');
    return '<section class="ocw"><div class="ocw-hero"><div><small class="ocw-kicker">Central de competições</small><h2>Minhas ligas</h2><p>Continue uma temporada ou organize uma nova com seus amigos.</p></div>' +
      '<div class="ocw-hero-actions">' + button('Criar liga', 'online-oc-new', '', 'primary') + '</div></div>' +
      (cards ? '<div class="ocw-grid">' + cards + '</div>' : '<div class="ocw-empty"><b>Nenhuma liga ainda</b><p>Crie sua primeira liga ou use um convite para entrar.</p></div>') + '</section>';
  }
  function joinView() {
    return '<section class="ocw"><div class="ocw-hero"><div><h2>Entrar em uma liga</h2><p>Use o código enviado pelo organizador.</p></div></div><form class="ocw-join" onsubmit="return false">' +
      '<label class="field">Código do convite<input data-online="oc-code" maxlength="12" autocapitalize="characters" autocomplete="off" placeholder="EX: K7PM2QXA" value="' + esc(O()._ui.form['oc-code'] || '') + '"></label>' +
      '<label class="field">Nome de treinador<input data-online="oc-coach" maxlength="32" placeholder="' + esc(O().me()?.profile?.displayName || '') + '" value="' + esc(O()._ui.form['oc-coach'] || '') + '"></label>' +
      button('Entrar na liga', 'online-oc-join', '', 'primary') + '</form></section>';
  }
  // Criador de carreira em etapas. Cada etapa só mostra o que é dela; o que foi digitado fica em _ui.form.
  const STEPS = [['who','Identidade'],['countries','Países'],['calendar','Calendário'],['review','Revisão']];
  const MAX_CHOICES = [2, 3, 4, 5, 6, 8, 10, 12, 16, 20];
  const formVal = (name, fallback = '') => { const el = field(name); return el ? el.value : (O()._ui.form[name] ?? fallback); };
  function scheduleSummary() {
    if (lobby.mode !== 'agendado') return 'A rodada começa quando todos confirmam o time.';
    if (lobby.scheduleType === 'marathon') return 'Maratona: a temporada inteira em sequência, a partir de ' + formVal('oc-start-time', '19:00') + ', com ' + formVal('oc-interval', '5') + ' min para administrar entre as rodadas.';
    if (lobby.scheduleType === 'sequence') return formVal('oc-sequence-count', '10') + ' rodadas por dia a partir de ' + formVal('oc-start-time', '19:00') + ', uma a cada ' + formVal('oc-interval', '5') + ' min.';
    const times = Array.from({ length: lobby.perDay }, (_, i) => formVal('oc-time-' + i, defaultTimes()[i])).join(' · ');
    return lobby.perDay + (lobby.perDay === 1 ? ' rodada' : ' rodadas') + ' por dia: ' + times + '.';
  }
  function defaultTimes() {
    const n = lobby.perDay;
    return n === 1 ? ['20:00'] : n === 2 ? ['12:00','20:00'] : n === 3 ? ['12:00','18:20','22:00'] : Array.from({length:n},(_,i)=>{const m=480+Math.round(i*840/(n-1));return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');});
  }
  function stepProblem(id) {
    if (id === 'countries' && !lobby.picks.size) return 'Escolha pelo menos um país.';
    if (id === 'calendar' && lobby.mode === 'agendado') {
      const n = Number(formVal('oc-sequence-count', '10')), gap = Number(formVal('oc-interval', '5'));
      if (lobby.scheduleType === 'sequence' && !(n >= 1 && n <= 30)) return 'De 1 a 30 rodadas por sessão.';
      if (!(gap >= 1 && gap <= 60)) return 'O intervalo vai de 1 a 60 minutos.';
      if (lobby.scheduleType === 'daily') { const t = Array.from({ length: lobby.perDay }, (_, i) => formVal('oc-time-' + i, defaultTimes()[i])); if (t.some(x => !/^\d\d:\d\d$/.test(x)) || new Set(t).size !== t.length) return 'Preencha horários diferentes para cada rodada.'; }
    }
    return '';
  }
  function createView() {
    const step = Math.max(0, Math.min(STEPS.length - 1, lobby.step || 0)), id = STEPS[step][0];
    const rail = '<ol class="ocw-steps" aria-label="Etapas">' + STEPS.map(([key, label], i) => '<li class="' + (i < step ? 'done' : i === step ? 'now' : '') + '"' + (i === step ? ' aria-current="step"' : '') + '><button type="button" data-action="online-oc-step" data-value="' + i + '"' + (i > step ? ' disabled' : '') + '><i>' + (i < step ? '✓' : i + 1) + '</i><span>' + label + '</span></button></li>').join('') + '</ol>';
    let body = '';
    if (id === 'who') {
      const max = MAX_CHOICES.map(n => '<button type="button" class="oc-chip' + (lobby.max === n ? ' on' : '') + '" data-action="online-oc-max" data-value="' + n + '" aria-pressed="' + (lobby.max === n) + '">' + n + '</button>').join('');
      body = '<h3>Quem vai jogar</h3><div class="ocw-two"><label class="field">Nome da carreira<input data-online="oc-name" maxlength="32" placeholder="Liga dos amigos" value="' + esc(O()._ui.form['oc-name'] || '') + '"></label>' +
        '<label class="field">Seu nome de treinador<input data-online="oc-coach" maxlength="32" placeholder="' + esc(O().me()?.profile?.displayName || '') + '" value="' + esc(O()._ui.form['oc-coach'] || '') + '"></label></div>' +
        '<div class="field">Treinadores humanos (máximo)<div class="oc-chips">' + max + '</div><small class="ol-hint">Os outros clubes ficam com o computador. Vagas livres podem ser preenchidas até a carreira começar.</small></div>';
    } else if (id === 'countries') {
      const countries = (lobby.catalog?.countries || []).map(c => '<button type="button" class="oc-chip' + (lobby.picks.has(c.code) ? ' on' : '') + '" data-action="online-oc-country" data-value="' + c.code + '" aria-pressed="' + lobby.picks.has(c.code) + '">' + esc(c.name) + ' <small>' + c.clubs + '</small></button>').join('');
      const clubs = (lobby.catalog?.countries || []).filter(c => lobby.picks.has(c.code)).reduce((n, c) => n + (Number(c.clubs) || 0), 0);
      body = '<h3>Onde a carreira acontece</h3><p class="ol-hint">' + lobby.picks.size + ' de 8 países · ' + clubs + ' clubes jogáveis. As competições continentais entram sozinhas.</p><div class="oc-chips oc-countries">' + (countries || '<span class="ol-hint">Carregando países…</span>') + '</div>';
    } else if (id === 'calendar') {
      const modes = { classico: 'A rodada é jogada quando todos confirmam o time. Ideal para jogar junto, ao vivo.', agendado: 'A rodada é jogada no horário marcado (Brasília), com ou sem todo mundo online. O auxiliar comanda quem faltar.' };
      const mode = Object.entries(MODES).map(([k, v]) => '<button type="button" class="ocw-mode' + (lobby.mode === k ? ' on' : '') + '" data-action="online-oc-mode" data-value="' + k + '" aria-pressed="' + (lobby.mode === k) + '"><b>' + v + '</b><small>' + modes[k] + '</small></button>').join('');
      const per = '<select data-input="oc-perday" data-online="oc-perday">' + PER_DAY.map(n => '<option value="' + n + '"' + (lobby.perDay === n ? ' selected' : '') + '>' + n + (n===1 ? ' rodada' : ' rodadas') + '</option>').join('') + '</select>';
      const format = [['daily','Rotina diária','1 a 30 rodadas por dia, com horários definidos.'],['sequence','Sessão em sequência','Até 30 rodadas seguidas, começando num horário, com intervalos iguais.'],['marathon','Maratona','A temporada inteira em sequência, com pausa para administrar o clube.']].map(([k, title, desc]) => '<button type="button" data-action="online-oc-format" data-value="' + k + '" class="ocw-mode' + (lobby.scheduleType === k ? ' on' : '') + '" aria-pressed="' + (lobby.scheduleType === k) + '"><b>' + title + '</b><small>' + desc + '</small></button>').join('');
      const defaults = defaultTimes();
      const times = Array.from({length: lobby.scheduleType === 'daily' ? lobby.perDay : 1}, (_,i) => '<label class="field">' + (lobby.scheduleType !== 'daily' ? 'Hora de início' : 'Horário ' + (i+1)) + '<input type="time" required data-online="' + (lobby.scheduleType==='daily' ? 'oc-time-'+i : 'oc-start-time') + '" value="' + esc(O()._ui.form[lobby.scheduleType==='daily' ? 'oc-time-'+i : 'oc-start-time'] || (lobby.scheduleType !== 'daily' ? '19:00' : defaults[i])) + '"></label>').join('');
      const schedule = '<div class="world-schedule"><div class="ocw-modes">' + format + '</div>' + (lobby.scheduleType === 'daily' ? '<label class="field">Rodadas por dia' + per + '</label>' : lobby.scheduleType === 'sequence' ? '<label class="field">Rodadas por sessão<input type="number" min="1" max="30" data-online="oc-sequence-count" value="' + esc(O()._ui.form['oc-sequence-count'] || '10') + '"></label>' : '') + '<div class="times">' + times + '</div><label class="field">' + (lobby.scheduleType === 'daily' ? 'Pausa mínima entre rodadas' : 'Intervalo entre inícios') + ' (minutos)<input type="number" min="1" max="60" data-online="oc-interval" value="' + esc(O()._ui.form['oc-interval'] || '5') + '"></label><small>Horário de Brasília. A rodada começa automaticamente; o auxiliar comanda quem não estiver assistindo.' + (lobby.scheduleType !== 'daily' ? ' Se uma rodada demorar além do próximo início, a sequência será atrasada, sem pular partidas.' : ' Se uma rodada ainda estiver em andamento, os próximos horários serão ajustados sem sobreposição.') + '</small></div>';
      body = '<h3>Quando as rodadas acontecem</h3><div class="field">Modo<div class="ocw-modes">' + mode + '</div></div>' + (lobby.mode === 'agendado' ? schedule : '') + durationField('oc-half-seconds', O()._ui.form['oc-half-seconds'] || 30);
    } else {
      const names = (lobby.catalog?.countries || []).filter(c => lobby.picks.has(c.code)).map(c => c.name);
      const row = (label, value, back) => '<li><span>' + label + '</span><b>' + esc(value) + '</b><button type="button" class="ocw-edit" data-action="online-oc-step" data-value="' + back + '">Alterar</button></li>';
      body = '<h3>Confira e crie</h3><ul class="ocw-review">' +
        row('Carreira', O()._ui.form['oc-name'] || 'Liga dos amigos', 0) + row('Você', O()._ui.form['oc-coach'] || O().me()?.profile?.displayName || 'Treinador', 0) +
        row('Treinadores', 'até ' + lobby.max, 0) + row('Países', names.join(' · ') || '—', 1) +
        row('Modo', MODES[lobby.mode] || lobby.mode, 2) + row('Calendário', scheduleSummary(), 2) + row('Cada tempo', (O()._ui.form['oc-half-seconds'] || 30) + ' segundos + 15 s de intervalo', 2) +
        '</ul><p class="ol-hint">Depois de criar, você recebe o link do convite para mandar aos amigos. Cada um escolhe o clube na sala.</p>';
    }
    const problem = stepProblem(id);
    const nav = '<div class="ocw-step-nav">' + (step ? button('Voltar', 'online-oc-step', String(step - 1), '') : '<span></span>') +
      (id === 'review' ? button('Criar e abrir a sala', 'online-oc-create', '', 'primary', !lobby.picks.size) : button('Continuar', 'online-oc-step', String(step + 1), 'primary')) + '</div>';
    return '<section class="ocw oc-create"><div class="ocw-hero slim"><div><small class="ocw-kicker">Nova carreira · etapa ' + (step + 1) + ' de ' + STEPS.length + '</small><h2>Monte a sua liga</h2></div><div class="ocw-hero-actions">' + button('Cancelar', 'online-oc-back', '', 'small') + '</div></div>' +
      rail + '<form class="ol-form ocw-form oc-wizard ocw-step-' + id + '" onsubmit="return false">' + body + (problem ? '<p class="ocw-problem" role="alert">' + esc(problem) + '</p>' : '') + nav + '</form></section>';
  }
  // Selector de clube: dados do catálogo do servidor (nenhuma equipe inventada).
  const flag = code => {
    const iso = {BRA:'BR',ARG:'AR',ENG:'GB',SCO:'GB',WAL:'GB',NIR:'GB',ESP:'ES',POR:'PT',ITA:'IT',GER:'DE',FRA:'FR',NED:'NL',BEL:'BE',URU:'UY',CHI:'CL',COL:'CO',PAR:'PY',PER:'PE',BOL:'BO',ECU:'EC',VEN:'VE',MEX:'MX',USA:'US',CAN:'CA',JPN:'JP',KOR:'KR',CHN:'CN',TUR:'TR',GRE:'GR',RUS:'RU',SUI:'CH',AUT:'AT',POL:'PL',DEN:'DK',NOR:'NO',SWE:'SE',FIN:'FI',CZE:'CZ',CRO:'HR',SRB:'RS',UKR:'UA',ROU:'RO',AUS:'AU',RSA:'ZA',KSA:'SA',EGY:'EG',MAR:'MA',IRL:'IE'}[code];
    return iso ? [...iso].map(ch => String.fromCodePoint(127397 + ch.charCodeAt(0))).join('') : code;
  };
  function selector(c) {
    const all = (lobby.clubs[c.id + ':' + lobby.country] || []).slice().sort((a,b) => a.division-b.division || a.name.localeCompare(b.name,'pt-BR'));
    const divisions = [...new Set(all.map(club => club.division))];
    const preferred = all.find(club => club.id === lobby.clubId);
    if (!divisions.includes(lobby.division)) lobby.division = preferred?.division ?? divisions[0] ?? null;
    const list = all.filter(club => club.division === lobby.division);
    const club = list.find(club => club.id === lobby.clubId) || list[0];
    lobby.clubId = club?.id || null;
    return {all,divisions,list,club};
  }
  function divisionName(code, number) {
    return lobby.catalog?.countries.find(c => c.code === code)?.divisions?.find(d => d.number === number)?.name ||
      app?.leagueName?.(code,number) || (code === 'BRA' && number >= 1 && number <= 4 ? 'Série ' + 'ABCD'[number-1] : number + 'ª divisão');
  }
  const arrow = (action, direction, label, disabled) => '<button type="button" data-umx-press class="world-picker-arrow" data-action="' + action + '" data-value="' + direction + '" aria-label="' + label + '"' + (disabled ? ' disabled' : '') + '>' + (direction < 0 ? '‹' : '›') + '</button>';
  const cycle = (list, value, by) => list[(Math.max(0,list.indexOf(value)) + by + list.length) % list.length];
  function clubSelector(c,taken,me) {
    const {all,divisions,list,club} = selector(c);
    if (!club) return '<div class="world-pick-empty">Nenhum clube disponível neste país.</div>';
    const owner = taken.get(club.id), asked = c.joinRequest?.pending && c.joinRequest.clubId === club.id, mine = !!owner?.me || asked;
    const owned = !!owner && !mine;
    const strengths = c.countries.flatMap(code => (lobby.clubs[c.id + ':' + code] || []).map(x => Number(x.strength))).filter(Number.isFinite);
    const strength = Number(club.strength);
    const stars = Number.isFinite(strength) && strengths.length > 1 ? Math.max(1, Math.min(5,Math.round(1+4*strengths.filter(x => x<strength).length/(strengths.length-1)))) : null;
    const ratings = club.ratings || {};
    const color = /^#[0-9a-f]{6}$/i.test(club.color || '') ? club.color : '#2b6360';
    const status = mine ? 'Seu clube' : owned ? 'Ocupado por ' + owner.name : 'Disponível';
    return '<div class="world-selector" aria-label="Seletor de clubes"><div class="world-picker-country">' +
      arrow('online-oc-country-step',-1,'País anterior',c.countries.length<2) + '<div><span>' + esc(flag(lobby.country)) + '</span><b>' + esc(countryName(lobby.country)) + '</b></div>' + arrow('online-oc-country-step',1,'Próximo país',c.countries.length<2) + '</div>' +
      '<div class="world-picker-tile" style="--team-color:' + color + '"><div class="world-picker-status' + (owned ? ' occupied' : '') + '">' + esc(status) + '</div><h3>' + esc(club.name) + '</h3><div class="world-picker-crest">' +
      arrow('online-oc-club-step',-1,'Clube anterior',list.length<2) + '<div class="world-picker-mark">' + crestOf(c,club.id,'huge') + '</div>' + arrow('online-oc-club-step',1,'Próximo clube',list.length<2) + '</div>' +
      (stars ? '<div class="world-picker-stars" aria-label="' + stars + ' de 5 estrelas, força relativa às equipes da carreira">' + Array.from({length:5},(_,i) => '<span class="' + (i<stars?'on':'') + '">★</span>').join('') + '</div>' : '') +
      '<div class="world-picker-ratings">' + (Object.keys(ratings).length ? ['ATA','MEI','DEF'].map(key => '<div><small>' + key + '</small><b>' + (Number.isFinite(ratings[key]) ? ratings[key] : '—') + '</b></div>').join('') : '<div><small>Força geral</small><b>' + (Number.isFinite(strength) ? strength : '—') + '</b></div>') + '</div><small class="world-picker-index">' + (list.indexOf(club)+1) + ' de ' + list.length + '</small></div>' +
      '<div class="world-picker-league">' + arrow('online-oc-division-step',-1,'Divisão anterior',divisions.length<2) + '<div><small>Competição</small><b>' + esc(divisionName(lobby.country,lobby.division)) + '</b></div>' + arrow('online-oc-division-step',1,'Próxima divisão',divisions.length<2) + '</div>' +
      '<div class="world-picker-choice"><label>Ir direto a um clube<select data-online="oc-direct-club">' + list.map(x => '<option value="' + esc(x.id) + '"' + (x.id === club.id ? ' selected' : '') + '>' + esc(x.name) + (taken.has(x.id) && !taken.get(x.id).me ? ' · ocupado' : '') + '</option>').join('') + '</select></label>' + button('Mostrar', 'online-oc-direct', '', 'small') + '</div>' +
      '<div class="world-picker-confirm">' + (asked ? '<span class="ol-ok">Pedido enviado · aguardando o dono</span>' : mine ? '<span class="ol-ok">Clube selecionado</span>' : button((c.status === 'running' ? 'Pedir o ' : 'Assumir ') + esc(club.name),'online-oc-club',club.id,'primary',owned)) + '<small>Use as setas para trocar de clube ou divisão.</small></div></div>';
  }
  function lobbyView() {
    const c = lobby.open, me = c.coaches.find(x => x.me);
    const taken = new Map(c.coaches.filter(x => x.clubId).map(x => [x.clubId, x]));
    const seats = c.coaches.map((x, i) => '<li class="ocw-seat' + (x.clubId ? ' set' : '') + (x.me ? ' me' : '') + '"' + stagger(i) + '>' + face(x.name) + '<span><b>' + esc(x.name) + '</b><small>' + (x.owner ? 'dono · ' : '') + '@' + esc(x.username) + '</small></span>' +
      '<span class="ocw-seat-club">' + (x.clubId ? crestOf(c, x.clubId) + '<em>' + esc(clubName(c, x.clubId)) + '</em>' : '<em class="ol-pendente">escolhendo…</em>') + '</span></li>').join('') +
      (c.maxCoaches > c.coaches.length ? '<li class="ocw-seat vacant"><span class="ocw-face ghost">+</span><span><b>' + (c.maxCoaches - c.coaches.length) + ' vagas livres</b><small>Convide seus amigos</small></span></li>' : '');
    const missing = c.coaches.filter(x => !x.clubId).length;
    const seat = seatOpen(c);
    const pending = seat && c.joinRequest?.pending;
    const actions = seat ? '<span class="ol-hint">' + (pending ? 'Pedido enviado: aguardando o dono da liga aceitar você no ' + esc(clubName(c, c.joinRequest.clubId)) + '. Esta tela avisa quando ele responder.' : 'A temporada já começou: escolha um clube livre e peça ao dono da liga. Aceito, você assume o clube como ele está (tabela, elenco e caixa).') + '</span>' + button(pending ? 'Cancelar pedido' : 'Desistir', 'online-oc-leave', 'me', 'small danger') :
      c.status === 'running' ? button('Jogar', 'online-oc-play', c.id, 'primary') :
      (c.owner ? button('Começar carreira', 'online-oc-start', c.id, 'primary', missing > 0) + (missing ? '<span class="ol-hint">Falta' + (missing > 1 ? 'm ' + missing + ' treinadores escolherem' : ' 1 treinador escolher') + ' o clube.</span>' : '') +
        button('Excluir sala', 'online-oc-delete', c.id, 'small danger') : '<span class="ol-hint">Quem criou a sala começa a carreira.</span>' + button('Sair da sala', 'online-oc-leave', 'me', 'small danger'));
    const ticket = (c.status === 'lobby' || (c.status === 'running' && c.maxCoaches > c.coaches.length)) && c.inviteCode ? '<div class="ocw-ticket"><div class="ocw-ticket-code"><small>Convite</small><b class="ol-code">' + esc(c.inviteCode) + '</b></div><div class="ocw-ticket-share">' +
      '<a class="button primary oc-wa" href="https://wa.me/?text=' + encodeURIComponent('Bora jogar BRASFC online comigo? Entra na minha carreira "' + c.name + '": ' + inviteLink(c.inviteCode)) + '" target="_blank" rel="noopener">Enviar no WhatsApp</a>' +
      button('Copiar link', 'online-oc-copy', inviteLink(c.inviteCode), 'small') + button('Copiar código', 'online-oc-copy', c.inviteCode, 'small') +
      '<small class="ol-hint">Quem abrir o link cai direto nesta sala (se não tiver conta, cria na hora e entra).</small></div></div>' : '';
    return '<section class="ocw oc-lobby"><div class="ocw-hero slim"><div><small class="ocw-kicker">' + (c.status === 'lobby' ? 'Sala de espera' : 'Carreira') + '</small><h2>' + esc(c.name) + '</h2><p>' + esc(modeText(c)) + ' · ' + (c.halfSeconds || 30) + 's por tempo' + ' · ' + esc(c.countries.map(countryName).join(', ')) + '</p></div>' +
      '<div class="ocw-hero-actions">' + button('Voltar', 'online-oc-back', '', 'small') + '</div></div>' + ticket +
      '<h3>Treinadores <small>' + c.coaches.length + '/' + c.maxCoaches + '</small></h3><ul class="ocw-seats">' + seats + '</ul>' +
      (c.status === 'lobby' || seat ? '<h3>' + (seat ? 'Escolha o clube que vai assumir' : me?.clubId ? 'Trocar de clube' : 'Escolha seu clube') + '</h3>' + clubSelector(c,taken,me) : '') +
      '<div class="actions oc-actions">' + actions + '</div>' + (c.owner ? adminPanel(c) : '') + '</section>';
  }
  /* Administração da liga (só o dono): calendário (formato, quantidade de rodadas e horários), duração dos tempos e
     vagas. Tudo num formulário só, salvo de uma vez; o calendário novo vale a partir da próxima rodada marcada. */
  const pad = n => String(n).padStart(2, '0');
  const spread = n => n === 1 ? ['20:00'] : n === 2 ? ['12:00', '20:00'] : n === 3 ? ['12:00', '18:00', '22:00'] : Array.from({ length: n }, (_, i) => { const m = 480 + Math.round(i * 840 / (n - 1)); return pad(Math.floor(m / 60)) + ':' + pad(m % 60); });
  function adminState(c) {
    if (lobby.adm?.id === c.id) return lobby.adm;
    const sc = c.schedule || {}, kind = ['daily', 'sequence', 'marathon'].includes(sc.kind) ? sc.kind : 'daily';
    const per = kind === 'daily' ? Math.max(1, Math.min(30, sc.times?.length || sc.roundsPerDay || 3)) : 3;
    const form = O()._ui.form;
    for (const key of Object.keys(form)) if (key.startsWith('oc-adm-')) delete form[key];
    (kind === 'daily' ? sc.times || spread(per) : []).forEach((t, i) => { form['oc-adm-time-' + i] = t; });
    form['oc-adm-start'] = kind !== 'daily' && sc.times?.[0] || '19:00';
    form['oc-adm-count'] = String(kind === 'sequence' ? sc.roundsPerDay || 10 : 10);
    form['oc-adm-interval'] = String(sc.intervalMinutes || 5);
    lobby.adm = { id: c.id, kind, per };
    return lobby.adm;
  }
  function adminCalendar(adm) {
    const v = name => formVal('oc-adm-' + name, '');
    if (adm.kind === 'daily') {
      const times = Array.from({ length: adm.per }, (_, i) => v('time-' + i) || spread(adm.per)[i]);
      return { body: { scheduleType: 'daily', roundsPerDay: adm.per, times, intervalMinutes: Number(v('interval') || 5) }, text: adm.per + (adm.per === 1 ? ' rodada' : ' rodadas') + ' por dia · ' + times.join(', ') };
    }
    const start = v('start') || '19:00', gap = Number(v('interval') || 5);
    if (adm.kind === 'sequence') { const n = Number(v('count') || 10); return { body: { scheduleType: 'sequence', roundsPerDay: n, times: [start], intervalMinutes: gap }, text: n + ' rodadas seguidas a partir de ' + start + ', uma a cada ' + gap + ' min' }; }
    return { body: { scheduleType: 'marathon', roundsPerDay: 1, times: [start], intervalMinutes: gap }, text: 'Temporada inteira em sequência a partir de ' + start + ', ' + gap + ' min entre rodadas' };
  }
  function adminProblem(adm) {
    const { body } = adminCalendar(adm);
    if (!(body.intervalMinutes >= 1 && body.intervalMinutes <= 60)) return 'A pausa vai de 1 a 60 minutos.';
    if (adm.kind === 'sequence' && !(body.roundsPerDay >= 1 && body.roundsPerDay <= 30)) return 'De 1 a 30 rodadas por sessão.';
    if (body.times.some(x => !/^\d\d:\d\d$/.test(x)) || new Set(body.times).size !== body.times.length) return 'Preencha horários válidos e diferentes.';
    return '';
  }
  function adminPanel(c) {
    const adm = adminState(c), agendado = c.mode === 'agendado';
    const ico = path => '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + path + '</svg>';
    const input = (name, type, label, extra = '') => '<label class="field"><span>' + label + '</span><input type="' + type + '" data-online="oc-adm-' + name + '" value="' + esc(O()._ui.form['oc-adm-' + name] || '') + '"' + extra + '></label>';
    let calendar;
    if (agendado) {
      const kinds = [['daily', 'Rotina diária', 'Horários fixos todo dia'], ['sequence', 'Sessão', 'Rodadas seguidas num horário'], ['marathon', 'Maratona', 'Temporada inteira em sequência']]
        .map(([k, t, d]) => '<button type="button" class="oc-adm-kind' + (adm.kind === k ? ' on' : '') + '" data-action="online-oc-adm-kind" data-value="' + k + '" aria-pressed="' + (adm.kind === k) + '"><b>' + t + '</b><small>' + d + '</small></button>').join('');
      const per = '<label class="field"><span>Rodadas por dia</span><select data-input="oc-adm-perday" data-online="oc-adm-perday">' + PER_DAY.map(n => '<option value="' + n + '"' + (adm.per === n ? ' selected' : '') + '>' + n + (n === 1 ? ' rodada' : ' rodadas') + '</option>').join('') + '</select></label>';
      const times = adm.kind === 'daily' ? '<div class="oc-adm-times">' + Array.from({ length: adm.per }, (_, i) => '<label class="oc-adm-time"><small>' + (i + 1) + 'ª</small><input type="time" data-online="oc-adm-time-' + i + '" value="' + esc(O()._ui.form['oc-adm-time-' + i] || spread(adm.per)[i]) + '"></label>').join('') + '</div>' : '';
      const fields = adm.kind === 'daily' ? '<div class="oc-adm-row">' + per + input('interval', 'number', 'Pausa mínima (min)', ' min="1" max="60"') + '</div>' + times
        : '<div class="oc-adm-row">' + input('start', 'time', 'Começa às') + (adm.kind === 'sequence' ? input('count', 'number', 'Rodadas por sessão', ' min="1" max="30"') : '') + input('interval', 'number', adm.kind === 'sequence' ? 'Uma a cada (min)' : 'Pausa entre rodadas (min)', ' min="1" max="60"') + '</div>';
      calendar = '<div class="oc-adm-kinds" role="group" aria-label="Formato do calendário">' + kinds + '</div>' + fields +
        '<p class="oc-adm-now"><b>Hoje:</b> ' + esc(modeText(c).replace(/^Agendado · /, '')) + '</p><p class="oc-adm-note">Horário de Brasília. O calendário novo vale a partir da próxima rodada; uma rodada em andamento termina normalmente.</p>';
    } else calendar = '<p class="oc-adm-note">Liga no modo Clássico: a rodada começa quando todos confirmam o time, sem horário marcado.</p>';
    const dur = '<div class="oc-adm-seg" role="group" aria-label="Duração de cada tempo">' + DURATION.map(n => '<button type="button" class="' + (Number(formVal('oc-adm-duration', c.halfSeconds || 30)) === n ? 'on' : '') + '" data-action="online-oc-adm-dur" data-value="' + n + '">' + n + 's</button>').join('') + '</div><input type="hidden" data-online="oc-adm-duration" value="' + esc(formVal('oc-adm-duration', c.halfSeconds || 30)) + '">';
    return '<section class="oc-admin" aria-label="Administração da liga"><header><span class="oc-adm-badge">' + ico('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>') + '</span><div><small>Somente você vê isto</small><h3>Administração da liga</h3></div></header>' +
      '<div class="oc-adm-grid"><article class="oc-adm-card wide"><h4>' + ico('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>') + ' Calendário das rodadas</h4>' + calendar + '</article>' +
      '<article class="oc-adm-card"><h4>' + ico('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>') + ' Duração de cada tempo</h4>' + dur + '<p class="oc-adm-note">Mais 15 segundos de intervalo entre os tempos.</p></article>' +
      '<article class="oc-adm-card"><h4>' + ico('<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>') + ' Vagas de treinadores</h4>' + maxField('oc-admin-max', c) + '</article></div>' +
      '<footer>' + (agendado ? '<span class="oc-adm-preview">' + esc(adminCalendar(adm).text) + '</span>' : '<span></span>') + button('Salvar configurações', 'online-oc-admin-save', c.id, 'primary') + '</footer></section>';
  }
  // Exclusão: o dono confirma digitando o nome. Apaga a liga para todos os treinadores, sem volta.
  function deleteView() {
    const c = lobby.careers.find(x => x.id === lobby.deleting);
    if (!c) { lobby.deleting = null; return ''; }
    const typed = O()._ui.form['oc-delete-name'] || '';
    const others = c.coaches.filter(x => !x.me).length;
    return '<section class="ocw oc-delete"><div class="ocw-hero slim"><div><small class="ocw-kicker">Excluir liga</small><h2>' + esc(c.name) + '</h2></div><div class="ocw-hero-actions">' + button('Cancelar', 'online-oc-delete-cancel', '', 'small') + '</div></div>' +
      '<form class="ol-form ocw-form oc-delete-form" onsubmit="return false"><div class="ocw-danger" role="alert"><b>Esta ação não tem volta.</b><p>A liga some para ' + (others ? 'você e mais ' + others + (others === 1 ? ' treinador' : ' treinadores') : 'você') + ', com ' + (c.status === 'running' ? 'a temporada, o elenco, o calendário e todo o progresso' : 'a sala e as escolhas de clube') + '. A sua conta e as outras ligas não mudam.</p></div>' +
      '<label class="field"><span>Digite <b>' + esc(c.name) + '</b> para confirmar</span><input data-online="oc-delete-name" data-input="oc-delete-name" autocomplete="off" maxlength="40" value="' + esc(typed) + '"></label>' +
      '<div class="ocw-step-nav">' + button('Cancelar', 'online-oc-delete-cancel', '', '') + button('Excluir para sempre', 'online-oc-delete-go', c.id, 'danger') + '</div></form></section>';
  }
  function section(page) {
    style();
    if (lobby.deleting) { const view = deleteView(); if (view) return view; }
    if (!lobby.loaded) return '<div class="group"><div class="group-head"><h2>Carreiras online</h2></div><p class="empty">Carregando…</p></div>';
    return lobby.view === 'lobby' && lobby.open ? lobbyView() : page === 'join' ? joinView() : page === 'new' || lobby.view === 'new' ? createView() : globalThis.BrasfcOnlineHub ? globalThis.BrasfcOnlineHub.page() : listView();
  }

  function show(page) {
    closeLobby();
    if (page === 'new') lobby.view = 'new';
  }
  function reset() {
    closeLobby(); lobby.careers = []; lobby.clubs = {}; lobby.loaded = false;
    lobby.picks = new Set(['BRA']); lobby.mode = 'agendado'; lobby.scheduleType = 'daily'; lobby.perDay = 3;
  }
  // ---------- ações ----------
  async function act(action, data) {
    switch (action) {
      case 'online-oc-new': O()._ui.page = 'new'; lobby.view = 'new'; lobby.step = 0; rerender(); return true;
      case 'online-oc-step': { if (typeof document !== 'undefined') keep(); const to = Math.max(0, Math.min(STEPS.length - 1, Number(data) || 0)); const cur = lobby.step || 0;
        // Avançar só com a etapa atual válida; voltar é livre.
        if (to > cur) { const bad = stepProblem(STEPS[cur][0]); if (bad) { app?.announce?.(bad); O().rerender(); return true; } }
        lobby.step = to; O().rerender(); toTop(); return true; }
      case 'online-oc-back': O()._ui.page = 'leagues'; closeLobby(); rerender(); return true;
      case 'online-oc-delete': lobby.deleting = data; O()._ui.form['oc-delete-name'] = ''; O().rerender(); toTop(); return true;
      case 'online-oc-panel': { const el = typeof document !== 'undefined' && document.getElementById('og-league-' + data); el?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }); return true; }
      case 'online-oc-join-ok': case 'online-oc-join-no': {
        const [id, accountId] = String(data).split('|'), accept = action === 'online-oc-join-ok';
        const c = lobby.careers.find(x => x.id === id), r = c?.live?.joinRequests?.find(x => x.accountId === accountId);
        await busy(accept ? 'Aceitando treinador…' : 'Recusando pedido…', async () => {
          try { await decideJoin(id, accountId, accept); app?.announce?.(accept ? (r?.name || 'O treinador') + ' entrou na liga e joga a partir da próxima rodada.' : 'Pedido de ' + (r?.name || 'treinador') + ' recusado.'); }
          catch (error) { app?.announce?.(error?.message || 'Não foi possível responder ao pedido.', true); }
          await refresh();
        });
        rerender(); return true; }
      case 'online-oc-delete-cancel': lobby.deleting = null; O().rerender(); return true;
      case 'online-oc-delete-go': {
        const c = lobby.careers.find(x => x.id === data);
        const typed = formVal('oc-delete-name');
        if (!c) { lobby.deleting = null; O().rerender(); return true; }
        if (typed.trim().toLowerCase() !== c.name.trim().toLowerCase()) { app?.announce?.('Digite o nome da liga exatamente como aparece para confirmar.'); return true; }
        await busy('Excluindo liga…', async () => {
          await call('POST', `/v1/careers/${c.id}/delete`, { body: { confirm: typed } });
          lobby.deleting = null; closeLobby(); O()._ui.page = 'leagues';
          lobby.careers = lobby.careers.filter(x => x.id !== c.id);
          app?.forget?.(c.id);
          await refresh();
          app?.announce?.('Liga "' + c.name + '" excluída.');
        });
        return true; }
      case 'online-oc-country': if (lobby.picks.has(data)) lobby.picks.delete(data); else if (lobby.picks.size < 8) lobby.picks.add(data); else app?.announce?.('No máximo 8 países por carreira.'); rerender(); return true;
      case 'online-oc-mode': lobby.mode = data; rerender(); return true;
      case 'online-oc-format': lobby.scheduleType = data; rerender(); return true;
      case 'online-oc-perday': keep(); lobby.perDay = Math.max(1,Math.min(30,Number(data)||1)); for (let i=0;i<30;i++) delete O()._ui.form['oc-time-'+i]; O().rerender(); return true;
      case 'online-oc-max': lobby.max = Number(data); rerender(); return true;
      case 'online-oc-country-step': {
        if (!lobby.open) return true;
        lobby.country = cycle(lobby.open.countries, lobby.country, Number(data)); lobby.division = null; lobby.clubId = null; rerender(); await clubsOf(lobby.open,lobby.country); rerender(); return true;
      }
      case 'online-oc-division-step': {
        const p = selector(lobby.open); if (p.divisions.length) lobby.division = cycle(p.divisions,lobby.division,Number(data));
        lobby.clubId = null; rerender(); return true;
      }
      case 'online-oc-club-step': {
        const p = selector(lobby.open); if (p.list.length) lobby.clubId = cycle(p.list.map(x=>x.id),lobby.clubId,Number(data));
        rerender(); return true;
      }
      case 'online-oc-direct': { const id = field('oc-direct-club')?.value; if (selector(lobby.open).list.some(x=>x.id===id)) lobby.clubId=id; rerender(); return true; }
      case 'online-oc-create': { if (typeof document !== 'undefined') keep(); const body = { name: formVal('oc-name'), coachName: formVal('oc-coach'), countries: [...lobby.picks], mode: lobby.mode, halfSeconds: Number(formVal('oc-half-seconds', 45) || 45), roundsPerDay: lobby.scheduleType === 'sequence' ? Number(formVal('oc-sequence-count', '10')) : lobby.perDay, maxCoaches: lobby.max };
        if (lobby.mode === 'agendado') Object.assign(body, { scheduleType: lobby.scheduleType, intervalMinutes: Number(formVal('oc-interval', '5')), times: Array.from({length: lobby.scheduleType === 'daily' ? lobby.perDay : 1}, (_,i) => lobby.scheduleType === 'daily' ? formVal('oc-time-' + i, defaultTimes()[i]) : formVal('oc-start-time', '19:00')) });
        await busy('Criando carreira…', async () => {
        const made = (await call('POST', '/v1/careers', { body })).data;
        O()._ui.page = 'leagues'; lobby.careers = [made,...lobby.careers.filter(c=>c.id!==made.id)]; await openLobby(made.id); toTop();
        app?.announce?.('Carreira criada. Mande o link do convite (WhatsApp) para os seus amigos.');
      }); return true; }
      case 'online-oc-join': { const body = { code: field('oc-code')?.value, coachName: field('oc-coach')?.value };
        await busy('Entrando…', async () => {
        const made = (await call('POST', '/v1/careers/join', { body })).data;
        O()._ui.page = 'leagues'; lobby.careers = [made,...lobby.careers.filter(c=>c.id!==made.id)];
        if (made.status === 'running' && made.coaches.find(x => x.me)?.clubId) app?.announce?.('Você já faz parte desta carreira.');
        else { await openLobby(made.id); if (made.status === 'running') app?.announce?.('A liga já começou: escolha um clube livre e peça ao dono para assumir.'); }
      }); return true; }
      case 'online-oc-lobby': await busy('Abrindo lobby…', () => openLobby(data)); toTop(); return true;
      case 'online-oc-club': await busy('Escolhendo clube…', async () => {
        const was = lobby.open;
        lobby.open = (await call('PUT', `/v1/careers/${lobby.open.id}/club`, { body: { clubId: data } })).data;
        lobby.careers = lobby.careers.map(c => c.id === lobby.open.id ? lobby.open : c);
        if (was.status === 'running') app?.announce?.('Pedido enviado ao dono da liga para assumir o ' + clubName(lobby.open, data) + '. Você entra assim que ele aceitar.');
      }); return true;
      case 'online-oc-copy': { const what = data.startsWith('http') ? 'Link' : 'Código'; try { await navigator.clipboard.writeText(data); app?.announce?.(what + ' copiado.'); } catch { app?.announce?.('Copie: ' + data); } return true; }
      case 'online-oc-leave': await busy('Saindo…', async () => { await call('DELETE', `/v1/careers/${lobby.open.id}/members/${data}`); closeLobby(); await refresh(); }); return true;
      case 'online-oc-start': await busy('Montando a carreira no servidor…', async () => { const started=(await call('POST', `/v1/careers/${data}/start`)).data; lobby.careers=[started,...lobby.careers.filter(c=>c.id!==data)]; await app?.play?.(data); }); return true;
      case 'online-oc-adm-kind': keep(); if (lobby.adm) lobby.adm.kind = data; O().rerender(); return true;
      case 'online-oc-adm-perday': keep(); if (lobby.adm) { lobby.adm.per = Math.max(1, Math.min(30, Number(data) || 1)); const t = spread(lobby.adm.per); for (let i = 0; i < 30; i++) { if (i < t.length) O()._ui.form['oc-adm-time-' + i] = t[i]; else delete O()._ui.form['oc-adm-time-' + i]; } } O().rerender(); return true;
      case 'online-oc-adm-dur': keep(); O()._ui.form['oc-adm-duration'] = String(data); { const el = field('oc-adm-duration'); if (el) el.value = String(data); } O().rerender(); return true;
      case 'online-oc-admin-save': {
        keep();
        const c = lobby.open, adm = lobby.adm;
        if (!c || !adm) return true;
        const problem = c.mode === 'agendado' ? adminProblem(adm) : '';
        if (problem) { app?.announce?.(problem, true); return true; }
        const body = { halfSeconds: Number(formVal('oc-adm-duration', c.halfSeconds || 30)), maxCoaches: Number(field('oc-admin-max')?.value || c.maxCoaches), ...(c.mode === 'agendado' ? adminCalendar(adm).body : {}) };
        await busy('Salvando configurações…', async () => { lobby.open = await call('PUT', `/v1/careers/${data}/settings`, { body }).then(r => r.data); });
        lobby.adm = null; lobby.careers = lobby.careers.map(x => x.id === lobby.open?.id ? lobby.open : x);
        app?.announce?.('Configurações da liga salvas.' + (c.mode === 'agendado' ? ' O calendário novo vale a partir da próxima rodada.' : ''));
        return true;
      }
      case 'online-oc-maxsave': { const max = Number(field('oc-admin-max')?.value); await busy('Salvando limite…', async () => { lobby.open = await call('PUT', `/v1/careers/${data}/settings`, { body: { maxCoaches: max } }).then(r => r.data); }); app?.announce?.('Limite da liga: ' + max + ' treinadores.'); return true; }
      case 'online-oc-duration': { const duration = Number(field('oc-admin-duration')?.value); await busy('Salvando duração…', async () => { lobby.open = await settings(data,duration); }); return true; }
      case 'online-oc-play': closeLobby(); await busy('Entrando na liga…', () => app?.play?.(data)); return true;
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
  // Escudos e uniformes da carreira: ficam fora do estado (ver server/src/media.js). Baixados uma vez por carreira e
  // guardados no aparelho (IndexedDB); nas próximas entradas saem do disco sem rede.
  const MEDIA_DB = 'brasfc-online-midia';
  const mediaStore = mode => new Promise(resolve => {
    try {
      if (!globalThis.indexedDB) return resolve(null);
      const req = indexedDB.open(MEDIA_DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore('m');
      req.onsuccess = () => resolve(req.result.transaction('m', mode).objectStore('m'));
      req.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
  const idb = (store, op) => new Promise(resolve => { if (!store) return resolve(null); const r = op(store); r.onsuccess = () => resolve(r.result ?? null); r.onerror = () => resolve(null); });
  const mediaMemo = new Map();
  async function media(id) {
    if (mediaMemo.has(id)) return mediaMemo.get(id);
    const task = (async () => {
      const cached = await idb(await mediaStore('readonly'), store => store.get(id));
      if (cached && typeof cached === 'object') return cached;
      const res = await call('GET', `/v1/careers/${id}/media`, { response: true });
      if (!res.ok) throw Error('Não foi possível baixar os escudos.');
      const value = JSON.parse(await O().gunzip(res.body));
      if (Object.keys(value).length) idb(await mediaStore('readwrite'), store => store.put(value, id));
      return value;
    })();
    mediaMemo.set(id, task);
    task.catch(() => mediaMemo.delete(id));
    return task;
  }
  // Escudos por país (pacote pequeno, guardado no aparelho): sala de espera, lista de ligas e entrada na liga.
  const crestPacks = new Map(), crestsLoaded = new Map();
  const crestKey = (career, code) => (career.catalogVersion || career.catalog_version || '') + ':' + code;
  function crestPack(career, code) {
    const key = crestKey(career, code);
    if (!crestPacks.has(key)) {
      const task = (async () => {
        const store = 'escudos:' + key;
        const cached = await idb(await mediaStore('readonly'), db => db.get(store));
        let map = cached && typeof cached === 'object' ? cached : null;
        if (!map) {
          const res = await call('GET', `/v1/careers/${career.id}/crests?country=${encodeURIComponent(code)}`, { response: true });
          if (!res.ok) throw Error('Não foi possível baixar os escudos.');
          map = JSON.parse(await O().gunzip(res.body));
          if (Object.keys(map).length) idb(await mediaStore('readwrite'), db => db.put(map, store));
        }
        crestsLoaded.set(key, map);
        return map;
      })();
      crestPacks.set(key, task);
      task.catch(() => crestPacks.delete(key));
    }
    return crestPacks.get(key);
  }
  // Todos os escudos dos países de uma carreira (por id da carreira), para a liga abrir já com escudos.
  async function crestsFor(id) {
    const career = lobby.careers.find(c => c.id === id) || (lobby.open?.id === id ? lobby.open : null);
    if (!career?.countries?.length) return {};
    const maps = await Promise.all(career.countries.map(code => crestPack(career, code).catch(() => ({}))));
    return Object.assign({}, ...maps);
  }
  const settings = (id, halfSeconds) => call('PUT', `/v1/careers/${id}/settings`, { body: {halfSeconds} }).then(r => r.data);
  const summary = id => call('GET', `/v1/careers/${id}/summary`).then(r => r.data);
  const commands = (id, list, baseVersion) => call('POST', `/v1/careers/${id}/commands`, { body: { commands: list, baseVersion } }).then(r => r.data);
  const ready = (id, on) => call('POST', `/v1/careers/${id}/ready`, { body: { ready: on } }).then(r => r.data);
  const decideJoin = (id, accountId, accept) => call('POST', `/v1/careers/${id}/join-requests`, { body: { accountId, accept } }).then(r => r.data);
  const playNow = (id, accept, targetAt) => call('POST', `/v1/careers/${id}/play-now`, { body: { accept, targetAt } }).then(r => r.data);
  const endSeason = id => call('POST', `/v1/careers/${id}/end-season`, { body: {} }).then(r => r.data);
  const offers = (id, body) => call('POST', `/v1/careers/${id}/offers`, { body }).then(r => r.data);
  async function sha256(text) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  // WebSocket com bilhete de uso único; reconecta sozinho (com espera crescente) enquanto a carreira estiver aberta.
  function connect(id, onEvent) {
    let socket = null, closed = false, wait = 1000, ping = null, seq = 0, latency = null, watching = false;
    const watch = () => {
      if (socket?.readyState === 1) socket.send(JSON.stringify({ t: 'watch', active: watching && (typeof document === 'undefined' || !document.hidden) }));
    };
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', watch);
    const waiting = new Map(); // ações da rodada ao vivo esperando a confirmação do servidor
    const open = async () => {
      if (closed) return;
      try {
        const { data } = await call('POST', `/v1/careers/${id}/ws-ticket`);
        socket = new WebSocket(O().api.replace(/^http/, 'ws') + `/v1/careers/${id}/ws?ticket=${encodeURIComponent(data.ticket)}`);
        socket.onopen = () => { wait = 1000; watch(); onEvent({ type: 'socket', online: true }); };
        socket.onmessage = event => {
          if (event.data === 'pong') { if (pingAt) { latency = Math.round(performance.now() - pingAt); onEvent({ type: 'latency', ms: latency }); } return; }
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
    let pingAt = 0;
    ping = setInterval(() => { if (socket?.readyState === 1) { pingAt = performance.now(); socket.send('ping'); watch(); } }, 10000);
    return {
      setWatching(value) { watching = !!value; watch(); },
      close() { closed = true; clearInterval(ping); if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', watch); try { socket?.close(); } catch { /* já fechado */ } },
      // Ação da rodada ao vivo (decisão, voto, pausa): resolve com a resposta do servidor ({ ok, error, d }).
      ask(message) {
        if (socket?.readyState !== 1) return Promise.resolve({ ok: false, error: 'Sem conexão com o servidor agora.' });
        const id = ++seq;
        return new Promise(resolve => {
          const started = performance.now();
          const timer = setTimeout(() => { waiting.delete(id); resolve({ ok: false, error: 'O servidor não respondeu a tempo.' }); }, 8000);
          waiting.set(id, data => { clearTimeout(timer); latency = Math.round(performance.now() - started); onEvent({ type: 'latency', ms: latency }); resolve(data); });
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
.oc-admin{margin-top:18px;border:1px solid color-mix(in srgb,var(--accent,#c5fb79) 28%,#2a3a46);border-radius:18px;background:linear-gradient(160deg,#10222c,#0b171e 70%);padding:18px;display:grid;gap:14px}
.oc-admin>header{display:flex;align-items:center;gap:12px}.oc-admin>header h3{margin:0!important;font-size:1.15rem}.oc-admin>header small{color:var(--world-muted,#93a3b3);font-size:.75rem;text-transform:uppercase;letter-spacing:.06em}
.oc-adm-badge{display:grid;place-items:center;width:40px;height:40px;border-radius:12px;background:color-mix(in srgb,var(--accent,#c5fb79) 16%,transparent);color:var(--accent,#c5fb79);flex:none}
.oc-adm-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}.oc-adm-card{display:grid;align-content:start;gap:10px;min-width:0;padding:14px;border-radius:14px;background:#0a1820;border:1px solid #23363f}.oc-adm-card.wide{grid-column:1/-1}
.oc-adm-card h4{display:flex;align-items:center;gap:8px;margin:0;font-size:.95rem;color:var(--world-ink,#eef3f6)}.oc-adm-card h4 svg{color:var(--accent,#c5fb79)}
.oc-adm-card .field{display:grid;gap:5px;margin:0;min-width:0}.oc-adm-card .field>span{font-size:.8rem;color:var(--world-muted,#93a3b3)}.oc-adm-card .field small{color:var(--world-muted,#93a3b3)}
.oc-adm-card input,.oc-adm-card select{box-sizing:border-box;width:100%;min-width:0;min-height:44px}
.oc-adm-kinds{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.oc-adm-kind{display:grid;gap:2px;text-align:left;padding:10px 12px;border-radius:12px;border:1px solid #2c414c;background:#10222c;color:inherit;font:inherit;cursor:pointer;min-height:44px}
.oc-adm-kind small{color:var(--world-muted,#93a3b3);font-size:.75rem;line-height:1.3}.oc-adm-kind.on{border-color:var(--accent,#c5fb79);box-shadow:0 0 0 1px var(--accent,#c5fb79) inset;background:color-mix(in srgb,var(--accent,#c5fb79) 10%,#10222c)}.oc-adm-kind.on b{color:var(--accent,#c5fb79)}
.oc-adm-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
.oc-adm-times{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:8px}.oc-adm-time{display:flex;align-items:center;gap:6px;padding:4px 4px 4px 10px;border-radius:10px;background:#10222c;border:1px solid #23363f}.oc-adm-time small{color:var(--world-muted,#93a3b3);font-weight:700;min-width:22px}.oc-adm-time input{border:0!important;background:transparent!important;padding:6px!important}
.oc-adm-seg{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;padding:4px;border-radius:12px;background:#10222c;border:1px solid #23363f}.oc-adm-seg button{min-height:40px;border:0;border-radius:9px;background:transparent;color:inherit;font:inherit;font-weight:700;cursor:pointer}.oc-adm-seg button.on{background:var(--accent,#c5fb79);color:#172b18}
.oc-adm-now,.oc-adm-note{margin:0;font-size:.82rem;color:var(--world-muted,#93a3b3);line-height:1.4}.oc-adm-now b{color:var(--world-ink,#eef3f6)}
.oc-admin>footer{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding-top:12px;border-top:1px solid #23363f}.oc-adm-preview{font-size:.85rem;color:var(--accent,#c5fb79);min-width:0;flex:1 1 240px}.oc-admin>footer .button{min-width:200px}
@media (max-width:700px){.oc-adm-grid{grid-template-columns:1fr}.oc-adm-kinds{grid-template-columns:1fr}.oc-admin{padding:14px}.oc-admin>footer .button{flex:1 1 100%}}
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

  // Central Online (online-hub.js) desenha a partir destes dados e ganchos.
  const hub = () => ({ lobby, countryName, clubInfo, modeText, face, crest: (id, info, size) => app?.crest ? app.crest(id, info, size) : '', crestOf, now: () => Date.now() + (lobby.clock || 0), money: n => app?.money ? app.money(n) : String(n) });
  // Só o que já está no aparelho (a Central nunca baixa os 4 MB de escudos de uma carreira que não foi aberta).
  const cachedMedia = async id => mediaMemo.has(id) ? mediaMemo.get(id).catch(() => null) : idb(await mediaStore('readonly'), store => store.get(id));
  return { hub, cachedMedia, crestsFor, section, show, reset, act, refresh: () => refresh().then(rerender), refreshQuiet: refresh, setApp: hooks => { app = hooks; style(); }, download, media, summary, settings, commands, ready, playNow, endSeason, decideJoin, offers, connect, sha256, hasInvite: () => !!pendingInvite(), inviteLink };
})();
