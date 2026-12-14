/* BRASFC V2 · Premium Motion — camada cinematográfica sobre o Ultra Motion X.
 *
 * Tudo aqui usa o motor do Ultra Motion X (UMX):
 *  • quadros: MotionScheduler (laço só enquanto há cena, delta-time real, pausa com a janela oculta,
 *    igual em 60–500 Hz) — as cenas em canvas são tarefas dele, com limite de FPS opcional;
 *  • molas: Animator (keyframes no compositor/GPU) para logotipo, cartões e janelas;
 *  • partículas: EffectsLayer (converge/burst/wave), com densidade pelo MotionBudget;
 *  • perfis: MotionBudget (ultra/balanced/performance) + PerformanceGovernor/hardwareTier na detecção;
 *  • coreografia honesta: MotionDirector — "Salvo" e "Sua história começa agora" só aparecem depois
 *    da confirmação real (save gravado, etapas concluídas).
 * Sons: sintetizados na hora com Web Audio (nenhum arquivo, 100% offline). */
(function () {
  'use strict';

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const outCubic = t => 1 - Math.pow(1 - t, 3);
  const inOutCubic = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const outExpo = t => t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const node = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const okColor = c => /^#[0-9a-f]{6}$/i.test(c || '') ? c : '#1c7f6c';
  const rgb = hex => { const n = parseInt(okColor(hex).slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const rgba = (hex, a) => 'rgba(' + rgb(hex).join(',') + ',' + a + ')';
  // Tinta legível sobre a cor do clube: escura em cores claras (branco, amarelo), branca nas escuras.
  const inkOn = hex => { const [r, g, b] = rgb(hex); return r * .299 + g * .587 + b * .114 > 150 ? '#141a21' : '#ffffff'; };
  // Silhueta do técnico (cabeça, ombros, gola e gravata), pintada com a tinta do escudo.
  const COACH_ICON = '<svg class="coach-svg" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="22" r="11" fill="currentColor"/>' +
    '<path d="M12 60c0-12 8.5-20 20-20s20 8 20 20z" fill="currentColor"/><path d="M26 41l6 7 6-7" fill="none" stroke="var(--av-bg)" stroke-width="2.4" stroke-linejoin="round"/>' +
    '<path d="M32 48l-2.6 4 2.6 8 2.6-8z" fill="var(--av-bg)"/></svg>';
  // Cor do clube legível sobre o fundo escuro (escudos pretos/azul-marinho viram um tom claro do mesmo matiz).
  function glowColor(hex) {
    let [r, g, b] = rgb(hex);
    const light = (Math.max(r, g, b) + Math.min(r, g, b)) / 510;
    if (light < .45) { const k = (.62 - light) * 1.6; r = lerp(r, 235, k); g = lerp(g, 240, k); b = lerp(b, 248, k); }
    return '#' + [r, g, b].map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
  }

  /* ---------- perfis gráficos ---------- */
  const PROFILES = {
    economico: { label: 'Econômico', hint: 'Para PCs modestos: sem partículas nem efeitos de luz, animações curtas.', particles: 0, effects: 0, intensity: .6, sound: true, opening: false, fps: 60 },
    equilibrado: { label: 'Equilibrado', hint: 'Partículas leves e luzes, na taxa do monitor.', particles: .4, effects: .6, intensity: .85, sound: true, opening: true, fps: 0 },
    premium: { label: 'Premium', hint: 'Todos os efeitos, partículas e iluminação dinâmica.', particles: 1, effects: 1, intensity: 1, sound: true, opening: true, fps: 0 },
    cinematic: { label: 'Ultra Cinematic', hint: 'Premium com mais partículas, desfoque de movimento e cenas mais longas.', particles: 1.6, effects: 1, intensity: 1.2, sound: true, opening: true, fps: 0 }
  };
  const PROFILE_KEYS = Object.keys(PROFILES);
  const FIELDS = ['particles', 'effects', 'intensity', 'sound', 'opening', 'fps'];
  const STORE = 'brasfc-v2:graficos', SEEN = 'brasfc-v2:novidades-vistas';

  function create({ umx = null, version = '0.0.0', changelog = [], crest = () => '', shirt = () => '' } = {}) {
    const U = window.UltraMotionX || {};
    const osReduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    // Movimento reduzido: pedido pelo Windows ou ligado em Gráficos e animações.
    const isReduced = () => osReduced || settings?.calm === true;
    const layer = document.createElement('div');
    layer.className = 'cine-layer';
    layer.setAttribute('aria-live', 'polite');
    document.body.appendChild(layer);
    // Filtro de desfoque de movimento horizontal (só Ultra Cinematic usa).

    /* ---------- configurações ---------- */
    function detect() {
      if (osReduced) return { profile: 'economico', gpu: '', tier: 'performance' };
      try {
        const probe = U.probeGpu ? U.probeGpu(document) : { gpu: '', software: false };
        const tier = U.hardwareTier ? U.hardwareTier({ cores: navigator.hardwareConcurrency || 4, memoryGB: navigator.deviceMemory || 4, gpu: probe.gpu, software: probe.software }) : 'balanced';
        return { profile: { ultra: 'premium', balanced: 'equilibrado', performance: 'economico' }[tier] || 'equilibrado', gpu: probe.gpu, tier };
      } catch { return { profile: 'equilibrado', gpu: '', tier: 'balanced' }; }
    }
    let hardware = null;
    function load() {
      let saved = null;
      try { saved = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch { saved = null; }
      if (saved && PROFILES[saved.profile]) return { ...PROFILES[saved.profile], volume: .7, ...saved };
      hardware = detect();
      return { ...PROFILES[hardware.profile], profile: hardware.profile, volume: .7, auto: true };
    }
    let settings = load();
    function custom() { const base = PROFILES[settings.profile]; return FIELDS.some(key => base[key] !== settings[key]); }
    function apply() {
      const root = document.documentElement;
      root.dataset.fx = settings.profile;
      root.dataset.calm = isReduced() ? '1' : '0';
      root.dataset.fxEffects = settings.effects > 0 ? '1' : '0';
      root.style.setProperty('--fx-i', String(settings.intensity));
      // O orçamento do UMX segue os ajustes: sem partículas nem efeitos → performance; parcial → balanced.
      const tier = settings.particles <= 0 && settings.effects <= 0 ? 'performance' : settings.particles < 1 || settings.effects < 1 ? 'balanced' : 'ultra';
      try { umx?.budget.setProfile(tier, { persist: false, source: 'brasfc' }); } catch { /* sem orçamento */ }
      sound.volume(settings.sound ? settings.volume : 0);
    }
    function save(changes) {
      settings = { ...settings, ...changes };
      delete settings.auto;
      try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch { /* sem armazenamento */ }
      apply();
    }
    function useProfile(id) { if (PROFILES[id]) save({ ...PROFILES[id], profile: id }); }
    const dur = ms => Math.round(ms * Math.max(.5, settings.intensity));
    const fxOn = () => settings.effects > 0;

    /* ---------- quadros (MotionScheduler do UMX) ---------- */
    // Laço de uma cena: update(dt, tempo) a cada quadro do monitor; render() respeita o limite de FPS.
    function loop(update, render) {
      let alive = true, last = -1e9, time = 0;
      const gate = now => {
        const cap = settings.fps > 0 ? 1000 / settings.fps : 0;
        if (cap && now - last < cap - .6) return false;
        last = now;
        return true;
      };
      if (umx) {
        const task = { update: dt => { time += dt; update(dt, time); return alive; }, render: now => { if (alive && gate(now)) render(time); } };
        umx.scheduler.add(task);
        return () => { alive = false; umx.scheduler.remove(task); };
      }
      let previous = performance.now(), frameId;
      const frame = now => {
        if (!alive) return;
        const dt = Math.min(.05, (now - previous) / 1000); previous = now; time += dt;
        update(dt, time);
        if (gate(now)) render(time);
        frameId = requestAnimationFrame(frame);
      };
      frameId = requestAnimationFrame(frame);
      return () => { alive = false; cancelAnimationFrame(frameId); };
    }
    function refresh() {
      const stats = umx?.scheduler.stats.summary();
      return stats && stats.samples >= 8 ? stats : null;
    }
    // Molas do UMX (compositor). Sem o motor, aplica o estado final.
    function spring(el, props, opts = {}) {
      if (!el) return Promise.resolve();
      if (umx && !isReduced()) {
        try { return umx.animate(el, props, { spring: 'gentle', ...opts }).finished.then(() => {}, () => {}); } catch { /* cai no estado final */ }
      }
      const t = [];
      if ('x' in props || 'y' in props) el.style.translate = (props.x || 0) + 'px ' + (props.y || 0) + 'px';
      if ('scale' in props) el.style.scale = String(props.scale);
      if ('opacity' in props) el.style.opacity = String(props.opacity);
      return Promise.resolve(t);
    }
    function particles(kind, opts) {
      if (!umx?.effects || settings.particles <= 0 || isReduced()) return;
      const count = opts.count ? Math.round(opts.count * Math.max(.3, settings.particles)) : undefined;
      try { umx.effects[kind]({ ...opts, ...(count ? { count } : {}) }); } catch { /* sem efeito */ }
    }
    function center(el) { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }

    /* ---------- canvas de cena ---------- */
    function stage(host, scene) {
      const canvas = document.createElement('canvas');
      canvas.className = 'cine-canvas';
      // Escurecimento, vinheta e clarão são camadas CSS (só opacidade, feita pela placa de vídeo), não pintura no canvas.
      const shade = node('<div class="cine-shade"><i class="dim"></i><i class="vig"></i><i class="flash"></i></div>');
      host.prepend(shade); host.prepend(canvas);
      const [dimEl, , flashEl] = shade.children;
      const ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
      if (!ctx) {
        canvas.remove();
        return { canvas, stop: () => shade.remove() };
      }
      let w = 0, h = 0, dpr = 1, zoom = -1, dim = -1, flash = -1;
      const size = () => {
        // Resolução do cenário pelo perfil e com teto de pixels: é fundo de atmosfera, não precisa de 4K.
        const cap = { economico: .6, equilibrado: .8, premium: 1, cinematic: 1.25 }[settings.profile] ?? 1;
        // Celular: tela pequena, densidade alta; o teto de pixels abaixo já segura o custo.
        const capMob = document.documentElement.dataset.mob ? Math.max(cap * 2, 1.6) : cap;
        w = host.clientWidth || innerWidth; h = host.clientHeight || innerHeight;
        dpr = Math.min(window.devicePixelRatio || 1, capMob, Math.sqrt(2.2e6 / Math.max(1, w * h)));
        canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
        scene.resize?.(w, h, dpr);
      };
      size();
      addEventListener('resize', size);
      const set = (el, value, last) => { if (Math.abs(value - last) <= .002 && !(value === 0 && last !== 0)) return last; el.style.opacity = value.toFixed(3); return value; };
      const stop = loop((dt, t) => scene.update?.(dt, t), t => {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); scene.draw(ctx, t, w, h);
        // Câmera no compositor: o canvas inteiro é ampliado por transform.
        const z = 1 + .07 * scene.push + 2.2 * scene.rush * scene.rush;
        if (Math.abs(z - zoom) > .0005) { canvas.style.transform = 'scale(' + z.toFixed(4) + ')'; zoom = z; }
        dim = set(dimEl, scene.dim, dim);
        flash = set(flashEl, scene.flash, flash);
      });
      return { canvas, stop() { stop(); removeEventListener('resize', size); canvas.width = canvas.height = 0; canvas.remove(); shade.remove(); } };
    }

    /* ---------- estádio (abertura e "O início") ---------- */
    function stadiumScene({ accent = '#c5fb79', club = null, tunnel = false } = {}) {
      const towers = [[.07, .12], [.28, .05], [.72, .05], [.93, .12]];
      const tint = club ? glowColor(club) : '#9cc8ff';
      let crowd = null, dust = [], W = 0, H = 0;
      const scene = { light: 0, lines: 0, tactics: 0, flash: 0, push: 0, rush: 0, dim: 0, towerOn: [0, 0, 0, 0] };
      scene.resize = (w, h, dpr = 1) => {
        W = w; H = h; scene.dpr = dpr; cache = null;
        // Torcida: pontinhos coloridos pré-desenhados uma vez (barato por quadro).
        crowd = document.createElement('canvas');
        crowd.width = Math.max(1, Math.round(w * dpr)); crowd.height = Math.max(1, Math.round(h * .3 * dpr));
        const c = crowd.getContext('2d');
        const n = Math.round(crowd.width * crowd.height / 26);
        for (let i = 0; i < n; i++) {
          const x = Math.random() * crowd.width, y = Math.random() * crowd.height;
          const pick = Math.random();
          c.fillStyle = pick < .45 ? 'rgba(220,230,245,.55)' : pick < .7 ? rgba(tint, .6) : pick < .85 ? 'rgba(255,214,120,.45)' : 'rgba(120,140,170,.4)';
          c.fillRect(x, y, 1.6, 1.6);
        }
        const count = Math.round(150 * settings.particles);
        dust = Array.from({ length: count }, () => ({ x: Math.random() * w, y: Math.random() * h * .9, r: .6 + Math.random() * 1.8, v: 4 + Math.random() * 14, p: Math.random() * 6.28 }));
      };
      scene.update = dt => { for (const d of dust) { d.y -= d.v * dt * .4; d.x += Math.sin(d.p += dt * .6) * dt * 6; if (d.y < 0) { d.y = H * .9; d.x = Math.random() * W; } } };
      const horizon = h => h * .47;
      const project = (u, v, w, h) => {
        const top = horizon(h), bottom = h * 1.04;
        const y = top + (bottom - top) * Math.pow(v, 1.32);
        const half = lerp(w * .19, w * .66, Math.pow(v, 1.32));
        return [w / 2 + (u - .5) * 2 * half, y];
      };
      const pitchLines = () => {
        const lines = [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]], [[0, .5], [1, .5]]];
        const circle = [];
        for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2; circle.push([.5 + Math.cos(a) * .13, .5 + Math.sin(a) * .09]); }
        lines.push(circle);
        lines.push([[.2, 0], [.2, .16], [.8, .16], [.8, 0]], [[.2, 1], [.2, .84], [.8, .84], [.8, 1]]);
        lines.push([[.37, 0], [.37, .06], [.63, .06], [.63, 0]], [[.37, 1], [.37, .94], [.63, .94], [.63, 1]]);
        return lines;
      };
      const LINES = pitchLines();
      const MARKS = [[.3, .3, 'x'], [.5, .26, 'o'], [.7, .3, 'x'], [.24, .55, 'o'], [.5, .6, 'x'], [.76, .55, 'o'], [.42, .78, 'x'], [.58, .78, 'x']];
      const ARROWS = [[[.3, .3], [.38, .45], [.5, .6]], [[.7, .3], [.66, .5], [.58, .78]], [[.24, .55], [.32, .7], [.42, .78]]];
      function path(ctx, pts, w, h, progress = 1) {
        // Desenha até "progress" do comprimento (linhas sendo traçadas).
        const P = pts.map(([u, v]) => project(u, v, w, h));
        let total = 0;
        for (let i = 1; i < P.length; i++) total += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
        let left = total * progress;
        ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]);
        for (let i = 1; i < P.length && left > 0; i++) {
          const len = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
          const k = Math.min(1, left / len);
          ctx.lineTo(lerp(P[i - 1][0], P[i][0], k), lerp(P[i - 1][1], P[i][1], k));
          left -= len;
        }
        ctx.stroke();
        return P;
      }
      // Cenário parado (céu, arquibancada, gramado, linhas prontas e refletores acesos) fica num canvas guardado
      // e só é redesenhado quando a luz muda; por quadro sobra copiar a imagem e desenhar o que se mexe.
      let cache = null, cacheKey = '';
      const backdrop = (w, h, dpr, key, L, withLines, withTowers) => {
        if (!cache || cache.width !== Math.round(w * dpr) || cache.height !== Math.round(h * dpr)) { cache = document.createElement('canvas'); cache.width = Math.round(w * dpr); cache.height = Math.round(h * dpr); cacheKey = ''; }
        if (key === cacheKey) return cache;
        cacheKey = key;
        const c = cache.getContext('2d', { alpha: false });
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        const sky = c.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#020409'); sky.addColorStop(.45, lerpColor('#05080f', '#0b1626', L)); sky.addColorStop(1, '#03060a');
        c.fillStyle = sky; c.fillRect(0, 0, w, h);
        const top = h * .15, base = horizon(h);
        c.fillStyle = '#060a11';
        c.beginPath(); c.moveTo(-w * .1, base); c.quadraticCurveTo(w / 2, top - h * .05, w * 1.1, base); c.lineTo(w * 1.1, base + 2); c.lineTo(-w * .1, base + 2); c.fill();
        if (crowd) {
          c.save(); c.globalAlpha = .15 + .6 * L;
          c.beginPath(); c.moveTo(-w * .1, base); c.quadraticCurveTo(w / 2, top + h * .02, w * 1.1, base); c.closePath(); c.clip();
          c.drawImage(crowd, 0, base - crowd.height * (w / crowd.width), w, crowd.height * (w / crowd.width));
          c.restore();
        }
        const far = project(0, 0, w, h), farR = project(1, 0, w, h), near = project(0, 1, w, h), nearR = project(1, 1, w, h);
        const grass = c.createLinearGradient(0, far[1], 0, h);
        grass.addColorStop(0, lerpColor('#04100a', '#1d5a2c', L)); grass.addColorStop(1, lerpColor('#020804', '#0e3a1a', L));
        c.fillStyle = grass;
        c.beginPath(); c.moveTo(far[0] - w * .04, far[1]); c.lineTo(farR[0] + w * .04, farR[1]); c.lineTo(nearR[0] + w * .2, nearR[1]); c.lineTo(near[0] - w * .2, near[1]); c.fill();
        c.fillStyle = 'rgba(255,255,255,' + (.035 * L) + ')';
        for (let i = 0; i < 12; i += 2) {
          const a = project(0, i / 12, w, h), b = project(1, i / 12, w, h), d2 = project(1, (i + 1) / 12, w, h), e = project(0, (i + 1) / 12, w, h);
          c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d2[0], d2[1]); c.lineTo(e[0], e[1]); c.fill();
        }
        if (withLines) { lineStyle(c, L); LINES.forEach(line => path(c, line, w, h, 1)); }
        if (withTowers) { c.globalCompositeOperation = 'lighter'; towers.forEach((tw, i) => drawTower(c, tw, 1, w, h)); c.globalCompositeOperation = 'source-over'; }
        return cache;
      };
      const lineStyle = (c, L) => { c.strokeStyle = 'rgba(236,244,255,' + (.35 + .5 * L) + ')'; c.lineWidth = 1.6; c.lineCap = 'round'; c.lineJoin = 'round'; };
      function drawTower(c, [u, v], on, w, h) {
        const x = u * w, y = v * h, pw = w * .05, ph = h * .035;
        if (fxOn()) {
          const cone = c.createLinearGradient(x, y, w / 2, h * .8);
          cone.addColorStop(0, 'rgba(190,215,255,' + (.16 * on) + ')'); cone.addColorStop(1, 'rgba(190,215,255,0)');
          c.fillStyle = cone;
          c.beginPath(); c.moveTo(x - pw * .5, y); c.lineTo(x + pw * .5, y); c.lineTo(w * (.5 + (u - .5) * .2) + w * .22, h * .95); c.lineTo(w * (.5 + (u - .5) * .2) - w * .22, h * .95); c.fill();
        }
        const halo = c.createRadialGradient(x, y, 0, x, y, h * (.06 + .1 * on));
        halo.addColorStop(0, 'rgba(235,244,255,' + (.9 * on) + ')'); halo.addColorStop(.25, 'rgba(160,200,255,' + (.35 * on) + ')'); halo.addColorStop(1, 'rgba(120,170,255,0)');
        c.fillStyle = halo; c.fillRect(x - h * .2, y - h * .2, h * .4, h * .4);
        c.fillStyle = 'rgba(255,255,255,' + (.85 * on) + ')';
        for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) {
          if ((r * 6 + k) / 18 > on * 1.05) continue;
          c.fillRect(x - pw / 2 + k * pw / 6 + 1, y - ph / 2 + r * ph / 3 + 1, pw / 6 - 2, ph / 3 - 2);
        }
      }
      scene.draw = (ctx, t, w, h) => {
        const L = scene.light;
        const linesDone = scene.lines * 1.4 - (LINES.length - 1) * .06 >= 1;
        const towersDone = scene.towerOn.every(on => on >= 1);
        // Luz em degraus de 1/40: imperceptível e evita redesenhar o cenário a cada quadro.
        const key = Math.round(L * 40) + '|' + (linesDone ? 1 : 0) + '|' + (towersDone ? 1 : 0) + '|' + (fxOn() ? 1 : 0);
        ctx.drawImage(backdrop(w, h, scene.dpr || 1, key, Math.round(L * 40) / 40, linesDone, towersDone), 0, 0, w, h);
        if (scene.lines > 0 && !linesDone) { lineStyle(ctx, L); LINES.forEach((line, i) => path(ctx, line, w, h, clamp(scene.lines * 1.4 - i * .06))); }
        // Prancheta: marcações e setas de giz (o brilho é um traço largo e transparente, sem shadowBlur).
        if (scene.tactics > 0) {
          ctx.save(); ctx.strokeStyle = accent; ctx.lineCap = 'round';
          const passes = fxOn() ? [[7, .18], [2.2, 1]] : [[2.2, 1]];
          for (const [width, alpha] of passes) {
            ctx.globalAlpha = scene.tactics * alpha; ctx.lineWidth = width; ctx.setLineDash([]);
            MARKS.forEach(([u, v, kind], i) => {
              const k = clamp(scene.tactics * 3 - i * .18); if (k <= 0) return;
              const [x, y] = project(u, v, w, h), s = (5 + 7 * v) * k;
              ctx.beginPath();
              if (kind === 'x') { ctx.moveTo(x - s, y - s * .6); ctx.lineTo(x + s, y + s * .6); ctx.moveTo(x + s, y - s * .6); ctx.lineTo(x - s, y + s * .6); }
              else ctx.ellipse(x, y, s, s * .6, 0, 0, Math.PI * 2);
              ctx.stroke();
            });
            ctx.setLineDash([7, 6]);
            ARROWS.forEach((arrow, i) => {
              const k = clamp(scene.tactics * 2.2 - .5 - i * .25); if (k <= 0) return;
              const P = path(ctx, arrow, w, h, k);
              if (k >= 1) {
                const [a, b] = [P[P.length - 2], P[P.length - 1]], ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
                ctx.setLineDash([]); ctx.beginPath();
                ctx.moveTo(b[0] - Math.cos(ang - .5) * 11, b[1] - Math.sin(ang - .5) * 11); ctx.lineTo(b[0], b[1]); ctx.lineTo(b[0] - Math.cos(ang + .5) * 11, b[1] - Math.sin(ang + .5) * 11);
                ctx.stroke(); ctx.setLineDash([7, 6]);
              }
            });
          }
          ctx.restore();
        }
        ctx.globalCompositeOperation = 'lighter';
        if (!towersDone) towers.forEach((tw, i) => { const on = scene.towerOn[i]; if (on > 0) drawTower(ctx, tw, on, w, h); });
        // Poeira nos fachos de luz (quadradinhos: bem mais baratos que círculos).
        if (dust.length && L > 0) {
          for (const d of dust) {
            ctx.fillStyle = 'rgba(210,228,255,' + (L * (.25 + .5 * Math.sin(d.p) ** 2) * .55).toFixed(3) + ')';
            ctx.fillRect(d.x - d.r * .5, d.y - d.r * .5, d.r, d.r);
          }
        }
        // Túnel ("O início"): paredes com faixas de luz na cor do clube correndo para trás.
        if (tunnel) {
          ctx.globalCompositeOperation = 'source-over';
          const mx = w / 2, my = h * .5, ow = w * .3 * (1 + scene.rush * 3), oh = h * .42 * (1 + scene.rush * 3);
          ctx.fillStyle = 'rgba(4,6,10,' + (1 - scene.rush) + ')';
          ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.rect(mx + ow / 2, my - oh / 2, -ow, oh); ctx.fill('evenodd');
          ctx.globalCompositeOperation = 'lighter';
          for (let k = 0; k < 9; k++) {
            const z = ((k / 9 + t * .09 * (1 + scene.rush * 8)) % 1);
            const s = .3 + z * z * 2.2, a = z * (1 - scene.rush) * .55;
            ctx.strokeStyle = rgba(tint, a); ctx.lineWidth = 1 + z * 5;
            ctx.strokeRect(mx - ow / 2 * s, my - oh / 2 * s, ow * s, oh * s);
          }
        }
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
      };
      return scene;
    }
    function lerpColor(a, b, t) {
      const A = rgb(a), B = rgb(b);
      return 'rgb(' + A.map((v, i) => Math.round(lerp(v, B[i], clamp(t)))).join(',') + ')';
    }

    /* ---------- sons sintetizados ---------- */
    const sound = (() => {
      let ac = null, master = null, noiseBuffer = null, level = .7;
      function ctx() {
        if (level <= 0) return null;
        try {
          if (!ac) {
            ac = new (window.AudioContext || window.webkitAudioContext)();
            master = ac.createGain(); master.gain.value = level; master.connect(ac.destination);
            noiseBuffer = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
            const data = noiseBuffer.getChannelData(0);
            for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
          }
          if (ac.state === 'suspended') ac.resume().catch(() => {});
          return ac.state === 'closed' ? null : ac;
        } catch { return null; }
      }
      // O som precisa de um gesto do usuário em navegadores comuns; na janela do jogo já vem liberado.
      addEventListener('pointerdown', () => { if (ac?.state === 'suspended') ac.resume().catch(() => {}); }, { capture: true });
      function env(gain, at, attack, hold, release, peak) {
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(Math.max(.0002, peak), at + attack);
        gain.gain.setValueAtTime(Math.max(.0002, peak), at + attack + hold);
        gain.gain.exponentialRampToValueAtTime(.0001, at + attack + hold + release);
      }
      function tone(freq, at, len, { type = 'sine', gain = .2, attack = .01, release = .3, to = 0, detune = 0, filter = 0 } = {}) {
        const c = ctx(); if (!c) return;
        const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
        o.type = type; o.frequency.setValueAtTime(freq, t); o.detune.value = detune;
        if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
        let out = o;
        if (filter) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filter; o.connect(f); out = f; }
        out.connect(g); g.connect(master);
        env(g, t, attack, Math.max(0, len - attack - release), release, gain);
        o.start(t); o.stop(t + len + .05);
      }
      function noise(at, len, { type = 'bandpass', freq = 1000, to = 0, q = 1, gain = .2, attack = .02, release = .3 } = {}) {
        const c = ctx(); if (!c) return;
        const t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
        s.buffer = noiseBuffer; s.loop = true;
        f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
        if (to) f.frequency.exponentialRampToValueAtTime(to, t + len);
        s.connect(f); f.connect(g); g.connect(master);
        env(g, t, attack, Math.max(0, len - attack - release), release, gain);
        s.start(t, Math.random()); s.stop(t + len + .05);
      }
      const api = {
        volume(v) { level = v; if (master && ac) master.gain.setTargetAtTime(Math.max(0, v), ac.currentTime, .05); },
        whoosh: (at = 0, len = .6) => noise(at, len, { freq: 350, to: 2600, q: .8, gain: .16, attack: len * .5, release: len * .45 }),
        impact: (at = 0, g = 1) => { tone(62, at, 1.1, { gain: .55 * g, to: 32, release: .9 }); noise(at, .35, { type: 'lowpass', freq: 900, gain: .3 * g, attack: .003, release: .3 }); },
        clunk: (at = 0) => { tone(96, at, .25, { type: 'triangle', gain: .12, to: 60, release: .2 }); noise(at, .06, { type: 'highpass', freq: 2400, gain: .07, attack: .002, release: .05 }); },
        riser: (at = 0, len = 1.2) => { noise(at, len, { freq: 260, to: 5200, q: 1.4, gain: .14, attack: len * .9, release: .08 }); tone(110, at, len, { type: 'sawtooth', gain: .035, to: 440, attack: len * .9, release: .08, filter: 1800 }); },
        shimmer: (at = 0) => [1320, 1760, 2640, 3520].forEach((f, i) => tone(f, at + i * .05, 1.2, { gain: .05, attack: .01, release: 1 })),
        pad: (at = 0, len = 4, notes = [130.8, 196, 261.6]) => notes.forEach(f => { tone(f, at, len, { type: 'sawtooth', gain: .045, attack: len * .35, release: len * .35, filter: 900, detune: -7 }); tone(f, at, len, { type: 'sawtooth', gain: .045, attack: len * .35, release: len * .35, filter: 900, detune: 7 }); }),
        crowd: (at = 0, len = 2.5, g = 1) => { noise(at, len, { freq: 900, q: .5, gain: .12 * g, attack: len * .4, release: len * .45 }); noise(at, len, { freq: 2600, q: .9, gain: .05 * g, attack: len * .5, release: len * .4 }); },
        roar: (at = 0) => { noise(at, 2, { freq: 1100, q: .6, gain: .24, attack: .12, release: 1.4 }); noise(at, 2, { freq: 2800, q: 1, gain: .1, attack: .15, release: 1.3 }); },
        whistle: (at = 0) => { tone(2950, at, .22, { type: 'triangle', gain: .09, release: .05 }); tone(2950, at + .3, .5, { type: 'triangle', gain: .09, release: .1 }); },
        chime: (at = 0) => { tone(880, at, .5, { type: 'triangle', gain: .1, release: .4 }); tone(1318.5, at + .1, .7, { type: 'triangle', gain: .1, release: .6 }); },
        stamp: (at = 0) => { tone(140, at, .3, { gain: .3, to: 60, release: .25 }); noise(at, .12, { type: 'lowpass', freq: 1600, gain: .2, attack: .002, release: .1 }); },
        drumroll: (at = 0, len = 1.2) => { for (let k = 0; k < len / .055; k++) noise(at + k * .055, .05, { type: 'bandpass', freq: 220, q: .7, gain: .05 + .12 * k * .055 / len, attack: .003, release: .04 }); },
        fanfare: (at = 0) => [[261.6, 329.6, 392], [293.7, 370, 440], [392, 493.9, 587.3, 784]].forEach((chord, i) => chord.forEach(f => tone(f, at + i * .32, i === 2 ? 1.6 : .3, { type: 'sawtooth', gain: .05, attack: .02, release: i === 2 ? 1.2 : .1, filter: 2400 }))),
        down: (at = 0) => [392, 349.2, 311.1, 261.6].forEach((f, i) => tone(f, at + i * .26, .6, { type: 'triangle', gain: .08, release: .45 })),
        tick: (at = 0) => tone(1800, at, .04, { type: 'square', gain: .025, attack: .002, release: .03 })
      };
      return api;
    })();
    const sfx = (name, ...args) => { if (settings.sound && !osReduced) try { sound[name](...args); } catch { /* sem som */ } };
    apply();

    /* ---------- abertura cinematográfica ---------- */
    async function opening({ ready = Promise.resolve(), status = () => '' } = {}) {
      if (!settings.opening || isReduced()) { await ready; return false; }
      const host = node('<div class="cine-full cine-opening" role="img" aria-label="Abertura do BRASFC V2">' +
        '<div class="cine-logo"><span class="cine-mark">B</span><span class="cine-word">BRASFC <b>V2</b></span></div>' +
        '<p class="cine-tag">O jogo de gestão de futebol brasileiro</p><p class="cine-status"></p>' +
        '<button type="button" class="cine-skip">Pular abertura <kbd>Esc</kbd></button></div>');
      layer.appendChild(host);
      const scene = stadiumScene({}), view = stage(host, scene);
      const logo = host.querySelector('.cine-logo'), tag = host.querySelector('.cine-tag'), statusLine = host.querySelector('.cine-status');
      let done = false, skipped = false;
      ready.then(() => { done = true; }, () => { done = true; });
      const skip = () => { skipped = true; };
      const onKey = event => { if (['Escape', 'Enter', ' '].includes(event.key)) { event.preventDefault(); skip(); } };
      host.addEventListener('click', skip);
      addEventListener('keydown', onKey, true);
      sfx('pad', 0, 7.6, [98, 146.8, 196]);
      towersSound();
      sfx('whoosh', 2, .7); sfx('riser', 3.1, 1.3);
      const start = performance.now();
      let logoShown = false;
      // A linha do tempo é guiada pelo relógio real; a cena desenha em qualquer taxa de quadros.
      const timeline = loop(() => {
        const t = (performance.now() - start) / 1000;
        scene.towerOn = [0, 1, 2, 3].map(i => outCubic(seg(t, .3 + i * .38, .9 + i * .38)) * (1 - .25 * Math.max(0, Math.sin(t * 40 + i)) * seg(t, .3 + i * .38, .6 + i * .38) * (1 - seg(t, .6 + i * .38, .9 + i * .38))));
        scene.light = outCubic(seg(t, .3, 2.1));
        scene.lines = seg(t, 2, 3.7);
        scene.tactics = seg(t, 2.4, 4.1) * (1 - seg(t, 4.3, 4.9));
        scene.push = inOutCubic(seg(t, 0, 7));
        scene.dim = outCubic(seg(t, 3.9, 4.6));
        scene.flash = fxOn() ? .32 * Math.max(0, 1 - Math.abs(t - 4.5) / .35) * seg(t, 4.2, 4.5) + .32 * (1 - seg(t, 4.5, 5.1)) * seg(t, 4.45, 4.5) : 0;
        if (!logoShown && t >= 4.1) {
          logoShown = true;
          const c = center(logo);
          particles('converge', { x: c.x, y: c.y, count: 22, radius: Math.max(innerWidth, innerHeight) * .45, duration: .45 });
          logo.classList.add('on');
          spring(logo, { scale: 1, opacity: 1 }, { spring: { response: .55, damping: .72 }, from: { scale: 1.45, opacity: 0 } });
          setTimeout(() => { particles('burst', { x: c.x, y: c.y, count: 46, speed: 420, life: 1.1, color: '#c5fb79' }); particles('wave', { x: c.x, y: c.y, radius: 300 }); }, 380);
          setTimeout(() => { tag.classList.add('on'); }, 1000);
        }
      }, () => {});
      sfx('impact', 4.48, 1); sfx('shimmer', 4.5); sfx('crowd', 4.8, 2.6, .9);
      while (!skipped && performance.now() - start < 7000) await sleep(40);
      // Segura no logotipo até o jogo terminar de carregar de verdade (mostrando a etapa real).
      while (!done) { statusLine.textContent = status() || 'Carregando…'; statusLine.classList.add('on'); await sleep(60); }
      timeline();
      removeEventListener('keydown', onKey, true);
      host.querySelector('.cine-skip').remove();
      if (!logoShown) { logo.classList.add('on'); logo.style.opacity = '1'; }
      await revealMenu(host, logo, skipped);
      view.stop();
      host.remove();
      return true;
    }
    function towersSound() { for (let i = 0; i < 4; i++) sfx('clunk', .3 + i * .38); }
    // Transição para o menu: o logotipo da abertura voa até o logotipo do menu (elemento compartilhado).
    async function revealMenu(host, logo, quick) {
      const target = document.querySelector('.menu-card .logo.big');
      sfx('whoosh', 0, .5);
      const fade = spring(host, { opacity: 0 }, { spring: quick ? 'snappy' : 'page', from: { opacity: 1 } });
      host.classList.add('leaving');
      if (target && !quick) {
        target.style.visibility = 'hidden';
        const a = logo.getBoundingClientRect(), b = target.getBoundingClientRect();
        const scale = b.height / a.height;
        logo.classList.add('flying');
        document.body.appendChild(logo);
        Object.assign(logo.style, { position: 'fixed', left: a.left + 'px', top: a.top + 'px', margin: '0', zIndex: '9600', transformOrigin: '0 0' });
        const rest = [...document.querySelectorAll('.menu-card > *:not(.logo), .menu-list > *, .menu-corner')];
        rest.forEach(el => { el.style.opacity = '0'; });
        setTimeout(() => stagger(rest, 40), 160);
        await spring(logo, { x: b.left - a.left, y: b.top - a.top, scale }, { spring: 'page' });
        target.style.visibility = '';
        logo.remove();
      } else {
        await fade;
        stagger(document.querySelectorAll('.menu-card > *'));
      }
      await fade;
    }
    function stagger(list, step = 45) {
      [...list].forEach((el, i) => {
        if (i >= 16) { el.style.opacity = ''; return; }
        setTimeout(() => { if (!el.isConnected) return; el.style.opacity = ''; spring(el, { y: 0, opacity: 1 }, { spring: 'gentle', from: { y: 14, opacity: 0 } }); }, i * step);
      });
    }

    /* ---------- novidades da versão ---------- */
    function seenVersion() { try { return localStorage.getItem(SEEN) || ''; } catch { return ''; } }
    function markSeen(v) { try { localStorage.setItem(SEEN, v); } catch { /* sem armazenamento */ } }
    function pendingNews() { return seenVersion() !== version && changelog.some(entry => entry.version === version); }
    const DEMOS = {
      opening: () => '<div class="demo demo-opening"><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i><div class="pitch"></div><b class="mk">B</b></div>',
      beginning: () => '<div class="demo demo-beginning"><span class="crest-d"></span><ol>' + ['Universo', 'Elencos', 'Calendário', 'Motor', 'Save'].map((label, i) => '<li style="--k:' + i + '"><i></i>' + label + '</li>').join('') + '</ol></div>',
      moments: () => '<div class="demo demo-moments"><svg class="cup" viewBox="0 0 64 64" aria-hidden="true"><path d="M18 8h28v10a14 14 0 01-28 0zM32 32v10M22 52h20M26 42h12v10H26zM18 12H8v4a10 10 0 0010 10M46 12h10v4a10 10 0 01-10 10" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg>' + Array.from({ length: 14 }, (_, i) => '<i style="--k:' + i + '"></i>').join('') + '</div>',
      profiles: () => '<div class="demo demo-profiles">' + PROFILE_KEYS.map((key, i) => '<span style="--k:' + i + '">' + PROFILES[key].label + '</span>').join('') + '<div class="hz"><b>500 Hz</b><i></i></div></div>',
      window: () => '<div class="demo demo-window"><div class="win"><header><b>B</b> BRASFC V2<span>— ▢ ✕</span></header><div class="rows"><i></i><i></i><i></i><i></i></div></div></div>',
      split: () => '<div class="demo demo-split">' + [['#a50044', '2', '0'], ['#1a1a1a', '1', '1'], ['#dc052d', '3', '1'], ['#034694', '0', '2']].map(([color, a, b], i) =>
        '<div class="sp" style="--c:' + color + ';--k:' + i + '"><header><i></i><span></span><em></em></header><p><b>' + a + '</b><b>' + b + '</b></p><ol><li></li><li></li><li></li></ol></div>').join('') + '</div>',
      steps: () => '<div class="demo demo-steps">' + ['La Liga', 'Brasileirão', 'Bundesliga'].map((label, i) => '<span style="--k:' + i + '"><i>' + (i + 1) + '</i>' + label + '</span>').join('') + '</div>',
      shirts: () => '<div class="demo demo-shirts"><div class="field">' + [0, 1, 2].map(i => '<span class="sh s' + i + '"></span>').join('') + '</div><div class="bench"><span class="sh in"></span><span class="sh"></span></div></div>'
    };
    async function whatsNew({ history = false } = {}) {
      const entries = history ? changelog : changelog.filter(entry => entry.version === version);
      const entry = entries[0];
      if (!entry) return;
      const hasHighlights = !history && entry.highlights.length > 0;
      if (!history) markSeen(version);
      const list = (title, items, cls) => items?.length ? '<section class="wn-group ' + cls + '"><h3>' + title + ' <small>' + items.length + '</small></h3><ul>' + items.map(text => '<li>' + esc(text) + '</li>').join('') + '</ul></section>' : '';
      const details = e => list('Novidades', e.novidades, 'g-new') + list('Melhorias', e.melhorias, 'g-up') + list('Otimizações', e.otimizacoes, 'g-perf') + list('Correções', e.correcoes, 'g-fix');
      const host = node('<div class="cine-full cine-news' + (history ? ' history' : '') + '" role="dialog" aria-modal="true" aria-label="Novidades do BRASFC V2"><div class="wn">' +
        '<header class="wn-head"><span class="logo"><span class="mark" aria-hidden="true">B</span><span>BRASFC <b>V2</b></span></span>' +
        '<h1>' + (history ? 'Histórico de atualizações' : 'Novidades da atualização') + '</h1>' + (history ? '' : '<span class="wn-version">Versão ' + esc(entry.version) + ' · ' + esc(entry.title) + '</span>') + '</header>' +
        (history ? '<div class="wn-history">' + entries.map((e, i) => '<details' + (i === 0 ? ' open' : '') + '><summary><b>' + esc(e.version) + '</b> ' + esc(e.title) + '<small>' + esc(e.date.split('-').reverse().join('/')) + '</small></summary><p>' + esc(e.summary) + '</p><div class="wn-groups">' + details(e) + '</div></details>').join('') + '</div>' :
          (hasHighlights ? '<div class="wn-stage"><article class="wn-feature" data-umx-surface></article><nav class="wn-list" aria-label="Destaques">' + entry.highlights.map((item, i) => '<button type="button" data-i="' + i + '"><b>' + esc(item.title) + '</b><i></i></button>').join('') + '</nav></div>' : '') +
          '<div class="wn-details"' + (hasHighlights ? ' hidden' : '') + '><p class="wn-summary">' + esc(entry.summary) + '</p><div class="wn-groups">' + details(entry) + '</div></div>' +
          '<div class="wn-strip">' + [['Novidades', entry.novidades], ['Melhorias', entry.melhorias], ['Otimizações', entry.otimizacoes], ['Correções', entry.correcoes]].filter(([, items]) => items?.length).map(([label, items]) => '<span><b>' + (items?.length || 0) + '</b>' + label + '</span>').join('') + '</div>') +
        '<footer class="wn-foot">' + (hasHighlights ? '<button type="button" class="button wn-explore">Explorar novidades</button>' : '') + '<button type="button" class="button primary wn-close">' + (history ? 'Fechar' : 'Continuar para o jogo ›') + '</button></footer></div></div>');
      layer.appendChild(host);
      host.classList.add('modal-on');
      const panel = host.querySelector('.wn');
      sfx('whoosh', 0, .5); if (!history) sfx('chime', .25);
      spring(panel, { y: 0, scale: 1, opacity: 1 }, { spring: 'page', from: { y: 24, scale: .97, opacity: 0 } });
      let index = -1, timer = 0;
      const feature = host.querySelector('.wn-feature'), buttons = [...host.querySelectorAll('.wn-list button')];
      const show = i => {
        if (!hasHighlights) return;
        index = (i + entry.highlights.length) % entry.highlights.length;
        const item = entry.highlights[index];
        feature.innerHTML = '<div class="wn-demo">' + (DEMOS[item.demo]?.() || '') + '</div><div class="wn-text"><small>Destaque ' + (index + 1) + ' de ' + entry.highlights.length + '</small><h2>' + esc(item.title) + '</h2><p>' + esc(item.text) + '</p></div>';
        buttons.forEach((b, k) => { b.classList.toggle('on', k === index); b.classList.remove('run'); });
        void buttons[index].offsetWidth;
        buttons[index].classList.add('run');
        buttons[index].style.setProperty('--wn-d', dur(5200) + 'ms');
        spring(feature.querySelector('.wn-text'), { x: 0, opacity: 1 }, { spring: 'gentle', from: { x: 26, opacity: 0 } });
        spring(feature.querySelector('.wn-demo'), { scale: 1, opacity: 1 }, { spring: 'gentle', from: { scale: .94, opacity: 0 } });
        sfx('tick');
        clearTimeout(timer);
        timer = setTimeout(() => show(index + 1), dur(5200));
      };
      host.querySelector('.wn-list')?.addEventListener('click', event => { const b = event.target.closest('button'); if (b) show(Number(b.dataset.i)); });
      host.querySelector('.wn-explore')?.addEventListener('click', event => {
        clearTimeout(timer);
        const open = host.querySelector('.wn-details').hidden;
        host.querySelector('.wn-details').hidden = !open;
        host.querySelector('.wn-stage').hidden = open;
        event.currentTarget.textContent = open ? 'Ver destaques' : 'Explorar novidades';
        if (open) { sfx('whoosh', 0, .4); stagger(host.querySelectorAll('.wn-details .wn-group, .wn-details li'), 30); } else show(index);
      });
      stagger(host.querySelectorAll('.wn-strip span'), 70);
      show(0);
      bindSurface(host);
      await new Promise(resolve => {
        const close = () => { removeEventListener('keydown', onKey, true); resolve(); };
        const onKey = event => { if (event.key === 'Escape') { event.preventDefault(); close(); } };
        addEventListener('keydown', onKey, true);
        host.querySelector('.wn-close').addEventListener('click', close);
      });
      clearTimeout(timer);
      sfx('whoosh', 0, .4);
      await Promise.all([spring(panel, { y: 18, scale: .98, opacity: 0 }, { spring: 'snappy' }), spring(host, { opacity: 0 }, { spring: 'snappy' })]);
      host.remove();
    }
    function bindSurface(root) {
      if (!umx || !fxOn() || !U.SurfaceMaterial) return;
      try { const s = umx.surface({ selector: '[data-umx-surface]', tilt: 3 }); s.bind(root); } catch { /* sem luz */ }
    }

    /* ---------- O início: criação da carreira ---------- */
    const STEPS = [['universo', 'Gerando universo', 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18'],
      ['elencos', 'Preparando elencos', 'M8 4l4 2 4-2 4 3-2 4-2-1v10H8V10l-2 1-2-4z'],
      ['calendario', 'Organizando calendários', 'M4 5h16v15H4zM4 10h16M9 3v4M15 3v4'],
      ['motor', 'Inicializando motor', 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2'],
      ['save', 'Criando e validando o save', 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6']];
    function beginning(info) {
      const coaches = info.coaches || [];
      const intensity = settings.intensity;
      const first = coaches[0] || {};
      const host = node('<div class="cine-full cine-begin" role="dialog" aria-modal="true" aria-label="O início da carreira" style="--club:' + okColor(first.color) + ';--glow:' + glowColor(first.color) + '">' +
        '<div class="bg-head"><span class="logo"><span class="mark" aria-hidden="true">B</span><span>BRASFC <b>V2</b></span></span><h1>O início</h1>' +
        '<p>' + esc(coaches.length > 1 ? coaches.length + ' treinadores · ' : '') + esc(info.countries.length + (info.countries.length > 1 ? ' países' : ' país') + ' · ' + info.countries.join(', ')) + ' · Temporada ' + esc(info.year) + '</p></div>' +
        '<div class="bg-cards"><div class="bg-crest" data-umx-surface></div><div class="bg-coach" data-umx-surface></div><div class="bg-board"></div></div>' +
        (coaches.length > 1 ? '<div class="bg-dots">' + coaches.map((c, i) => '<i data-i="' + i + '"></i>').join('') + '</div>' : '') +
        '<ol class="bg-steps">' + STEPS.map(([key, label, d]) => '<li data-step="' + key + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg><b>' + label + '</b><small>aguardando</small><i class="st"></i></li>').join('') + '</ol>' +
        '<div class="bg-progress" aria-hidden="true">' + STEPS.map(() => '<i></i>').join('') + '</div><p class="bg-count">Etapa 0 de ' + STEPS.length + '</p>' +
        '<div class="bg-message"><p class="m1">Toda grande história começa com uma decisão.</p><p class="m2">Sua história começa agora.</p></div></div>');
      layer.appendChild(host);
      host.classList.add('modal-on');
      const scene = stadiumScene({ club: first.color, tunnel: true }), view = stage(host, scene);
      scene.light = .55; scene.towerOn = [1, 1, 1, 1]; scene.lines = 1;
      const started = performance.now();
      const camera = loop(() => { const t = (performance.now() - started) / 1000; scene.push = Math.min(1, t / 9); }, () => {});
      sfx('pad', 0, 9, [110, 164.8, 220]); sfx('crowd', .4, 4, .5); sfx('whoosh', 0, .7);
      spring(host.querySelector('.bg-head'), { y: 0, opacity: 1 }, { spring: 'page', from: { y: -16, opacity: 0 } });
      // Apresentação de cada treinador e clube (um por vez).
      let closed = false, doneCount = 0;
      const present = i => {
        const coach = coaches[i];
        host.style.setProperty('--club', okColor(coach.color)); host.style.setProperty('--glow', glowColor(coach.color));
        host.querySelector('.bg-crest').innerHTML = '<div class="halo"></div>' + crest(coach.club, 'huge') + '<b>' + esc(coach.club.name) + '</b><small>' + esc(coach.division) + '</small>';
        host.querySelector('.bg-coach').innerHTML = '<small class="cap">Identidade do técnico</small><div class="who"><span class="avatar" style="--ink:' + inkOn(coach.color) + ';--av-bg:' + okColor(coach.color) + '">' + COACH_ICON + '<em>' + esc(initials(coach.name)) + '</em></span><div><b>' + esc(coach.name) + '</b><ul>' +
          '<li><span>País</span>' + esc(coach.country) + '</li><li><span>Divisão</span>' + esc(coach.division) + '</li><li><span>Temporada</span>' + esc(info.year) + '</li></ul></div></div><small class="cap">Carreira nova' + (coaches.length > 1 ? ' · treinador ' + (i + 1) + ' de ' + coaches.length : '') + '</small>';
        host.querySelector('.bg-board').innerHTML = board(coach.formation);
        host.querySelectorAll('.bg-dots i').forEach((dot, k) => dot.classList.toggle('on', k === i));
        const crestEl = host.querySelector('.bg-crest .crest');
        spring(host.querySelector('.bg-crest'), { y: 0, opacity: 1, scale: 1 }, { spring: 'gentle', from: { y: 22, opacity: 0, scale: .94 } });
        spring(crestEl, { scale: 1, rotate: 0 }, { spring: { response: .6, damping: .62 }, from: { scale: .4, rotate: -8 } });
        setTimeout(() => spring(host.querySelector('.bg-coach'), { x: 0, opacity: 1 }, { spring: 'gentle', from: { x: 30, opacity: 0 } }), dur(220));
        setTimeout(() => spring(host.querySelector('.bg-board'), { x: 0, opacity: 1 }, { spring: 'gentle', from: { x: 30, opacity: 0 } }), dur(380));
        if (crestEl) setTimeout(() => { const c = center(crestEl); particles('burst', { x: c.x, y: c.y, count: 30, speed: 300, color: glowColor(coach.color) }); particles('wave', { x: c.x, y: c.y, radius: 220, color: glowColor(coach.color) }); }, dur(260));
        sfx('impact', .05, .55); sfx('whoosh', 0, .5);
      };
      const per = dur(coaches.length > 3 ? 1500 : 2300);
      const presentation = (async () => {
        await sleep(dur(450));
        for (let i = 0; i < Math.max(1, coaches.length); i++) { if (closed) return; present(i); await sleep(per); }
      })();
      // Etapas reais: cada uma só é marcada quando o jogo avisa que terminou (MotionDirector com await).
      const runId = 'inicio-' + Date.now();
      const mark = (key, state, detail) => {
        const li = host.querySelector('[data-step="' + key + '"]');
        if (!li) return;
        li.dataset.state = state;
        li.querySelector('small').textContent = detail || (state === 'active' ? 'em andamento…' : state === 'done' ? 'concluído' : 'aguardando');
        if (state === 'done') {
          doneCount++;
          host.querySelectorAll('.bg-progress i').forEach((bar, k) => bar.classList.toggle('on', k < doneCount));
          host.querySelector('.bg-count').textContent = 'Etapa ' + doneCount + ' de ' + STEPS.length;
          spring(li.querySelector('.st'), { scale: 1 }, { spring: { response: .35, damping: .55 }, from: { scale: .3 } });
          sfx('tick'); sfx('chime', .02);
        }
      };
      let resolveFinish, resolveFail;
      const finished = new Promise((resolve, reject) => { resolveFinish = resolve; resolveFail = reject; });
      const def = {
        name: 'carreira.inicio', channel: 'inicio',
        steps: [
          ...STEPS.map(([key]) => ({ await: 'carreira.' + key + '.ok', fail: 'carreira.falhou', timeout: 0, then: (ctx, event) => { mark(key, 'done', event.payload.detail); const next = STEPS[STEPS.findIndex(s => s[0] === key) + 1]; if (next) mark(next[0], 'active'); } })),
          { announce: 'success', run: () => resolveFinish() }
        ],
        onError: [{ announce: 'error', run: ctx => resolveFail(ctx.failure?.payload?.error || Error('A carreira não pôde ser criada.')) }]
      };
      if (umx?.director) umx.director.run(def, info, { id: runId });
      mark('universo', 'active');
      const emit = (type, payload) => {
        if (umx?.director) { umx.director.dispatch({ type, id: runId, payload }); return; }
        if (type === 'carreira.falhou') resolveFail(payload.error);
        else { const key = type.split('.')[1]; def.steps.find(s => s.await === type)?.then(null, { payload }); if (key === 'save') resolveFinish(); }
      };
      finished.catch(() => {});
      return {
        step(key, detail) { emit('carreira.' + key + '.ok', { detail }); return new Promise(resolve => setTimeout(resolve, 0)); },
        fail(error) { emit('carreira.falhou', { error }); },
        async close() { closed = true; camera(); view.stop(); await spring(host, { opacity: 0 }, { spring: 'snappy' }); host.remove(); },
        // Depois de todas as etapas confirmadas: mensagens, corrida para a luz e a interface da carreira por baixo.
        async finish(reveal) {
          await finished;
          await presentation;
          host.classList.add('ending');
          const m1 = host.querySelector('.m1'), m2 = host.querySelector('.m2');
          sfx('riser', 0, 1.4 * intensity);
          spring(m1, { y: 0, opacity: 1 }, { spring: 'page', from: { y: 14, opacity: 0 } });
          await sleep(dur(1700));
          spring(m2, { y: 0, opacity: 1, scale: 1 }, { spring: { response: .5, damping: .7 }, from: { y: 10, opacity: 0, scale: 1.08 } });
          sfx('impact', 0, .9); sfx('roar', .1); sfx('shimmer', .05);
          const c = center(m2); particles('burst', { x: c.x, y: c.y, count: 50, speed: 460, color: host.style.getPropertyValue('--glow') || '#c5fb79' });
          await sleep(dur(1500));
          // Corrida pelo túnel até o gramado.
          const t0 = performance.now(), span = dur(900);
          sfx('whoosh', 0, .8);
          host.classList.add('rush');
          await new Promise(resolve => { const tick = () => { const k = clamp((performance.now() - t0) / span); scene.rush = inOutCubic(k); scene.flash = fxOn() ? .5 * seg(k, .55, 1) : 0; if (k < 1) requestAnimationFrame(tick); else resolve(); }; requestAnimationFrame(tick); });
          reveal?.();
          camera();
          await spring(host, { opacity: 0 }, { spring: 'page', from: { opacity: 1 } });
          view.stop(); host.remove();
          stagger(document.querySelectorAll('.game > header, .game .toolbar, .board'), 70);
        }
      };
    }
    function initials(name) { return String(name || '?').trim().split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase(); }
    // Prancheta: a formação inicial do clube desenhada em giz (pontos e setas animados por CSS).
    function board(formation) {
      const rows = String(formation || '4-4-2').split('-').map(Number).filter(n => n > 0);
      const lines = rows.length ? rows : [4, 4, 2];
      let dots = '<circle class="dot" cx="50" cy="92" r="3.2" style="--k:0"/>', k = 1;
      lines.forEach((count, r) => {
        const y = 78 - r * (62 / Math.max(1, lines.length - 1 || 1));
        for (let i = 0; i < count; i++) dots += '<circle class="dot" cx="' + (12 + (76 / (count + 1)) * (i + 1)).toFixed(1) + '" cy="' + y.toFixed(1) + '" r="3.2" style="--k:' + (k++) + '"/>';
      });
      return '<small class="cap">Prancheta · ' + esc(formation || '') + '</small><svg viewBox="0 0 100 100" aria-hidden="true"><rect x="3" y="3" width="94" height="94" rx="3"/><path d="M3 50h94M35 3v12h30V3M35 97V85h30v12"/><circle cx="50" cy="50" r="11"/>' +
        dots + '<path class="arrow" d="M30 70 Q 40 52 46 38" style="--k:12"/><path class="arrow" d="M70 70 Q 62 54 56 40" style="--k:13"/></svg>';
    }

    /* ---------- momentos do jogo ---------- */
    let queue = Promise.resolve();
    function moment(kind, data) {
      if (isReduced()) return Promise.resolve();
      queue = queue.then(() => play(kind, data)).catch(() => {});
      return queue;
    }
    async function card(html, { cls = '', time = 2600, blocking = false, enter = 'pop' } = {}) {
      const host = node('<div class="cine-moment ' + cls + (blocking ? ' blocking' : '') + '">' + html + '</div>');
      layer.appendChild(host);
      const panel = host.firstElementChild;
      if (enter === 'pop') spring(panel, { y: 0, scale: 1, opacity: 1 }, { spring: { response: .45, damping: .7 }, from: { y: 26, scale: .9, opacity: 0 } });
      else if (enter === 'side') spring(panel, { x: 0, opacity: 1 }, { spring: 'gentle', from: { x: 120, opacity: 0 } });
      await new Promise(resolve => {
        const timer = setTimeout(resolve, dur(time));
        host.addEventListener('click', () => { clearTimeout(timer); resolve(); }, { once: true });
      });
      await Promise.all([spring(panel, enter === 'side' ? { x: 80, opacity: 0 } : { y: -14, scale: .97, opacity: 0 }, { spring: 'snappy' }), spring(host, { opacity: 0 }, { spring: 'snappy' })]);
      host.remove();
    }
    function clubBadge(club) { return club ? crest(club, 'large') : ''; }
    async function play(kind, d) {
      const color = glowColor(d.club?.color);
      switch (kind) {
        case 'transfer': {
          // Contratação/venda: a camisa viaja de um escudo ao outro e o contrato é carimbado.
          const word = d.kind === 'venda' ? 'Vendido' : d.kind === 'emprestimo' ? 'Emprestado' : 'Contratado';
          sfx('whoosh', 0, .5); sfx('stamp', .95); if (d.kind !== 'venda') sfx('chime', 1.1);
          return card('<div class="mo-card mo-transfer" style="--glow:' + glowColor(d.to?.color) + '"><small>' + esc(d.kind === 'venda' ? 'Venda concluída' : d.kind === 'emprestimo' ? 'Empréstimo' : 'Reforço') + '</small>' +
            '<div class="route">' + clubBadge(d.from) + '<span class="travel">' + shirt(d.to || d.from, '') + '</span>' + clubBadge(d.to) + '</div>' +
            '<b class="name">' + esc(d.player) + '</b><span class="price">' + esc(d.price || '') + '</span><span class="stamp">' + word + '</span></div>', { cls: 'right', time: 2900, enter: 'side' });
        }
        case 'draw': {
          sfx('drumroll', 0, 1.1); sfx('chime', 1.15);
          return card('<div class="mo-card mo-draw"><small>Sorteio · ' + esc(d.cup) + '</small><h3>' + esc(d.stage || '') + '</h3><div class="balls">' +
            '<span class="ball b1">' + clubBadge(d.home) + '</span><i>×</i><span class="ball b2">' + clubBadge(d.away) + '</span></div>' +
            '<p><b>' + esc(d.home?.name) + '</b> x <b>' + esc(d.away?.name) + '</b></p>' + (d.week ? '<small>Semana ' + esc(d.week) + '</small>' : '') + '</div>', { time: 3400 });
        }
        case 'title': {
          sfx('fanfare', .1); sfx('roar', .2); sfx('shimmer', .9);
          const promise = card('<div class="mo-card mo-title" style="--glow:' + color + '"><div class="rays"></div><svg class="cup" viewBox="0 0 64 64" aria-hidden="true"><path d="M18 8h28v10a14 14 0 01-28 0zM32 32v10M22 52h20M26 42h12v10H26zM18 12H8v4a10 10 0 0010 10M46 12h10v4a10 10 0 01-10 10"/></svg>' +
            clubBadge(d.club) + '<small>Campeão</small><h2>' + esc(d.competition) + '</h2><b>' + esc(d.club?.name) + '</b><p class="tap">Clique para continuar</p></div>', { cls: 'center dim', time: 6500, blocking: true });
          setTimeout(() => confetti(color), dur(300));
          return promise;
        }
        case 'promotion': case 'relegation': {
          const up = kind === 'promotion';
          sfx(up ? 'fanfare' : 'down', .05); if (up) sfx('crowd', .2, 2.4, .8);
          const promise = card('<div class="mo-card mo-move ' + (up ? 'up' : 'down') + '"><span class="arrow">' + (up ? '▲' : '▼') + '</span>' + clubBadge(d.club) +
            '<small>' + (up ? 'Acesso!' : 'Rebaixamento') + '</small><h2>' + esc(d.club?.name) + '</h2><p>' + esc(d.from) + ' → <b>' + esc(d.to) + '</b></p>' + (up ? '' : '<p class="muted">A reconstrução começa agora.</p>') + '<p class="tap">Clique para continuar</p></div>', { cls: 'center dim', time: up ? 4600 : 4200, blocking: true });
          if (up) setTimeout(() => { const el = layer.querySelector('.mo-move .crest'); if (el) { const c = center(el); particles('burst', { x: c.x, y: c.y, count: 40, speed: 380, color }); } }, dur(250));
          return promise;
        }
        case 'award': {
          sfx('shimmer', .05); sfx('chime', .3);
          return card('<div class="mo-card mo-award" style="--glow:' + color + '"><div class="spot"></div><small>Prêmio da temporada · ' + esc(d.league) + '</small><h3>' + esc(d.title) + '</h3>' +
            '<div class="who">' + shirt(d.club || {}, '') + '<div><b>' + esc(d.player) + '</b><span>' + esc(d.club?.name) + '</span></div></div><strong>' + esc(d.value) + '</strong></div>', { cls: 'center dim', time: 3400, blocking: true });
        }
        case 'matchday': {
          sfx('crowd', 0, 2, .7); sfx('whistle', 1.25);
          return card('<div class="mo-card mo-match"><small>' + esc(d.comp) + '</small><div class="vs"><span class="side l">' + clubBadge(d.home) + '<b>' + esc(d.home?.name) + '</b></span><i>×</i><span class="side r">' + clubBadge(d.away) + '<b>' + esc(d.away?.name) + '</b></span></div>' +
            (d.venue ? '<p>' + esc(d.venue) + '</p>' : '') + '</div>', { cls: 'center dim', time: 1900 });
        }
        case 'season': {
          sfx('whoosh', 0, .6); sfx('impact', .45, .8); sfx('shimmer', .5);
          return card('<div class="mo-card mo-season"><small>Nova temporada</small><div class="years"><span class="old">' + esc(d.year - 1) + '</span><span class="new">' + esc(d.year) + '</span></div><p>' + esc(d.note || 'Tabelas zeradas, calendário novo e o mercado aberto.') + '</p></div>', { cls: 'center dim', time: 3200, blocking: true });
        }
        case 'load': {
          sfx('whoosh', 0, .5);
          return card('<div class="mo-card mo-load" style="--glow:' + color + '">' + clubBadge(d.club) + '<small>Carreira carregada</small><b>' + esc(d.label) + '</b><span>' + esc(d.when) + '</span></div>', { cls: 'center', time: 1500 });
        }
      }
    }
    function confetti(color) {
      if (settings.particles <= 0 || !umx?.effects) return;
      const colors = [color, '#ffffff', '#ffd76a', '#c5fb79'];
      for (let i = 0; i < 6; i++) setTimeout(() => particles('burst', { x: innerWidth * (.15 + Math.random() * .7), y: innerHeight * (.2 + Math.random() * .25), count: 34, speed: 420, life: 1.5, size: 3.2, color: colors[i % colors.length] }), i * dur(170));
    }



    /* ---------- salvamento (só confirma depois de gravar) ---------- */
    const capsule = node('<div class="cine-save" role="status" aria-live="polite"><i></i><span>Salvando…</span></div>');
    layer.appendChild(capsule);
    let saveSeq = 0;
    if (umx?.director) {
      umx.director.define('save', {
        on: 'save.requested', channel: 'save', concurrency: 'replace',
        steps: [
          { run: () => { capsule.className = 'cine-save on busy'; capsule.querySelector('span').textContent = 'Salvando…'; } },
          { await: 'save.confirmed', fail: 'save.failed', timeout: 60000 },
          { announce: 'success', run: ctx => { capsule.className = 'cine-save on ok'; capsule.querySelector('span').textContent = 'Salvo'; return ctx.wait(1100, { exact: true }).then(() => { capsule.className = 'cine-save'; }); } }
        ],
        onError: [{ announce: 'error', run: () => { capsule.className = 'cine-save on bad'; capsule.querySelector('span').textContent = 'Falha ao salvar'; setTimeout(() => { capsule.className = 'cine-save'; }, 3000); } }]
      });
    }
    function saving(promise) {
      if (!umx?.director) return promise;
      const id = 'save-' + (++saveSeq);
      umx.director.dispatch({ type: 'save.requested', id });
      promise.then(() => umx.director.dispatch({ type: 'save.confirmed', id }), error => umx.director.dispatch({ type: 'save.failed', id, payload: { error } }));
      return promise;
    }

    /* ---------- janelas: fechamento com mola ---------- */
    function closeGhost(element) {
      if (!element || isReduced() || !umx) return;
      const ghost = element.cloneNode(true);
      ghost.classList.add('ghost-close');
      ghost.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
      document.body.appendChild(ghost);
      const panel = ghost.querySelector('.modal');
      Promise.all([spring(panel, { y: 12, scale: .96, opacity: 0 }, { spring: 'snappy' }), spring(ghost, { opacity: 0 }, { spring: 'snappy' })]).then(() => ghost.remove());
      setTimeout(() => ghost.remove(), 900);
    }

    /* ---------- configurações gráficas ---------- */
    function openSettings() {
      const host = node('<div class="cine-full cine-settings modal-on" role="dialog" aria-modal="true" aria-label="Gráficos e animações"><div class="gs"></div></div>');
      layer.appendChild(host);
      const panel = host.firstElementChild;
      const choice = (field, options) => '<div class="gs-seg" role="radiogroup">' + options.map(([value, label]) => '<button type="button" role="radio" aria-checked="' + (settings[field] === value) + '" data-field="' + field + '" data-value="' + value + '">' + label + '</button>').join('') + '</div>';
      const paint = () => {
        const stats = refresh();
        const hz = stats ? stats.refreshHz : 0;
        panel.innerHTML = '<header><h2>Gráficos e animações</h2><button type="button" class="gs-x" aria-label="Fechar">✕</button></header>' +
          '<div class="gs-profiles">' + PROFILE_KEYS.map(key => '<button type="button" class="gs-profile' + (settings.profile === key && !custom() ? ' on' : '') + '" data-profile="' + key + '" data-umx-press><b>' + PROFILES[key].label + '</b><small>' + PROFILES[key].hint + '</small></button>').join('') + '</div>' +
          (custom() ? '<p class="gs-note">Perfil ' + PROFILES[settings.profile].label + ' com ajustes personalizados.</p>' : hardware && settings.auto ? '<p class="gs-note">Escolhido pelo seu hardware' + (hardware.gpu ? ' (' + esc(hardware.gpu.replace(/ANGLE \(|\)|Direct3D.*$/g, '').slice(0, 60)) + ')' : '') + '.</p>' : '') +
          '<div class="gs-grid">' +
          '<label>Partículas</label>' + choice('particles', [[0, 'Desligadas'], [.4, 'Baixas'], [1, 'Altas'], [1.6, 'Máximas']]) +
          '<label>Efeitos especiais <small>luzes, brilho, desfoque</small></label>' + choice('effects', [[0, 'Desligados'], [.6, 'Leves'], [1, 'Completos']]) +
          '<label>Intensidade das animações</label>' + choice('intensity', [[.6, 'Suave'], [.85, 'Média'], [1, 'Normal'], [1.2, 'Cinemática']]) +
          '<label>Limite de FPS <small>cenas e partículas</small></label>' + choice('fps', [[30, '30'], [60, '60'], [120, '120'], [144, '144'], [240, '240'], [0, 'Monitor']]) +
          '<label>Sons</label>' + choice('sound', [[true, 'Ligados'], [false, 'Desligados']]) +
          '<label>Volume</label><input type="range" min="0" max="1" step="0.05" value="' + settings.volume + '" data-volume' + (settings.sound ? '' : ' disabled') + '>' +
          '<label>Movimento <small>reduz transições e animações</small></label>' + choice('calm', [[false, 'Normal'], [true, 'Reduzido']]) +
          '<label>Abertura cinematográfica</label>' + choice('opening', [[true, 'Ao iniciar'], [false, 'Desligada']]) +
          '</div><p class="gs-meter">' + (hz ? 'Monitor: <b>' + hz + ' Hz</b> · quadro p95 ' + stats.p95.toFixed(1) + ' ms · as animações seguem a taxa real do monitor (até 500 Hz).' : 'As animações seguem a taxa real do monitor (até 500 Hz).') + (osReduced ? ' O Windows pede movimento reduzido: as animações ficam desligadas.' : settings.calm ? ' Movimento reduzido: as animações ficam desligadas.' : '') + '</p>' +
          '<footer><button type="button" class="button" data-test="title">Testar título</button><button type="button" class="button" data-test="opening">Rever abertura</button><button type="button" class="button primary gs-x">Pronto</button></footer>';
      };
      paint();
      spring(panel, { y: 0, scale: 1, opacity: 1 }, { spring: 'snappy', from: { y: 16, scale: .97, opacity: 0 } });
      return new Promise(resolve => {
        const close = () => { removeEventListener('keydown', onKey, true); spring(host, { opacity: 0 }, { spring: 'snappy' }).then(() => host.remove()); resolve(); };
        const onKey = event => { if (event.key === 'Escape') { event.preventDefault(); close(); } };
        addEventListener('keydown', onKey, true);
        host.addEventListener('click', event => {
          if (event.target === host) return close();
          const t = event.target.closest('button'); if (!t) return;
          if (t.classList.contains('gs-x')) return close();
          if (t.dataset.profile) { useProfile(t.dataset.profile); sfx('tick'); paint(); return; }
          if (t.dataset.field) {
            const raw = t.dataset.value, value = raw === 'true' ? true : raw === 'false' ? false : Number(raw);
            save({ [t.dataset.field]: value }); sfx('tick'); paint(); return;
          }
          if (t.dataset.test === 'title') { const club = { name: 'Seu clube', color: '#1f6feb' }; moment('title', { club, competition: 'Prévia do efeito' }); }
          if (t.dataset.test === 'opening') { close(); const was = settings.opening; settings.opening = true; opening().finally(() => { settings.opening = was; }); }
        });
        host.addEventListener('input', event => { if (event.target.matches('[data-volume]')) { save({ volume: Number(event.target.value) }); sfx('tick'); } });
      });
    }

    return {
      settings: () => ({ ...settings }), profiles: PROFILES, useProfile, save,
      opening, whatsNew, pendingNews, beginning, moment, saving, closeGhost, openSettings, refresh,
      sfx, gameActive(on) { try { umx?.budget.setGameActive(on); } catch { /* sem orçamento */ } }
    };
  }

  window.BrasfcCinema = { create, PROFILES };
})();
