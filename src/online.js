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
  const ui = { form: {}, tab: 'entrar', busy: '', me: null, cloud: [], limits: null, devices: [], recovery: '', conflict: null, loaded: false, offline: false, confirmDelete: false };

  // ---------- API ----------
  function saveSession(data) {
    session = data ? { accessToken: data.accessToken, refreshToken: data.refreshToken, accountId: data.accountId, expiresAt: Date.now() + (data.expiresIn - 60) * 1000 } : null;
    write(KEY, session);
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
    let res = await raw(method, path, options);
    if (res.status === 401 && options.auth !== false && session) {
      const data = await res.clone().json().catch(() => ({}));
      if (data.error === 'token_expired' || data.error === 'unauthenticated') { await refresh(); res = await raw(method, path, options); }
    }
    if (options.response) return res;
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && options.auth !== false) { saveSession(null); ui.me = null; }
    if (!res.ok && !options.allow?.includes(res.status)) throw Error(data.message || 'O servidor recusou o pedido.');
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
      ui.me = me.data; ui.cloud = cloud.data.saves; ui.limits = cloud.data.limits; ui.devices = devs.data.devices;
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
      '<p class="ol-note">A conta online guarda suas carreiras na nuvem para continuar em outro aparelho. Em breve: carreiras multiplayer online.</p></div>';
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
    const status = ui.busy ? '<p class="ol-busy" role="status"><span class="ol-spin"></span>' + esc(ui.busy) + '</p>' : '';
    if (!ui.loaded) return '<div class="ol-page">' + status + '<p class="empty">Conectando…</p></div>';
    if (!session || !ui.me) return '<div class="ol-page">' + status + (ui.offline ? '<p class="empty">Sem conexão com o servidor online.</p>' : '') + signedOut() + '</div>';
    const p = ui.me.profile;
    return '<div class="ol-page">' + status + '<div class="ol-hero"><div class="ol-avatar">' + esc((p.displayName || '?').slice(0, 1).toUpperCase()) + '</div><div><b>' + esc(p.displayName) + '</b><small>@' + esc(p.username) + '</small></div></div>' +
      (ui.recovery ? recoveryBox() : '') + (ui.conflict ? conflictBox() : '') + (globalThis.BrasfcOnlineCareer?.section() || '') + cloudSection() + accountSection() + '</div>';
  }

  // ---------- ações ----------
  async function enter(path, body) {
    const { data } = await call('POST', path, { body: { ...body, device: device() }, auth: false });
    saveSession(data);
    ui.form = {};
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
      case 'online-tab': snapshot(); ui.tab = data; rerender(); break;
      case 'online-login': await busy('Entrando…', () => enter('/v1/auth/login', { username: value('user'), password: value('pass') })); break;
      case 'online-register':
        if (value('pass') !== value('pass2')) throw Error('As duas senhas não são iguais.');
        await busy('Criando conta…', () => enter('/v1/auth/register', { username: value('user'), displayName: value('name') || value('user'), password: value('pass') })); break;
      case 'online-recover': await busy('Recuperando…', () => enter('/v1/auth/recover', { username: value('user'), recoveryCode: value('code'), newPassword: value('pass') })); break;
      case 'online-copy-code': try { await navigator.clipboard.writeText(ui.recovery); hooks.announce?.('Código copiado.'); } catch { hooks.announce?.('Copie o código manualmente.'); } break;
      case 'online-recovery-ok': ui.recovery = ''; rerender(); break;
      case 'online-refresh': await busy('Atualizando…', load); break;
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
      case 'online-logout': await busy('Saindo…', async () => { try { await call('POST', '/v1/auth/logout'); } finally { saveSession(null); ui.me = null; ui.cloud = []; ui.form = {}; } }); break;
      case 'online-delete-ask': ui.confirmDelete = true; rerender(); break;
      case 'online-delete-account':
        if (value('del-confirm').trim().toLowerCase() !== ui.me.profile.username) throw Error('Digite o nome de usuário exatamente para confirmar.');
        await busy('Excluindo conta…', async () => { await call('DELETE', '/v1/me'); saveSession(null); ui.me = null; ui.cloud = []; ui.confirmDelete = false; hooks.announce?.('Conta excluída.'); });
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
    document.head.appendChild(css);
  }

  return { open, page, act, signedIn: () => !!session, api: API, _ui: ui, call, gunzip, esc, button, busy: (label, task) => busy(label, task), rerender: () => rerender(), me: () => ui.me, accessToken: async () => { if (session && Date.now() > session.expiresAt) await refresh(); return session?.accessToken; } };
})();
