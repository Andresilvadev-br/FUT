/* BRASFC V2 · Tela de jogo (Stadium Experience).
 * Painel próprio, aberto do menu principal, da carreira, das Opções e durante a partida: escolhe o modo (Clássico ou
 * UltraPitch 2D no PC; o celular usa sempre a UltraPitch), a qualidade e todas as personalizações (interface, campo e
 * jogadores, estádio e torcida, áudio), com perfis salvos, importar/exportar e pacotes gráficos da comunidade.
 * A prévia no topo é um estádio de verdade com uma partida de demonstração (não usa o motor: só desenho).
 * Mudar qualquer coisa aqui não mexe em partidas nem em saves: só no desenho. */
globalThis.UltraPitchUI = (() => {
  'use strict';
  const UP = () => globalThis.UltraPitch;
  const esc = text => String(text ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let root = null, tab = 'modo', preview = null, raf = 0, opts = {}, demo = null, toast = '';

  const TABS = [['modo', 'Modo e qualidade'], ['interface', 'Interface'], ['campo', 'Campo e jogadores'], ['estadio', 'Estádio e torcida'], ['audio', 'Áudio'], ['perfis', 'Perfis'], ['pacotes', 'Pacotes gráficos']];
  const ARCH = [['auto', 'Automático (pelo clube)'], ['arena', 'Arena moderna'], ['europeu', 'Europeu (retas coladas)'], ['classico', 'Clássico oval com pista'], ['popular', 'Popular'], ['modesto', 'Modesto (cidade pequena)']];
  const SCENERY = [['auto', 'Automático'], ['metropole', 'Metrópole'], ['cidade', 'Cidade'], ['litoral', 'Litoral'], ['serra', 'Serra'], ['campo', 'Interior / campo']];
  const fields = {
    interface: [
      ['color', 'accent', 'Cor de destaque', ['#c5fb79', '#e5484d', '#4c9aff', '#a78bfa', '#f5b544', '#f1f1f1']],
      ['range', 'uiScale', 'Escala da interface', [.8, 1.3, .05, '%']],
      ['range', 'panelOpacity', 'Opacidade dos painéis', [.4, 1, .05, '%']],
      ['range', 'fontScale', 'Tamanho das fontes', [.85, 1.3, .05, '%']],
      ['select', 'scorePos', 'Posição do placar', [['tl', 'Superior esquerdo'], ['tc', 'Superior central'], ['tr', 'Superior direito'], ['bl', 'Inferior esquerdo'], ['br', 'Inferior direito']]],
      ['select', 'theme', 'Tema dos painéis', [['escuro', 'Escuro'], ['claro', 'Claro'], ['clube', 'Cores do clube']]],
      ['check', 'showStats', 'Mostrar estatísticas'], ['check', 'showFeed', 'Mostrar lances'],
    ],
    campo: [
      ['range', 'zoom', 'Zoom do campo', [.85, 1.4, .05, '%']],
      ['range', 'playerSize', 'Tamanho dos jogadores', [.7, 1.5, .05, '%']],
      ['select', 'playerStyle', 'Aparência dos jogadores', [['disco', 'Disco com número'], ['camisa', 'Camisa']]],
      ['check', 'showNames', 'Nome de quem está com a bola'], ['check', 'showNumbers', 'Números'], ['check', 'showPossession', 'Indicador de posse de bola'],
      ['select', 'grass', 'Corte do gramado', [['listras', 'Listras'], ['xadrez', 'Xadrez'], ['circulos', 'Círculos'], ['liso', 'Liso']]],
      ['range', 'shadows', 'Sombras', [0, 1, .05, '%']],
      ['range', 'light', 'Iluminação', [.3, 1, .05, '%']],
    ],
    estadio: [
      ['select', 'architecture', 'Arquitetura do estádio', ARCH],
      ['select', 'roof', 'Cobertura', [['auto', 'Automática'], ['sim', 'Sempre'], ['nao', 'Sem cobertura']]],
      ['select', 'scenery', 'Entorno', SCENERY],
      ['select', 'standColors', 'Cores das arquibancadas', [['clube', 'Cores do clube'], ['listras', 'Listras do clube'], ['neutro', 'Neutras']]],
      ['select', 'time', 'Horário', [['auto', 'Automático (varia por jogo)'], ['dia', 'Dia'], ['tarde', 'Fim de tarde'], ['noite', 'Noite']]],
      ['select', 'weather', 'Clima', [['auto', 'Automático'], ['limpo', 'Céu limpo'], ['nublado', 'Nublado'], ['chuva', 'Chuva'], ['neblina', 'Neblina']]],
      ['range', 'crowdDensity', 'Densidade da torcida', [0, 1, .05, '%']],
      ['range', 'crowdMotion', 'Intensidade das animações da torcida', [0, 1, .05, '%']],
      ['range', 'particles', 'Partículas (papel picado, fumaça)', [0, 1.5, .05, '%']],
      ['check', 'flags', 'Bandeiras'], ['check', 'banners', 'Faixas'], ['check', 'mosaics', 'Mosaicos em clássicos e finais'], ['check', 'flares', 'Sinalizadores'], ['check', 'ads', 'Placas publicitárias'],
      ['text', 'bannerText', 'Texto da sua faixa', 28],
    ],
    audio: [
      ['range', 'audio.master', 'Volume geral', [0, 1, .05, '%']], ['range', 'audio.crowd', 'Torcida', [0, 1, .05, '%']], ['range', 'audio.effects', 'Efeitos da partida', [0, 1, .05, '%']],
      ['range', 'audio.whistle', 'Apitos', [0, 1, .05, '%']], ['range', 'audio.ambience', 'Ambientação', [0, 1, .05, '%']], ['range', 'audio.celebration', 'Comemorações', [0, 1, .05, '%']],
    ],
  };
  const value = (cfg, key) => key.startsWith('audio.') ? cfg.audio[key.slice(6)] : cfg[key];
  function control([type, key, label, extra]) {
    const cfg = UP().get(), v = value(cfg, key), id = 'upf-' + key.replace('.', '-');
    if (type === 'check') return '<label class="upf-row check"><input type="checkbox" data-up-set="' + key + '"' + (v ? ' checked' : '') + '><span>' + esc(label) + '</span></label>';
    if (type === 'range') {
      const [min, max, step] = extra;
      return '<label class="upf-row" for="' + id + '"><span>' + esc(label) + '</span><b data-up-out="' + key + '">' + Math.round(v * 100) + '%</b><input id="' + id + '" type="range" min="' + min + '" max="' + max + '" step="' + step + '" value="' + v + '" data-up-set="' + key + '" data-up-num="1"></label>';
    }
    if (type === 'select') return '<label class="upf-row" for="' + id + '"><span>' + esc(label) + '</span><select id="' + id + '" data-up-set="' + key + '">' + extra.map(([val, text]) => '<option value="' + val + '"' + (val === v ? ' selected' : '') + '>' + esc(text) + '</option>').join('') + '</select></label>';
    if (type === 'color') return '<div class="upf-row"><span>' + esc(label) + '</span><div class="upf-swatches">' + extra.map(c => '<button type="button" class="upf-swatch' + (c === v ? ' on' : '') + '" style="--c:' + c + '" data-up-pick="' + key + '" data-value="' + c + '" aria-label="Cor ' + c + '"></button>').join('') +
      '<input type="color" value="' + v + '" data-up-set="' + key + '" aria-label="Outra cor"></div></div>';
    if (type === 'text') return '<label class="upf-row" for="' + id + '"><span>' + esc(label) + '</span><input id="' + id + '" type="text" maxlength="' + extra + '" value="' + esc(v) + '" placeholder="Ex.: Vamos, time!" data-up-set="' + key + '"></label>';
    return '';
  }
  function modeTab() {
    const cfg = UP().get(), mobile = UP().isMobile();
    const card = (mode, title, text, ico) => '<button type="button" class="upf-mode' + ((mobile ? mode === 'ultrapitch' : cfg.mode === mode) ? ' on' : '') + '" data-up-mode="' + mode + '"' + (mobile && mode === 'classico' ? ' disabled' : '') + '>' +
      '<i>' + ico + '</i><b>' + title + '</b><small>' + text + '</small></button>';
    const q = cfg.quality, Q = UP().QUALITY;
    return '<div class="upf-modes">' + card('classico', 'Modo Clássico', mobile ? 'Disponível só no PC.' : 'A experiência tradicional do BRASFC V2: lista de jogos, placares e lances.', '☰') +
      card('ultrapitch', 'UltraPitch 2D', 'Estádios imersivos e partidas animadas. Vários jogos de treinadores ficam lado a lado (MultiView).', '🏟') + '</div>' +
      (mobile ? '<p class="upf-hint">No celular a partida é sempre na UltraPitch 2D.</p>' : '') +
      '<h4>Qualidade gráfica</h4><div class="upf-quality">' + [['auto', 'Automática', 'Segue o perfil de Gráficos']].concat(Object.entries(Q).map(([k, x]) => [k, x.label, x.profile + ' · ' + (x.fps ? x.fps + ' FPS' : 'máximo')])).map(([k, label, small]) =>
        '<button type="button" class="' + (q === k ? 'on' : '') + '" data-up-quality="' + k + '"><b>' + label + '</b><small>' + small + '</small></button>').join('') + '</div>' +
      '<p class="upf-hint">A qualidade só muda o desenho: o resultado das partidas é o mesmo em qualquer modo e em qualquer FPS. Painéis pequenos (4 ou 5 jogos) reduzem o detalhe sozinhos.</p>';
  }
  function profilesTab() {
    const list = UP().profiles();
    return '<div class="upf-actions"><label class="upf-row"><span>Nome do perfil</span><input type="text" maxlength="40" data-up-profile-name placeholder="Ex.: Noite de clássico"></label>' +
      '<button type="button" class="button primary" data-up-cmd="profile-save">Salvar perfil atual</button></div>' +
      (list.length ? '<ul class="upf-list">' + list.map(p => '<li><b>' + esc(p.name) + '</b><span><button type="button" class="button small" data-up-cmd="profile-load" data-value="' + esc(p.name) + '">Usar</button>' +
        '<button type="button" class="button small" data-up-cmd="profile-delete" data-value="' + esc(p.name) + '">Apagar</button></span></li>').join('') + '</ul>' : '<p class="upf-hint">Nenhum perfil salvo ainda.</p>') +
      '<div class="upf-actions"><button type="button" class="button" data-up-cmd="export">Exportar perfil (arquivo)</button>' +
      '<label class="button">Importar perfil<input type="file" accept=".json,application/json" data-up-file="profile" hidden></label>' +
      '<button type="button" class="button" data-up-cmd="reset">Restaurar padrão</button></div>' +
      '<p class="upf-hint">As configurações ficam salvas neste aparelho e continuam valendo depois de fechar o jogo.</p>';
  }
  function packsTab() {
    const list = UP().packs.list();
    return '<p class="upf-hint">Pacotes gráficos feitos pela comunidade: estádios, cores, faixas, mosaicos, gramados, placas, torcidas, sons e temas. Ficam neste aparelho, funcionam sem internet e não mexem no banco de dados. ' +
      'O formato está em <b>docs/patches-graficos.md</b>.</p>' +
      '<div class="upf-actions"><label class="button primary">Importar pacote gráfico<input type="file" accept=".json,.brasfc-grafico,application/json" data-up-file="pack" hidden></label></div>' +
      (list.length ? '<ul class="upf-list">' + list.map(p => '<li><b>' + esc(p.name) + '</b><small>' + Object.keys(p.clubs).length + ' clubes · ' + Object.keys(p.assets).length + ' imagens' + (p.author ? ' · por ' + esc(p.author) : '') + '</small><span>' +
        '<label class="upf-switch"><input type="checkbox" data-up-pack="' + esc(p.id) + '"' + (p.enabled ? ' checked' : '') + '> Ativo</label>' +
        '<button type="button" class="button small" data-up-cmd="pack-remove" data-value="' + esc(p.id) + '">Remover</button></span></li>').join('') + '</ul>' : '<p class="upf-hint">Nenhum pacote instalado. Sem pacote, cada clube usa as próprias cores e um estádio gerado pelo tamanho dele.</p>');
  }
  function body() {
    if (tab === 'modo') return modeTab();
    if (tab === 'perfis') return profilesTab();
    if (tab === 'pacotes') return packsTab();
    return '<div class="upf-grid">' + fields[tab].map(control).join('') + '</div>';
  }
  function markup() {
    return '<div class="upf-back" data-up-close><section class="upf" role="dialog" aria-modal="true" aria-label="Tela de jogo"><header><div><small>BRASFC V2 · Stadium Experience</small><h2>Tela de jogo</h2></div>' +
      '<button type="button" class="upf-x" data-up-close aria-label="Fechar">✕</button></header>' +
      '<div class="upf-preview"><canvas data-up-preview aria-label="Prévia do estádio" role="img"></canvas><span class="upf-tag">Prévia · UltraPitch 2D</span></div>' +
      '<nav class="upf-tabs" role="tablist">' + TABS.map(([id, label]) => '<button type="button" role="tab" aria-selected="' + (tab === id) + '" class="' + (tab === id ? 'on' : '') + '" data-up-tab="' + id + '">' + label + '</button>').join('') + '</nav>' +
      '<div class="upf-body" data-up-body>' + body() + '</div>' + (toast ? '<p class="upf-toast" role="status">' + esc(toast) + '</p>' : '') + '</section></div>';
  }
  // ---------- prévia: estádio de verdade com uma partida de demonstração ----------
  function demoTeams() {
    const pick = opts.teams?.();
    return pick || { home: { id: 'demo-casa', name: 'Atlético Rubro', color: '#c4161c' }, away: { id: 'demo-fora', name: 'Esporte Celeste', color: '#2f6fd6' }, homeLook: { a: '#c4161c', b: '#111111' }, awayLook: { a: '#2f6fd6', b: '#ffffff' }, capacity: 62000, crowd: 55000 };
  }
  function startPreview() {
    const canvas = root?.querySelector('[data-up-preview]');
    if (!canvas || !globalThis.BrasfcPitch) return;
    const teams = demoTeams();
    preview = UP().createView(canvas, { mine: ['home'] });
    preview.setup(UP().stadiumFor(teams.home, teams.away, { capacity: teams.capacity, crowd: teams.crowd, big: true, week: 7, homeLook: teams.homeLook, awayLook: teams.awayLook }));
    if (!demo) {
      const dir = globalThis.BrasfcPitch.create(), list = [], labels = new Map();
      const spots = [[50, 95], [15, 75], [38, 78], [62, 78], [85, 75], [30, 55], [50, 58], [70, 55], [20, 30], [50, 25], [80, 30]];
      for (const side of ['home', 'away']) spots.forEach(([x, y], i) => { const id = side + i, keeper = !i, f = keeper ? 0 : Math.max(.08, (100 - y) / 90); list.push({ id, side, keeper, f, bu: keeper ? 3 : 8 + f * 38, bv: 10 + x * .8, seed: i * 1.7 }); labels.set(id, { number: i + 1, name: 'Jogador ' + (i + 1) }); });
      dir.sync(list); dir.start('home'); dir.snap();
      demo = { dir, labels, next: 2 };
    }
    let last = performance.now();
    const loop = now => {
      if (!root) return;
      raf = requestAnimationFrame(loop);
      const dt = Math.min(.1, (now - last) / 1000); last = now;
      demo.next -= dt;
      if (demo.next <= 0 && demo.dir.backlog < 2) { // lance de demonstração a cada poucos segundos
        const side = Math.random() < .5 ? 'home' : 'away', rival = side === 'home' ? 'away' : 'home', kind = ['goal', 'chance', 'corner', 'foul'][Math.floor(Math.random() * 4)];
        const ev = (type, react) => demo.dir.push({ type, side, player: side + '9', other: rival + '0', data: {}, tick: 0, reveal: react ? () => preview?.react(react, side) : () => {} });
        if (kind === 'goal') { ev('shot'); ev('goal', 'goal'); }
        else if (kind === 'chance') { ev('shot'); ev('shot_saved', 'chance'); }
        else ev(kind, kind);
        demo.next = 4 + Math.random() * 3;
      }
      demo.dir.update(dt, { running: true, share: .5 });
      preview?.draw({ dir: demo.dir, labels: demo.labels, running: true }, now);
    };
    cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  }
  function rerender(keepPreview = true) {
    if (!root) return;
    const scroll = root.querySelector('[data-up-body]')?.scrollTop || 0;
    if (keepPreview) {
      root.querySelector('.upf-tabs').outerHTML = '<nav class="upf-tabs" role="tablist">' + TABS.map(([id, label]) => '<button type="button" role="tab" aria-selected="' + (tab === id) + '" class="' + (tab === id ? 'on' : '') + '" data-up-tab="' + id + '">' + label + '</button>').join('') + '</nav>';
      const bodyEl = root.querySelector('[data-up-body]'); bodyEl.innerHTML = body(); bodyEl.scrollTop = scroll;
      root.querySelector('.upf-tabs button.on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
      root.querySelector('.upf-toast')?.remove();
      if (toast) bodyEl.insertAdjacentHTML('afterend', '<p class="upf-toast" role="status">' + esc(toast) + '</p>');
    } else { root.innerHTML = markup(); startPreview(); }
  }
  function changed(full = true) {
    const teams = demoTeams();
    preview?.setup(UP().stadiumFor(teams.home, teams.away, { capacity: teams.capacity, crowd: teams.crowd, big: true, week: 7, homeLook: teams.homeLook, awayLook: teams.awayLook }));
    preview?.refresh();
    applyRootStyle();
    opts.onChange?.(UP().get(), full);
  }
  // Escala da interface e tema: valem para a tela da partida inteira.
  function applyRootStyle() {
    const cfg = UP().get(), el = document.documentElement;
    el.style.setProperty('--up-scale', cfg.uiScale);
    el.dataset.upTheme = cfg.theme;
  }
  function setKey(key, raw, numeric) {
    const v = numeric ? Number(raw) : raw;
    if (key.startsWith('audio.')) UP().set({ audio: { [key.slice(6)]: v } }); else UP().set({ [key]: v });
  }
  function download(name, text) {
    if (globalThis.BRASFCMobile?.saveFile(name, text)) return;
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' })), a = document.createElement('a');
    a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  async function command(cmd, val) {
    toast = '';
    try {
      if (cmd === 'profile-save') { const name = UP().saveProfile(root.querySelector('[data-up-profile-name]')?.value); toast = 'Perfil "' + name + '" salvo.'; }
      else if (cmd === 'profile-load') { UP().loadProfile(val); toast = 'Perfil "' + val + '" aplicado.'; changed(); }
      else if (cmd === 'profile-delete') { UP().deleteProfile(val); toast = 'Perfil apagado.'; }
      else if (cmd === 'export') download('BRASFC-tela-de-jogo.json', UP().exportProfile('Meu perfil'));
      else if (cmd === 'reset') { UP().reset(); toast = 'Configurações restauradas.'; changed(); }
      else if (cmd === 'pack-remove') { await UP().packs.remove(val); toast = 'Pacote removido.'; changed(); }
    } catch (error) { toast = error.message || String(error); }
    rerender();
  }
  async function onFile(kind, file) {
    toast = '';
    try {
      if (!file) return;
      const text = await file.text();
      if (kind === 'profile') { UP().importProfile(text); toast = 'Perfil importado.'; }
      else { const { pack, problems } = await UP().packs.install(text, file.size); toast = 'Pacote "' + pack.name + '" instalado.' + (problems.length ? ' Ignorado: ' + problems.slice(0, 3).join('; ') + (problems.length > 3 ? '…' : '') : ''); }
      changed();
    } catch (error) { toast = error.message || String(error); }
    rerender();
  }
  function wire() {
    root.addEventListener('click', event => {
      const t = event.target;
      if (t.closest('[data-up-close]') && (t.matches('[data-up-close]') || t.closest('.upf-x'))) { close(); return; }
      const tabBtn = t.closest('[data-up-tab]'); if (tabBtn) { tab = tabBtn.dataset.upTab; toast = ''; rerender(); root.querySelector('[data-up-body]').scrollTop = 0; return; }
      const mode = t.closest('[data-up-mode]'); if (mode && !mode.disabled) { UP().set({ mode: mode.dataset.upMode }); changed(); rerender(); return; }
      const q = t.closest('[data-up-quality]'); if (q) { UP().set({ quality: q.dataset.upQuality }); changed(); rerender(); return; }
      const pick = t.closest('[data-up-pick]'); if (pick) { setKey(pick.dataset.upPick, pick.dataset.value); changed(false); rerender(); return; }
      const cmd = t.closest('[data-up-cmd]'); if (cmd) { command(cmd.dataset.upCmd, cmd.dataset.value); }
    });
    root.addEventListener('input', event => {
      const el = event.target.closest('[data-up-set]'); if (!el || el.type === 'checkbox' || el.tagName === 'SELECT') return;
      setKey(el.dataset.upSet, el.value, el.dataset.upNum);
      const out = root.querySelector('[data-up-out="' + el.dataset.upSet + '"]'); if (out) out.textContent = Math.round(Number(el.value) * 100) + '%';
      clearTimeout(wire.t); wire.t = setTimeout(() => changed(false), 120);
    });
    root.addEventListener('change', async event => {
      const el = event.target;
      if (el.matches('[data-up-file]')) { await onFile(el.dataset.upFile, el.files?.[0]); return; }
      if (el.matches('[data-up-pack]')) { await UP().packs.toggle(el.dataset.upPack, el.checked); changed(); rerender(); return; }
      if (el.matches('[data-up-set]') && (el.type === 'checkbox' || el.tagName === 'SELECT')) { setKey(el.dataset.upSet, el.type === 'checkbox' ? el.checked : el.value); changed(); }
    });
  }
  const onKey = event => { if (event.key === 'Escape' && root) { event.stopPropagation(); close(); } };
  function open(options = {}) {
    opts = options;
    if (root) close(false);
    root = document.createElement('div');
    root.className = 'upf-root';
    document.body.append(root);
    root.innerHTML = markup();
    wire();
    document.addEventListener('keydown', onKey, true);
    UP().packs.load().then(() => { if (tab === 'pacotes') rerender(); });
    startPreview();
    root.querySelector('.upf-tabs button.on')?.focus();
    const umx = opts.umx;
    if (umx && !UP().reduced()) { try { umx.animate(root.querySelector('.upf'), { y: 0, scale: 1, opacity: 1 }, { spring: 'smooth', from: { y: 24, scale: .97, opacity: 0 } }); } catch { /* sem animação */ } }
  }
  function close(notify = true) {
    document.removeEventListener('keydown', onKey, true);
    cancelAnimationFrame(raf); raf = 0;
    preview?.destroy(); preview = null;
    root?.remove(); root = null; toast = '';
    if (notify) opts.onClose?.();
  }
  applyRootStyle();
  return { open, close, get isOpen() { return Boolean(root); }, applyRootStyle };
})();
