/* BRASFC V2 · World Online: conta e save na nuvem.
 * Conversa com a API do BRASFC World (Cloudflare). Guarda só os tokens da sessão deste aparelho: a senha nunca fica
 * salva e nunca vai para outro lugar além do servidor. O save viaja comprimido (gzip) e o servidor confere o formato
 * com o mesmo validador do jogo; cada envio diz em qual versão se baseou, então um aparelho não apaga o progresso
 * enviado por outro sem o jogador escolher. */
globalThis.BrasfcOnline = (() => {
  const API = (globalThis.BRASFC_ONLINE_API || 'https://brasfc-world.andre-marciliodev-939.workers.dev').replace(/\/$/, '');
  const KEY = 'brasfc-online:sessao', LINKS = 'brasfc-online:nuvem';
  const esc = text => String(text ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const read = key => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } };
  const write = (key, value) => { try { value == null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(value)); } catch { /* sem armazenamento */ } };
  const platform = () => globalThis.BRASFCAndroid ? 'android' : globalThis.BRASFC_WEB ? 'web' : (/Android/i.test(navigator.userAgent) ? 'android' : /Windows/i.test(navigator.userAgent) ? 'windows' : 'web');
  const deviceName = () => ({ android: 'Celular Android', windows: 'Computador Windows', web: /iPhone|iPad/i.test(navigator.userAgent) ? 'iPhone / iPad (navegador)' : 'Navegador' })[platform()];
  const device = () => ({ platform: platform(), name: deviceName() });
  const when = t => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
  const size = n => n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';

  let session = read(KEY), hooks = null, refreshing = null;
  const ui = { form: {}, tab: 'entrar', busy: '', me: null, cloud: [], limits: null, devices: [], recovery: '', conflict: null, loaded: false, offline: false, confirmDelete: false, page: 'leagues', latency: null, pending: 0 };

  // ---------- API ----------
  function saveSession(data) {
    session = data ? { accessToken: data.accessToken, refreshToken: data.refreshToken, accountId: data.accountId, expiresAt: Date.now() + (data.expiresIn - 60) * 1000 } : null;
    write(KEY, session);
    if (!session) write('brasfc-online:perfil', null);
  }
  async function raw(method, path, { body, binary, headers = {}, auth = true } = {}) {
    const h = { ...headers };
    if (auth && session) h.Authorization = 'Bearer ' + session.accessToken;
    if (body !== undefined && !binary) h['Content-Type'] = 'application/json';
    let res;
    try { res = await fetch(API + path, { method, headers: h, body: binary ?? (body === undefined ? undefined : JSON.stringify(body)) }); }
    catch { ui.offline = true; throw Error('Sem conexão com o servidor online. Confira a internet e tente de novo.'); }
    ui.offline = false;
    return res;
  }
  async function refresh() {
    if (!session?.refreshToken) throw Error('Entre na sua conta de novo.');
    refreshing ||= (async () => {
      const res = await raw('POST', '/v1/auth/refresh', { body: { refreshToken: session.refreshToken }, auth: false });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { saveSession(null); ui.me = null; throw Error(data.message || 'Sua sessão terminou. Entre de novo.'); }
      saveSession(data);
    })().finally(() => { refreshing = null; });
    return refreshing;
  }
  // Chamada autenticada: renova o token de acesso sozinho quando ele vence.
  async function call(method, path, options = {}) {
    if (options.auth !== false && session && Date.now() > session.expiresAt) await refresh();
    const started = performance.now();
    let res = await raw(method, path, options);
    if (res.status === 401 && options.auth !== false && session) {
      const data = await res.clone().json().catch(() => ({}));
      if (data.error === 'token_expired' || data.error === 'unauthenticated') { await refresh(); res = await raw(method, path, options); }
    }
    if (options.response) return res;
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && options.auth !== false) { saveSession(null); ui.me = null; }
    if (!res.ok && !options.allow?.includes(res.status)) throw Object.assign(Error(data.message || 'O servidor recusou o pedido.'), { code: data.error || '', status: res.status });
    if (/\/careers(?:\/|$)/.test(path)) ui.latency = Math.round(performance.now() - started);
    return { status: res.status, data };
  }

  // ---------- compressão do save ----------
  async function gzip(text) {
    if (typeof CompressionStream !== 'function') throw Error('Este aparelho não consegue comprimir o save. Atualize o navegador ou o sistema.');
    return new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
  }
  async function gunzip(stream) {
    if (typeof DecompressionStream !== 'function') throw Error('Este aparelho não consegue abrir saves da nuvem. Atualize o navegador ou o sistema.');
    return new Response(stream.pipeThrough(new DecompressionStream('gzip'))).text();
  }

  // Ligação entre a carreira deste aparelho e a da nuvem: { idLocal: { slot, version, revision } } por conta.
  const links = () => (read(LINKS) || {})[session?.accountId] || {};
  function link(localId, value) {
    const all = read(LINKS) || {};
    const mine = all[session.accountId] ||= {};
    if (value) mine[localId] = value; else delete mine[localId];
    write(LINKS, all);
  }

  // ---------- estado ----------
  async function load() {
    if (!session) { ui.loaded = true; return; }
    try {
      const [me, cloud, devs] = await Promise.all([call('GET', '/v1/me'), call('GET', '/v1/saves'), call('GET', '/v1/auth/devices')]);
      ui.me = me.data; write('brasfc-online:perfil', me.data ? { displayName: me.data.displayName, username: me.data.username } : null); ui.cloud = cloud.data.saves; ui.limits = cloud.data.limits; ui.devices = devs.data.devices;
    } catch (error) { if (!ui.offline) throw error; }
    finally { ui.loaded = true; }
  }
  const rerender = () => hooks?.rerender?.();
  // O que a pessoa digitou sobrevive ao redesenho da tela (um erro do servidor não apaga o formulário).
  function snapshot() {
    if (typeof document === 'undefined') return;
    for (const el of document.querySelectorAll('[data-online]')) if ('value' in el && el.dataset.online !== 'recovery-code') ui.form[el.dataset.online] = el.value;
  }
  const forget = (...names) => { for (const n of names) delete ui.form[n]; };
  async function busy(label, task) {
    snapshot();
    ui.busy = label; rerender();
    try { return await task(); } finally { ui.busy = ''; rerender(); }
  }
  const field = name => document.querySelector('[data-online="' + name + '"]');
  const value = name => field(name)?.value ?? '';

  // ---------- telas ----------
  const button = (title, action, data = '', style = '', off = false) =>
    '<button type="button" class="button ' + style + '" data-umx-press data-action="' + action + '" data-value="' + esc(data) + '"' + (off || ui.busy ? ' disabled' : '') + '>' + title + '</button>';
  const input = (label, name, attrs = '') => '<label class="field">' + label + '<input data-online="' + name + '" ' +
    (ui.form[name] !== undefined && !/\bvalue=/.test(attrs) ? 'value="' + esc(ui.form[name]) + '" ' : '') + attrs + '></label>';
  const RULES = 'Mínimo de 8 caracteres, com letra maiúscula, número e caractere especial.';

  function signedOut() {
    const tabs = [['entrar', 'Entrar'], ['criar', 'Criar conta'], ['recuperar', 'Esqueci a senha']];
    const forms = {
      entrar: input('Nome de usuário', 'user', 'autocomplete="username" autocapitalize="none" maxlength="20"') +
        input('Senha', 'pass', 'type="password" autocomplete="current-password" maxlength="128"') + button('Entrar', 'online-login', '', 'primary'),
      criar: input('Nome de usuário', 'user', 'autocomplete="username" autocapitalize="none" maxlength="20" placeholder="letras minúsculas, números e _"') +
        input('Nome de exibição', 'name', 'maxlength="32" placeholder="Como os outros treinadores vão te ver"') +
        input('Senha', 'pass', 'type="password" autocomplete="new-password" maxlength="128"') +
        input('Repita a senha', 'pass2', 'type="password" autocomplete="new-password" maxlength="128"') +
        '<p class="ol-hint">' + RULES + '</p>' + button('Criar conta', 'online-register', '', 'primary'),
      recuperar: '<p class="ol-hint">Use o código de recuperação que apareceu quando você criou a conta.</p>' +
        input('Nome de usuário', 'user', 'autocomplete="username" autocapitalize="none" maxlength="20"') +
        input('Código de recuperação', 'code', 'autocapitalize="characters" maxlength="24" placeholder="XXXX-XXXX-XXXX-XXXX"') +
        input('Nova senha', 'pass', 'type="password" autocomplete="new-password" maxlength="128"') +
        '<p class="ol-hint">' + RULES + '</p>' + button('Trocar a senha e entrar', 'online-recover', '', 'primary'),
    };
    return '<div class="group ol-auth"><div class="ol-tabs" role="tablist">' + tabs.map(([id, label]) =>
      '<button type="button" role="tab" class="ol-tab' + (ui.tab === id ? ' on' : '') + '" data-action="online-tab" data-value="' + id + '">' + label + '</button>').join('') + '</div>' +
      '<form class="ol-form" data-online-form onsubmit="return false">' + forms[ui.tab] + '</form>' +
      '<p class="ol-note">Sua conta dá acesso às ligas online e aos saves na nuvem.</p></div>';
  }

  function recoveryBox() {
    return '<div class="group ol-recovery"><h2>Guarde seu código de recuperação</h2>' +
      '<p>Se você esquecer a senha, este código é a <b>única</b> forma de recuperar a conta. Ele não aparece de novo.</p>' +
      '<div class="ol-code" data-online="recovery-code">' + esc(ui.recovery) + '</div>' +
      '<div class="actions">' + button('Copiar código', 'online-copy-code', '', 'small') + button('Já guardei', 'online-recovery-ok', '', 'primary') + '</div></div>';
  }

  function cloudSection() {
    const local = hooks?.localSaves?.() || [], map = links();
    const byslot = new Map(ui.cloud.map(s => [s.slot, s]));
    const localRows = local.map(save => {
      const l = map[save.id], remote = l && byslot.get(l.slot);
      const status = !l || !remote ? ['nunca', 'Só neste aparelho']
        : remote.version !== l.version ? ['conflito', 'A nuvem tem outra versão']
        : save.revision !== l.revision ? ['pendente', 'Alterações não enviadas'] : ['ok', 'Igual à nuvem'];
      const act = status[0] === 'ok' ? '' : button(status[0] === 'nunca' ? 'Enviar para a nuvem' : 'Enviar alterações', 'online-upload', save.id, 'small primary');
      return '<div class="save-row"><div><b>' + esc(save.label) + '</b><small>Temporada ' + save.year + ' · Semana ' + save.week +
        ' · <span class="ol-st ol-' + status[0] + '">' + status[1] + '</span></small></div><div class="actions">' + act + '</div></div>';
    }).join('');
    const cloudRows = ui.cloud.map(s => '<div class="save-row"><div><b>' + esc(s.label) + '</b><small>Temporada ' + s.year + ' · Semana ' + s.week + ' · ' + size(s.size) +
      ' · enviado de ' + esc(s.device || 'outro aparelho') + ' em ' + when(s.updatedAt) + '</small></div><div class="actions">' +
      button('Baixar e jogar', 'online-download', s.slot, 'small primary') + button('Apagar', 'online-delete-save', s.slot, 'small danger') + '</div></div>').join('');
    return '<div class="group"><div class="group-head"><h2>Carreiras na nuvem</h2><div class="actions"><span class="ol-count">' + ui.cloud.length + ' de ' + (ui.limits?.slots || 10) + '</span>' +
      button('Atualizar', 'online-refresh', '', 'small') + '</div></div>' +
      (cloudRows ? '<div class="save-list">' + cloudRows + '</div>' : '<p class="empty">Nenhuma carreira na nuvem ainda.</p>') + '</div>' +
      '<div class="group"><div class="group-head"><h2>Carreiras deste aparelho</h2></div>' +
      (localRows ? '<div class="save-list">' + localRows + '</div>' : '<p class="empty">Nenhuma carreira salva neste aparelho.</p>') + '</div>';
  }

  function conflictBox() {
    const c = ui.conflict, s = c.server;
    return '<div class="group ol-conflict"><h2>Esta carreira mudou em outro aparelho</h2>' +
      '<p>Na nuvem: <b>temporada ' + s.year + ', semana ' + s.week + '</b>, enviada de ' + esc(s.device || 'outro aparelho') + ' em ' + when(s.updatedAt) + '.<br>' +
      'Neste aparelho: <b>temporada ' + c.year + ', semana ' + c.week + '</b>.</p><div class="actions">' +
      button('Manter a deste aparelho (substituir a da nuvem)', 'online-force-upload', c.localId, 'small danger') +
      button('Baixar a da nuvem', 'online-download', s.slot, 'small primary') + button('Cancelar', 'online-cancel-conflict', '', 'small') + '</div></div>';
  }

  function accountSection() {
    const p = ui.me.profile;
    const devs = ui.devices.map(d => '<div class="save-row"><div><b>' + esc(d.name) + (d.current ? ' · este aparelho' : '') + '</b><small>Último acesso ' + when(d.lastSeenAt) + '</small></div>' +
      '<div class="actions">' + (d.current ? '' : button('Desconectar', 'online-revoke', d.id, 'small danger')) + '</div></div>').join('');
    return '<div class="group"><div class="group-head"><h2>Perfil</h2></div><form class="ol-form" onsubmit="return false">' +
      input('Nome de exibição', 'p-name', 'maxlength="32" value="' + esc(p.displayName) + '"') +
      '<label class="field">Bio<textarea data-online="p-bio" maxlength="280" rows="2">' + esc(p.bio) + '</textarea></label>' +
      button('Salvar perfil', 'online-profile', '', 'small primary') + '</form></div>' +
      '<div class="group"><div class="group-head"><h2>Aparelhos conectados</h2></div><div class="save-list">' + devs + '</div></div>' +
      '<div class="group"><div class="group-head"><h2>Segurança</h2></div><form class="ol-form" onsubmit="return false">' +
      input('Senha atual', 's-cur', 'type="password" autocomplete="current-password" maxlength="128"') +
      input('Nova senha', 's-new', 'type="password" autocomplete="new-password" maxlength="128"') + '<p class="ol-hint">' + RULES + '</p>' +
      '<div class="actions">' + button('Trocar senha', 'online-password', '', 'small') + button('Gerar novo código de recuperação', 'online-new-code', '', 'small') + '</div></form></div>' +
      '<div class="group"><div class="actions">' + button('Sair desta conta', 'online-logout', '', 'small') +
      (ui.confirmDelete
        ? '<span class="ol-hint">Digite <b>' + esc(p.username) + '</b> para confirmar:</span><input class="ol-inline" data-online="del-confirm" autocapitalize="none">' + button('Excluir definitivamente', 'online-delete-account', '', 'small danger')
        : button('Excluir conta', 'online-delete-ask', '', 'small danger')) + '</div></div>';
  }

  function page() {
    style();
    const status = ui.busy ? '<div class="world-progress" role="status"><span class="ol-spin"></span>' + esc(ui.busy) + '</div>' : '';
    const brand = '<header class="world-brand"><button type="button" class="world-back" data-action="route" data-value="home" aria-label="Menu principal">‹</button><div><strong>BRASFC<span> / </span>WORLD</strong><small>Central online</small></div><span class="world-connection"><i></i>' + (ui.offline ? 'Sem conexão' : 'Servidor online') + '</span></header>';
    if (!ui.loaded) return '<main class="world-shell">' + brand + status + '<p class="world-loading">Conectando à central…</p></main>';
    if (!session || !ui.me) return '<main class="world-shell">' + brand + status + '<div class="world-auth"><div class="world-auth-art"><div class="world-pitch"><i></i></div><div><small>BRASFC ONLINE</small><h1>O futebol<br>acontece aqui.</h1><p>Crie sua liga, reúna seus amigos e comande seu clube ao vivo.</p></div></div><section class="world-auth-form"><h2>Entre para jogar</h2>' + (ui.offline ? '<p role="alert">Servidor indisponível. Tente novamente.</p>' : '') + signedOut() + '</section></div></main>';
    const p = ui.me.profile;
    // Next Generation: barra superior com a marca ONLINE — BETA, trilho de navegação (no celular, barra inferior com
    // área segura) e o conteúdo. A Central (Início) vem de online-hub.js.
    const H = globalThis.BrasfcOnlineHub, ico = (name, size) => H ? H.icon(name, size) : '';
    const tabs = [['leagues', 'home', 'Início'], ['new', 'plus', 'Criar liga'], ['join', 'key', 'Convite'], ['cloud', 'cloud', 'Nuvem'], ['account', 'user', 'Conta']];
    const top = '<header class="og-top"><button type="button" class="og-back" data-umx-press data-action="route" data-value="home" aria-label="Menu principal">‹</button>' +
      '<div class="og-logo"><strong>BRASFC <span>ONLINE</span></strong><em>BETA</em></div>' +
      '<span class="og-net' + (ui.offline ? ' off' : '') + '"><i></i>' + (ui.offline ? 'Sem conexão' : 'Conectado') + (ui.latency === null || ui.offline ? '' : ' · ' + ui.latency + ' ms') + '</span>' +
      '<button type="button" class="og-me" data-umx-press data-action="online-page" data-value="account" aria-label="Minha conta"><span class="ol-avatar">' + esc((p.displayName || '?').slice(0, 1).toUpperCase()) + '</span><span><b>' + esc(p.displayName) + '</b><small>@' + esc(p.username) + '</small></span></button></header>';
    const nav = '<nav class="og-rail" aria-label="Menu online">' + tabs.map(([id, icon, label]) => '<button type="button" data-umx-press data-action="online-page" data-value="' + id + '"' + (ui.page === id ? ' aria-current="page"' : '') + '>' + ico(icon, 20) + '<span>' + label + '</span></button>').join('') + '</nav>';
    const content = ui.page === 'cloud' ? cloudSection() : ui.page === 'account' ? accountSection() : globalThis.BrasfcOnlineCareer?.section(ui.page) || '';
    return '<main class="world-shell og-shell">' + top + '<div class="og-body">' + nav + '<div class="og-main">' + status + (ui.recovery ? recoveryBox() : '') + (ui.conflict ? conflictBox() : '') + content + '</div></div></main>';
  }

  // ---------- ações ----------
  async function enter(path, body) {
    const { data } = await call('POST', path, { body: { ...body, device: device() }, auth: false });
    saveSession(data);
    ui.form = {}; ui.page = 'leagues'; globalThis.BrasfcOnlineCareer?.reset();
    if (data.recoveryCode) ui.recovery = data.recoveryCode;
    await load();
    // Carreiras (e o convite por link que estava esperando o login).
    await globalThis.BrasfcOnlineCareer?.refresh?.().catch(() => {});
  }
  async function upload(localId, force) {
    const save = (hooks.localSaves() || []).find(s => s.id === localId);
    if (!save) throw Error('Carreira não encontrada neste aparelho.');
    const { state, revision } = await hooks.readLocal(localId);
    const l = links()[localId], slot = l?.slot || localId.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
    const base = force ? ui.conflict?.server?.version ?? 0 : l?.version ?? 0;
    const packed = await gzip(JSON.stringify(state));
    const { status, data } = await call('PUT', '/v1/saves/' + encodeURIComponent(slot), { binary: packed, headers: { 'Content-Type': 'application/gzip', 'X-Save-Base-Version': String(base) }, allow: [409] });
    if (status === 409 && data.error === 'save_conflict') { ui.conflict = { localId, server: data.server, year: state.year, week: state.week }; return; }
    if (status === 409) throw Error(data.message);
    link(localId, { slot, version: data.save.version, revision });
    ui.conflict = null;
    ui.cloud = [data.save, ...ui.cloud.filter(s => s.slot !== slot)];
    hooks.announce?.('Carreira enviada para a nuvem.');
  }
  async function download(slot) {
    const res = await call('GET', '/v1/saves/' + encodeURIComponent(slot), { response: true });
    if (!res.ok) throw Error((await res.json().catch(() => ({}))).message || 'Não foi possível baixar o save.');
    const version = Number(res.headers.get('X-Save-Version'));
    let state;
    try { state = JSON.parse(await gunzip(res.body)); } catch { throw Error('O save baixado veio corrompido. Tente de novo.'); }
    // Se esta carreira já existe neste aparelho, a cópia antiga continua lá; a da nuvem entra como uma nova.
    const localId = await hooks.importState(state);
    const { revision } = await hooks.readLocal(localId);
    link(localId, { slot, version, revision });
    ui.conflict = null;
    hooks.announce?.('Carreira baixada da nuvem. Ela já está na sua lista de jogos salvos.');
    return localId;
  }

  async function act(action, data) {
    switch (action) {
      case 'online-page': snapshot(); ui.page = data; globalThis.BrasfcOnlineCareer?.show(data); rerender(); break;
      case 'online-tab': snapshot(); ui.tab = data; rerender(); break;
      case 'online-login': await busy('Entrando…', () => enter('/v1/auth/login', { username: value('user'), password: value('pass') })); break;
      case 'online-register':
        if (value('pass') !== value('pass2')) throw Error('As duas senhas não são iguais.');
        await busy('Criando conta…', () => enter('/v1/auth/register', { username: value('user'), displayName: value('name') || value('user'), password: value('pass') })); break;
      case 'online-recover': await busy('Recuperando…', () => enter('/v1/auth/recover', { username: value('user'), recoveryCode: value('code'), newPassword: value('pass') })); break;
      case 'online-copy-code': try { await navigator.clipboard.writeText(ui.recovery); hooks.announce?.('Código copiado.'); } catch { hooks.announce?.('Copie o código manualmente.'); } break;
      case 'online-recovery-ok': ui.recovery = ''; rerender(); break;
      case 'online-refresh': await busy('Atualizando…', async () => { await Promise.all([load(), globalThis.BrasfcOnlineCareer?.refresh()]); }); break;
      case 'online-upload': await busy('Enviando carreira…', () => upload(data, false)); break;
      case 'online-force-upload': await busy('Enviando carreira…', () => upload(data, true)); break;
      case 'online-cancel-conflict': ui.conflict = null; rerender(); break;
      case 'online-download': { const id = await busy('Baixando carreira…', () => download(data)); if (id) await hooks.play?.(id); break; }
      case 'online-delete-save': {
        const s = ui.cloud.find(x => x.slot === data);
        if (!s || !confirm('Apagar "' + s.label + '" da nuvem? A cópia deste aparelho, se houver, continua.')) break;
        await busy('Apagando…', async () => {
          await call('DELETE', '/v1/saves/' + encodeURIComponent(s.slot) + '?version=' + s.version);
          for (const [id, l] of Object.entries(links())) if (l.slot === s.slot) link(id, null);
          await load();
        });
        break;
      }
      case 'online-profile': await busy('Salvando perfil…', async () => { ui.me = (await call('PUT', '/v1/me/profile', { body: { displayName: value('p-name'), bio: value('p-bio') } })).data; hooks.announce?.('Perfil salvo.'); }); break;
      case 'online-password': await busy('Trocando senha…', async () => { await call('PUT', '/v1/me/password', { body: { currentPassword: value('s-cur'), newPassword: value('s-new') } }); forget('s-cur', 's-new'); await load(); hooks.announce?.('Senha trocada. Os outros aparelhos foram desconectados.'); }); break;
      case 'online-new-code': await busy('Gerando código…', async () => { ui.recovery = (await call('POST', '/v1/me/recovery-code', { body: { password: value('s-cur') } })).data.recoveryCode; forget('s-cur', 's-new'); }); break;
      case 'online-revoke': await busy('Desconectando…', async () => { await call('DELETE', '/v1/auth/devices/' + encodeURIComponent(data)); await load(); }); break;
      case 'online-logout': await busy('Saindo…', async () => { try { await call('POST', '/v1/auth/logout'); } finally { saveSession(null); ui.me = null; ui.cloud = []; ui.form = {}; ui.page = 'leagues'; globalThis.BrasfcOnlineCareer?.reset(); } }); break;
      case 'online-delete-ask': ui.confirmDelete = true; rerender(); break;
      case 'online-delete-account':
        if (value('del-confirm').trim().toLowerCase() !== ui.me.profile.username) throw Error('Digite o nome de usuário exatamente para confirmar.');
        await busy('Excluindo conta…', async () => { await call('DELETE', '/v1/me'); saveSession(null); ui.me = null; ui.cloud = []; ui.confirmDelete = false; ui.page = 'leagues'; globalThis.BrasfcOnlineCareer?.reset(); hooks.announce?.('Conta excluída.'); });
        break;
      default: return globalThis.BrasfcOnlineCareer ? globalThis.BrasfcOnlineCareer.act(action, data) : false;
    }
    return true;
  }

  async function open(appHooks) {
    hooks = appHooks;
    ui.loaded = !session; ui.conflict = null; ui.confirmDelete = false;
    if (session) load().then(() => globalThis.BrasfcOnlineCareer?.refresh()).catch(error => hooks.announce?.(error.message, true)).finally(rerender);
  }

  let styled = false;
  function style() {
    if (styled || typeof document === 'undefined') return;
    styled = true;
    const css = document.createElement('style');
    css.textContent = `
.ol-auth{max-width:520px;margin:0 auto}.ol-tabs{display:flex;gap:6px;margin-bottom:14px;flex-wrap:wrap}
.ol-tab{flex:1;min-width:110px;padding:10px 12px;border-radius:10px;border:1px solid var(--line,#2c5a43);background:transparent;color:inherit;font:inherit;font-weight:600;cursor:pointer;opacity:.75}
.ol-tab.on{opacity:1;background:var(--accent,#1f8a4c);border-color:transparent;color:#fff}
.ol-form{display:grid;gap:10px}.ol-form .button{justify-self:start}.ol-hint{margin:0;font-size:.85em;opacity:.75}.ol-note{margin:16px 0 0;font-size:.85em;opacity:.7}
.ol-page{display:grid;gap:14px}.ol-page .group{margin:0}.ol-hero{display:flex;align-items:center;gap:14px;padding:16px 4px 2px}.ol-hero b{display:block;font-size:1.25em}.ol-hero small{opacity:.7}
.ol-avatar{width:52px;height:52px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:1.4em;background:var(--accent,#1f8a4c);color:#fff;flex:none}
.ol-recovery,.ol-conflict{border:2px solid #e3b341}.ol-code{font:700 1.5em/1.2 ui-monospace,Consolas,monospace;letter-spacing:.08em;padding:12px 14px;border-radius:10px;background:rgba(0,0,0,.25);margin:8px 0 12px;user-select:all;word-break:break-all}
.ol-st{font-weight:600}.ol-ok{color:#4cc38a}.ol-pendente{color:#e3b341}.ol-conflito{color:#ff7b72}.ol-count{opacity:.7;font-size:.85em;align-self:center}
.ol-busy{display:flex;align-items:center;gap:8px;margin:0 0 10px;font-weight:600}.ol-spin{width:14px;height:14px;border-radius:50%;border:2px solid currentColor;border-right-color:transparent;animation:olspin .8s linear infinite}
.ol-form textarea{width:100%;padding:6px 9px;border:1px solid var(--line-2);border-radius:8px;background:var(--bg-2);color:var(--ink);font:inherit;font-size:.88rem;resize:vertical}
.ol-page .save-row .actions .button{white-space:nowrap;min-width:max-content}
@keyframes olspin{to{transform:rotate(360deg)}}.ol-inline{padding:6px 9px;border-radius:8px;border:1px solid var(--line-2);background:var(--bg-2);color:var(--ink);font:inherit;max-width:180px}
@media (max-width:600px){.ol-form .button{justify-self:stretch}.ol-page .save-row .actions{flex-wrap:wrap}.ol-tab{min-width:0;padding:9px 6px;font-size:.92em}.ol-code{font-size:1.15em}}`;
    css.textContent += `
.world-shell{--world-ink:#eaf1f3;--world-muted:#9cabb9;--world-green:#b9f969;--world-line:#263b45;color:var(--world-ink);min-height:100dvh;min-height:100vh;background:radial-gradient(ellipse at 12% 0%,#163d3b 0%,transparent 40%),#0a151e;font-family:inherit;padding:clamp(12px,2.5vw,34px);box-sizing:border-box}
.world-brand{display:flex;align-items:center;gap:14px;border-bottom:1px solid var(--world-line);padding:0 0 18px;margin-bottom:24px}.world-brand strong{font-size:1.25rem;font-weight:900;letter-spacing:-.055em}.world-brand strong span{color:var(--world-green)}.world-brand small,.world-profile small{display:block;color:var(--world-muted);font-size:.75rem}.world-back{width:40px;height:40px;border:1px solid var(--world-line);border-radius:12px;background:#11232e;color:inherit;font-size:1.8rem;cursor:pointer}.world-connection{margin-left:auto;display:flex;align-items:center;gap:7px;font-size:.8rem;color:var(--world-muted)}.world-connection i{width:7px;height:7px;border-radius:50%;background:var(--world-green)}
.world-layout{display:grid;grid-template-columns:minmax(0,1fr) 238px;gap:22px;align-items:start}.world-content{display:grid;gap:14px;min-width:0}.world-nav{position:sticky;top:12px;display:grid;gap:14px;background:#10212a;border:1px solid var(--world-line);border-radius:18px;padding:12px}.world-profile{display:flex;gap:10px;align-items:center;padding:8px 8px 14px;border-bottom:1px solid var(--world-line);min-width:0}.world-profile div:last-child{min-width:0;overflow-wrap:anywhere}.world-nav nav{display:grid;gap:4px}.world-nav nav button,.world-nav-refresh{display:flex;gap:12px;align-items:center;text-align:left;border:0;background:transparent;border-radius:10px;padding:13px 10px;color:var(--world-muted);font:inherit;font-size:.9rem;font-weight:650;cursor:pointer}.world-nav nav button i{font-style:normal;width:23px;font-size:1.25rem;text-align:center}.world-nav nav button[aria-current]{background:#b9f96919;color:var(--world-green);box-shadow:inset 3px 0 var(--world-green)}.world-nav nav button:hover,.world-nav-refresh:hover{background:#ffffff0a;color:var(--world-ink)}.world-latency{padding:0 10px;color:var(--world-muted);font-size:.72rem}
.world-shell .group,.world-shell .ocw-card,.world-shell .ocw-seat,.world-shell .oc-club,.world-shell .ocw-join,.world-shell .ocw-mode{background:#11232d;border-color:var(--world-line);color:inherit}.world-shell .group{margin:0}.world-shell .field{color:var(--world-muted)}.world-shell input,.world-shell textarea{background:#09171e;color:var(--world-ink);border:1px solid #354c58;border-radius:9px;padding:12px;min-width:0}.world-shell .button{background:#1b313d;border-color:#354c58;color:var(--world-ink);min-height:42px}.world-shell .button.primary,.world-shell .oc-chip.on{background:var(--world-green);color:#172b18;border-color:transparent}.world-shell .button.danger{color:#ffa59e}.world-shell .ocw-hero{background:linear-gradient(110deg,#143e38,#142a35 65%);border:1px solid #35534f;border-radius:20px;padding:25px;min-height:124px}.world-shell .ocw-hero:after{display:none}.world-shell .ocw-kicker,.world-shell .ocw-status,.world-shell .ocw-meta,.world-shell .ocw-mode small,.world-shell .ocw-seat small,.world-shell .ocw-people small,.world-shell .ocw-join-head small,.world-shell .ocw-hero p,.world-shell .ocw-empty{color:var(--world-muted)}.world-shell .ocw-hero h2{font-size:clamp(1.55rem,3.5vw,2.6rem);color:var(--world-ink)}.world-shell .ocw-badge{color:var(--world-green);background:#b9f96918}.world-shell .ocw-mode.on,.world-shell .ocw-tab.on{border-color:var(--world-green);background:#b9f96919;color:var(--world-green)}.world-shell .ocw-ticket{background:#112e2b;border-color:#5a8953}.world-shell .ocw-card h3,.world-shell .ocw-empty b{color:var(--world-ink)}.world-shell .ol-tab.on{background:var(--world-green);color:#172b18}
.world-auth{min-height:65vh;display:grid;grid-template-columns:1.05fr 1fr;gap:24px;max-width:1100px;margin:auto;align-items:stretch}.world-auth-art{position:relative;display:flex;align-items:flex-end;overflow:hidden;border-radius:24px;padding:clamp(24px,4vw,46px);background:radial-gradient(ellipse at top,#255447,#0c2225 65%);border:1px solid #42665a;min-height:340px}.world-auth-art>div:last-child{position:relative;z-index:1}.world-auth-art h1{font-size:clamp(2.4rem,5.2vw,5rem);line-height:1.02;margin:10px 0;letter-spacing:-.06em;color:#f2f7ee}.world-auth-art small{color:var(--world-green);letter-spacing:.12em;font-weight:800}.world-auth-art p{max-width:35ch;color:#adc3be}.world-pitch{position:absolute;border:2px solid #b9f96940;width:75%;height:80%;right:-8%;top:-20%;transform:rotate(-23deg);border-radius:8px;background:repeating-linear-gradient(0deg,#b9f96908 0 12%,transparent 12% 24%)}.world-pitch:before{content:'';position:absolute;top:50%;width:100%;border-top:2px solid #b9f96940}.world-pitch i{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:34%;aspect-ratio:1;border:2px solid #b9f96940;border-radius:50%}.world-auth-form{align-self:center;min-width:0}.world-auth-form h2{font-size:1.8rem}.world-auth-form .ol-auth{max-width:none}.world-progress{display:flex;gap:10px;align-items:center;color:var(--world-green);padding:10px;border:1px solid #b9f96930;border-radius:10px}.world-loading{padding:40px;text-align:center;color:var(--world-muted)}
.world-schedule{display:grid;gap:10px;background:#091a23;border:1px solid var(--world-line);padding:16px;border-radius:14px}.world-schedule .times{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:10px}.world-schedule .field input{display:block;width:100%}.world-step{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:.8rem;color:var(--world-muted)}.world-step b{color:var(--world-green)}.world-shell .oc-wizard{background:#10212a;border:1px solid var(--world-line);border-radius:18px;padding:18px}.world-shell .ocw-form .button{min-width:140px}
@media(max-width:780px){.world-layout{display:flex;flex-direction:column-reverse;gap:14px}.world-content,.world-nav{width:100%;min-width:0;box-sizing:border-box}.world-nav{position:static;padding:8px;gap:6px}.world-nav nav{display:flex;overflow:auto}.world-nav nav button{flex:0 0 auto;padding:9px;font-size:.78rem;gap:4px}.world-nav nav button[aria-current]{box-shadow:inset 0 -3px var(--world-green)}.world-profile{padding:5px;gap:8px}.world-profile .ol-avatar{height:32px;width:32px;font-size:1rem}.world-nav-refresh,.world-latency{display:none}.world-auth{grid-template-columns:1fr;gap:18px}.world-auth-art{min-height:220px}.world-brand{margin-bottom:14px}.world-shell .ocw-hero{padding:18px}.world-shell .ocw-grid{grid-template-columns:minmax(0,1fr)}}
@media(prefers-reduced-motion:reduce){.world-shell *{animation:none!important;transition:none!important}}
`;
    document.head.appendChild(css);
  }

  return { open, page, act, signedIn: () => !!session, api: API, _ui: ui, call, gunzip, esc, button, busy: (label, task) => busy(label, task), rerender: () => rerender(), me: () => ui.me, accessToken: async () => { if (session && Date.now() > session.expiresAt) await refresh(); return session?.accessToken; } };
})();
