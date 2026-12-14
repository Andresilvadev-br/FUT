/* BRASFC V2 · atualização cinematográfica.
 * Pop-up em tela cheia quando há versão nova: os números da versão giram até a nova, o jogador baixa
 * ali mesmo (o BRASFC-V2.exe baixa e confere o SHA-256 enquanto o anel enche), e no fim o jogo
 * reinicia sozinho, com contagem regressiva. Depois do reinício, uma vinheta confirma a versão nova.
 * Fora da janela do jogo (navegador), o botão leva à página de downloads.
 * Conversa com o lançador por chrome.webview: manda "atualizar"/"reiniciar" e recebe
 * "atualizacao:progresso:<décimos de %>", "atualizacao:pronta:<versão>", "atualizacao:nada:<versão>", "atualizacao:erro". */
globalThis.BrasfcUpdate = (() => {
  const FLAG = 'brasfc-v2:recem-atualizado';
  const esc = text => String(text ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const calm = () => document.documentElement.dataset.calm === '1' || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const lowFx = () => { try { return JSON.parse(localStorage.getItem('brasfc-v2:graficos') || '{}').profile === 'economico'; } catch { return false; } };
  const host = () => window.chrome?.webview || null;
  let silence = 0, heard = false;
  let root = null, opts = null, state = '', shown = 0, target = 0, raf = 0, countdown = 0, timer = 0, sparks = [], burst = 0;

  /* ---------- notas da release (corpo em markdown do GitHub) ---------- */
  function notes(body) {
    return String(body || '').split(/\r?\n/).map(line => line.trim()).filter(line => /^[-*•]\s+/.test(line))
      .map(line => line.replace(/^[-*•]\s+/, '').replace(/\*\*|__|`/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')).filter(Boolean).slice(0, 4);
  }
  const size = bytes => bytes > 0 ? (bytes / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' MB' : '';
  const when = iso => { const d = iso ? new Date(iso) : null; return d && !isNaN(d) ? d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '') : ''; };

  /* ---------- números da versão que giram como placar ---------- */
  function reel(from, to) {
    const a = String(from).split(''), b = String(to).split('');
    while (a.length < b.length) a.unshift(' ');
    return b.map((ch, i) => {
      if (!/\d/.test(ch)) return '<span class="upd-dot">' + esc(ch) + '</span>';
      const start = /\d/.test(a[i]) ? +a[i] : 0, end = +ch;
      const steps = []; let n = start; const turns = start === end ? 0 : 10 + ((end - start + 10) % 10);
      for (let k = 0; k <= turns; k++) { steps.push(n); n = (n + 1) % 10; }
      return '<span class="upd-reel" style="--n:' + (steps.length - 1) + ';--d:' + (i * 90) + 'ms"><span>' + steps.map(d => '<b>' + d + '</b>').join('') + '</span></span>';
    }).join('');
  }

  function stage(icon, label, key) { return '<li data-stage="' + key + '"><i>' + icon + '</i><span>' + label + '</span></li>'; }
  const RING = 2 * Math.PI * 86;

  function markup() {
    const o = opts, list = notes(o.body);
    return '<div class="upd" role="dialog" aria-modal="true" aria-labelledby="upd-title" data-state="found">' +
      '<canvas class="upd-fx" aria-hidden="true"></canvas><div class="upd-aurora" aria-hidden="true"></div><div class="upd-bars" aria-hidden="true"><i></i><i></i></div>' +
      '<section class="upd-card">' +
        '<div class="upd-edge" aria-hidden="true"></div>' +
        // Tela 1: versão nova encontrada.
        '<div class="upd-pane upd-found">' +
          '<p class="upd-kicker"><span class="upd-live"></span>Atualização disponível</p>' +
          '<div class="upd-version" aria-label="Versão ' + esc(o.latest) + '"><small>v</small>' + reel(o.current, o.latest) + '</div>' +
          '<p class="upd-from">Você está na ' + esc(o.current) + ' <span>›</span> chegou a <b>' + esc(o.latest) + '</b></p>' +
          '<h2 id="upd-title">' + esc(o.name || 'Versão ' + o.latest) + '</h2>' +
          (list.length ? '<ul class="upd-notes">' + list.map((item, i) => '<li style="--i:' + i + '">' + esc(item) + '</li>').join('') + '</ul>' : '') +
          '<div class="upd-chips">' + [size(o.bytes) && '<span>⬇ ' + size(o.bytes) + '</span>', when(o.date) && '<span>📅 ' + when(o.date) + '</span>', '<span>🔒 Conferido por SHA-256</span>'].filter(Boolean).join('') + '</div>' +
          '<footer class="upd-actions">' +
            (o.launcher ? '<button type="button" class="upd-go" data-upd="download"><span>Baixar e instalar</span></button>'
              : '<a class="upd-go" href="' + esc(o.page) + '" target="_blank" rel="noopener" data-upd="page"><span>Abrir página de downloads</span></a>') +
            '<button type="button" class="upd-later" data-upd="close">Agora não</button>' +
          '</footer>' +
          (o.launcher ? '' : '<p class="upd-hint">Pelo BRASFC-V2.exe a atualização baixa e instala sozinha.</p>') +
        '</div>' +
        // Tela 2: baixando, com anel de progresso.
        '<div class="upd-pane upd-busy">' +
          '<div class="upd-ring"><svg viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="updGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--accent)"/><stop offset="1" stop-color="#5ee7ff"/></linearGradient></defs>' +
            '<circle class="upd-track" cx="100" cy="100" r="86"/><circle class="upd-fill" cx="100" cy="100" r="86" style="stroke-dasharray:' + RING.toFixed(1) + ';stroke-dashoffset:' + RING.toFixed(1) + '"/>' +
            '<g class="upd-ticks">' + Array.from({ length: 60 }, (_, i) => '<line x1="100" y1="6" x2="100" y2="' + (i % 5 ? 10 : 14) + '" transform="rotate(' + i * 6 + ' 100 100)"/>').join('') + '</g></svg>' +
            '<div class="upd-pct"><b>0</b><small>%</small><span class="upd-check" aria-hidden="true"><svg viewBox="0 0 52 52"><path d="M14 27l8 8 16-18"/></svg></span></div></div>' +
          '<h2 class="upd-busy-title">Baixando a versão ' + esc(o.latest) + '</h2>' +
          '<ol class="upd-stages">' + stage('⬇', 'Baixando o jogo', 'down') + stage('🔒', 'Conferindo segurança', 'check') + stage('⚙', 'Instalando', 'install') + '</ol>' +
          '<p class="upd-wait">Pode continuar olhando: o jogo atual segue salvo e intacto.</p>' +
          '<footer class="upd-actions upd-ready-actions">' +
            '<button type="button" class="upd-go" data-upd="restart"><svg class="upd-count" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15"/></svg><span>Reiniciar agora</span></button>' +
            '<button type="button" class="upd-later" data-upd="close">Reiniciar depois</button>' +
          '</footer>' +
          '<footer class="upd-actions upd-error-actions">' +
            '<button type="button" class="upd-go" data-upd="download"><span>Tentar de novo</span></button>' +
            '<a class="upd-later" href="' + esc(o.page) + '" target="_blank" rel="noopener">Página de downloads</a>' +
          '</footer>' +
        '</div>' +
      '</section>' +
      // Tela 3: reiniciando (cortina).
      '<div class="upd-curtain" aria-hidden="true"><div class="upd-logo"><span>B</span></div><p>Reiniciando na versão ' + esc(o.latest) + '…</p></div>' +
    '</div>';
  }

  /* ---------- efeitos: partículas puxadas para o anel, explosão no fim ---------- */
  function fx() {
    raf = 0;
    if (!root?.isConnected) return;
    const canvas = root.querySelector('.upd-fx'), ctx = canvas.getContext('2d');
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, document.documentElement.dataset.mob ? 2.5 : 1.5);
    if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2, busy = state === 'busy';
    const rate = busy ? 3 : state === 'found' ? .8 : 0;
    for (let k = 0; k < rate; k++) if (Math.random() < rate / Math.ceil(rate)) {
      const a = Math.random() * Math.PI * 2, r = Math.max(w, h) * (.45 + Math.random() * .2);
      sparks.push(busy ? { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, vx: 0, vy: 0, life: 1, pull: 1, hue: Math.random() < .5 ? 0 : 1 }
        : { x: Math.random() * w, y: h + 10, vx: (Math.random() - .5) * .3, vy: -(.4 + Math.random() * .9), life: 1, pull: 0, hue: Math.random() < .7 ? 0 : 1 });
    }
    if (burst) {
      for (let k = 0; k < 140; k++) { const a = Math.random() * Math.PI * 2, v = 3 + Math.random() * 9; sparks.push({ x: cx, y: cy - 30, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1.4, pull: 0, drag: 1, hue: k % 3 ? 0 : 1 }); }
      burst = 0;
    }
    const accent = getComputedStyle(root).getPropertyValue('--accent').trim() || '#c5fb79';
    for (const p of sparks) {
      if (p.pull) { const dx = cx - p.x, dy = cy - 30 - p.y, d = Math.hypot(dx, dy) || 1; p.vx = p.vx * .9 + dx / d * 1.6; p.vy = p.vy * .9 + dy / d * 1.6; if (d < 95) p.life = 0; }
      if (p.drag) { p.vx *= .955; p.vy = p.vy * .955 + .08; }
      p.x += p.vx * 2; p.y += p.vy * 2; p.life -= p.pull ? .004 : p.drag ? .012 : .004;
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      ctx.fillStyle = p.hue ? '#5ee7ff' : accent;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.drag ? 2.4 : 1.6, 0, Math.PI * 2); ctx.fill();
      if (p.pull || p.drag) { ctx.globalAlpha *= .35; ctx.fillRect(p.x - p.vx * 3, p.y - p.vy * 3, 1.5, 1.5); }
    }
    ctx.globalAlpha = 1;
    sparks = sparks.filter(p => p.life > 0 && p.y > -40 && p.y < h + 40).slice(-700);
    // O número do anel persegue o valor real com suavidade.
    if (state === 'busy' || state === 'ready') {
      shown += (target - shown) * .08; if (Math.abs(target - shown) < .3) shown = target;
      paintRing();
    }
    raf = requestAnimationFrame(fx);
  }
  function paintRing() {
    const fill = root.querySelector('.upd-fill'), pct = root.querySelector('.upd-pct b');
    if (fill) fill.style.strokeDashoffset = (RING * (1 - shown / 1000)).toFixed(1);
    if (pct) pct.textContent = Math.floor(shown / 10);
  }
  function startFx() { if (!raf && !lowFx() && !calm()) raf = requestAnimationFrame(fx); }

  /* ---------- fluxo ---------- */
  function setState(next) {
    state = next;
    root.querySelector('.upd').dataset.state = next;
    const stages = root.querySelectorAll('.upd-stages li');
    const at = { busy: target >= 1000 ? 1 : 0, ready: 3, error: -1 }[next];
    stages.forEach((li, i) => { li.classList.toggle('done', at > i); li.classList.toggle('now', at === i); });
  }
  function download() {
    const webview = host();
    if (!webview) return;
    target = 0; shown = 0; heard = false; paintRing();
    setState('busy');
    root.querySelector('.upd-busy-title').textContent = 'Baixando a versão ' + opts.latest;
    root.querySelector('.upd-wait').textContent = 'Pode continuar olhando: o jogo atual segue salvo e intacto.';
    webview.postMessage('atualizar');
    // Lançador antigo (anterior à 1.4.0) não responde: ele atualiza sozinho ao abrir o jogo de novo.
    clearTimeout(silence);
    silence = setTimeout(() => {
      if (state !== 'busy' || heard) return;
      setState('error');
      root.querySelector('.upd-busy-title').textContent = 'Feche e abra o jogo para atualizar';
      root.querySelector('.upd-wait').textContent = 'Seu BRASFC-V2.exe baixa a versão nova sozinho na próxima abertura (e já passa a atualizar por aqui).';
    }, 5000);
  }
  function onHost(event) {
    const data = typeof event.data === 'string' ? event.data : '';
    if (!root || !data.startsWith('atualizacao:')) return;
    heard = true;
    const [, kind, value] = data.split(':');
    if (kind === 'progresso') {
      target = Math.max(target, Math.min(1000, +value || 0));
      if (calm() || lowFx()) { shown = target; paintRing(); }
      if (target >= 1000) setState('busy');
    } else if (kind === 'pronta' || kind === 'nada') ready(value || opts.latest);
    else if (kind === 'erro') {
      setState('error');
      root.querySelector('.upd-busy-title').textContent = 'A conexão falhou no meio do caminho';
    }
  }
  function ready(version) {
    target = 1000; shown = calm() || lowFx() ? 1000 : shown; paintRing();
    opts.latest = version;
    try { localStorage.setItem(FLAG, version); } catch { /* sem armazenamento */ }
    root.querySelector('.upd-busy-title').textContent = 'Versão ' + version + ' instalada!';
    root.querySelector('.upd-wait').textContent = 'Reiniciando sozinho em instantes para você entrar em campo com a versão nova.';
    setState('ready'); burst = 1;
    // Contagem regressiva no botão: reinicia sozinho.
    countdown = opts.celebrate ? 6 : 8;
    const ring = root.querySelector('.upd-count circle');
    if (ring) { ring.style.animation = 'none'; ring.getBoundingClientRect(); ring.style.animation = 'updCount ' + countdown + 's linear forwards'; }
    const label = root.querySelector('[data-upd="restart"] span');
    clearInterval(timer);
    const word = opts.celebrate ? 'Entrar em campo' : 'Reiniciar agora';
    const tick = () => { label.textContent = word + ' (' + countdown + ')'; if (countdown-- <= 0) { clearInterval(timer); restart(); } };
    tick(); timer = setInterval(tick, 1000);
  }
  async function restart() {
    clearInterval(timer);
    if (opts.celebrate) { close(); return; }
    if (state === 'restarting') return;
    setState('restarting');
    try { await opts.beforeRestart?.(); } catch { /* o save já foi gravado no último passo */ }
    setTimeout(() => { host()?.postMessage('reiniciar'); }, calm() ? 300 : 1700);
  }
  function close() {
    if (state === 'busy' || state === 'restarting') return;
    clearInterval(timer);
    const node = root;
    node.querySelector('.upd').classList.add('out');
    setTimeout(() => { node.remove(); if (root === node) { root = null; cancelAnimationFrame(raf); raf = 0; sparks = []; } }, calm() ? 0 : 420);
    opts.onClose?.();
    const done = finished; finished = null; done?.();
  }
  function click(event) {
    const action = event.target.closest('[data-upd]')?.dataset.upd;
    if (action === 'download') download();
    else if (action === 'restart') restart();
    else if (action === 'close') close();
    else if (action === 'page') setTimeout(close, 300);
  }
  function key(event) {
    if (!root) return;
    if (event.key === 'Escape') { event.stopPropagation(); close(); }
    if (event.key === 'Tab') { // Foco preso dentro do pop-up.
      const items = [...root.querySelectorAll('button, a[href]')].filter(el => el.offsetParent);
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  }
  let wired = false, finished = null;
  // options: { current, latest, name, body, date, bytes, page, launcher, beforeRestart, onClose }
  function open(options) {
    if (root) return;
    opts = options; state = 'found'; target = 0; shown = 0; sparks = [];
    root = document.createElement('div');
    root.className = 'upd-root';
    root.innerHTML = markup();
    document.body.append(root);
    root.addEventListener('click', click);
    if (!wired) { wired = true; document.addEventListener('keydown', key, true); host()?.addEventListener('message', onHost); }
    startFx();
    setTimeout(() => root?.querySelector('.upd-go')?.focus({ preventScroll: true }), calm() ? 0 : 900);
  }

  /* ---------- comemoração: o jogo abriu numa versão nova ----------
   * O app (exe, APK ou site) já se atualiza sozinho ao abrir, sem passar pelo pop-up. Na primeira abertura de cada
   * versão nova a mesma sequência toca do mesmo jeito: anel enchendo pelas etapas, explosão, "Versão X instalada!",
   * o que há de novo e um botão "Entrar em campo" com contagem regressiva. Devolve uma promessa que resolve ao fechar. */
  function celebrate({ from, to, name = '', items = [] }) {
    if (root) return Promise.resolve();
    open({ current: from || to, latest: to, name, body: '', page: '#', launcher: false, celebrate: true });
    return new Promise(resolve => {
      finished = resolve;
      const card = root.querySelector('.upd-busy');
      card.querySelector('.upd-error-actions')?.remove();
      card.querySelector('.upd-ready-actions .upd-later')?.remove();
      card.querySelector('.upd-ready-actions [data-upd="restart"] span').textContent = 'Entrar em campo';
      card.querySelector('.upd-busy-title').textContent = 'Atualizando para a versão ' + to;
      card.querySelector('.upd-wait').textContent = from && from !== to ? 'Da ' + from + ' para a ' + to + '. Seus jogos salvos continuam intactos.' : 'Seus jogos salvos continuam intactos.';
      if (items.length) card.querySelector('.upd-wait').insertAdjacentHTML('afterend', '<ul class="upd-notes upd-cele-notes">' + items.slice(0, 3).map((item, i) => '<li style="--i:' + i + '">' + esc(item) + '</li>').join('') + '</ul>');
      target = 0; shown = 0; paintRing(); setState('busy');
      // Download simulado em três atos (baixar, conferir, instalar), no ritmo do pop-up de verdade.
      // Sempre mostra o progresso (também no celular e no modo econômico); só o modo calmo encurta.
      const total = calm() ? 1400 : 2600, start = performance.now();
      const step = () => {
        if (!root || !opts.celebrate) return;
        const t = total ? Math.min(1, (performance.now() - start) / total) : 1;
        target = Math.round(1000 * (1 - Math.pow(1 - t, 2.2)));
        if (calm() || lowFx()) { shown = target; paintRing(); }
        const stages = root.querySelectorAll('.upd-stages li'), at = t < .45 ? 0 : t < .8 ? 1 : 2;
        stages.forEach((li, i) => { li.classList.toggle('done', at > i || t >= 1); li.classList.toggle('now', at === i && t < 1); });
        if (t < 1) { requestAnimationFrame(step); return; }
        setTimeout(() => {
          if (!root) return;
          ready(to);
          try { localStorage.removeItem(FLAG); } catch { /* sem armazenamento */ }
          root.querySelector('.upd-busy-title').textContent = 'Versão ' + to + ' instalada!';
          root.querySelector('.upd-wait').textContent = 'Tudo pronto. Bora para o campo com as novidades.';
        }, total ? 350 : 0);
      };
      requestAnimationFrame(step);
    });
  }

  /* ---------- vinheta depois do reinício ---------- */
  // version: a versão que o lançador acabou de baixar (#atualizado=); current: a versão que abriu agora.
  function welcome(version, current) {
    let flagged = '';
    try { flagged = localStorage.getItem(FLAG) || ''; } catch { /* sem armazenamento */ }
    if (!version && flagged && flagged === current) version = flagged;
    try { localStorage.removeItem(FLAG); } catch { /* sem armazenamento */ }
    if (!version) return false;
    const node = document.createElement('div');
    node.className = 'upd-welcome';
    node.setAttribute('role', 'status');
    node.innerHTML = '<div class="upd-welcome-in"><p>Atualizado com sucesso</p><strong><small>v</small>' + reel('0.0.0', version) + '</strong><span class="upd-sweep" aria-hidden="true"></span></div>';
    document.body.append(node);
    setTimeout(() => node.classList.add('out'), calm() ? 1600 : 3000);
    setTimeout(() => node.remove(), calm() ? 1700 : 3600);
    return true;
  }
  return { open, welcome, celebrate, get open_() { return !!root; } };
})();
