/* BRASFC V2 · cena do menu principal: a câmera sai do túnel e entra no estádio lotado.
 * Tudo desenhado em canvas pelo próprio jogo (sem vídeo nem imagens externas): túnel com luzes no teto,
 * clarão na saída, arquibancada com torcida pulando, bandeiras, sinalizadores, flashes de celular,
 * refletores, placas de LED e gramado listrado. Depois da entrada a câmera fica passeando devagar.
 * Respeita o perfil de gráficos (Econômico roda a 24 fps sem efeitos) e o modo de movimento reduzido. */
globalThis.MenuStadium = (() => {
  const TUNNEL = 4.6;          // segundos dentro do túnel
  const FLASH = 1.1;           // clarão da saída
  let canvas = null, ctx = null, raf = 0, start = 0, last = 0, visible = false, introDone = false;
  let W = 0, H = 0, dpr = 1, tiers = [], palette = ['#c5fb79', '#ffffff', '#e5383b'], quality = { fps: 0, effects: 1, particles: 1 }, still = false;
  let flags = [], flares = [], flashes = [], boards = [];

  function settings() {
    try {
      const saved = JSON.parse(localStorage.getItem('brasfc-v2:graficos') || '{}');
      const profile = saved.profile || 'equilibrado';
      const base = { economico: { fps: 24, effects: 0, particles: 0 }, equilibrado: { fps: 0, effects: .6, particles: .4 }, premium: { fps: 0, effects: 1, particles: 1 }, cinematic: { fps: 0, effects: 1, particles: 1.6 } }[profile] || { fps: 0, effects: .6, particles: .4 };
      return { fps: saved.fps ?? base.fps, effects: saved.effects ?? base.effects, particles: saved.particles ?? base.particles };
    } catch { return { fps: 0, effects: .6, particles: .4 }; }
  }
  const reduced = () => document.documentElement.dataset.calm === '1' || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  // Gerador determinístico: a mesma torcida a cada abertura.
  function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
  const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
  const mix = (a, b, t) => a + (b - a) * t;

  function ensureCanvas() {
    if (canvas) return;
    canvas = document.createElement('canvas');
    canvas.className = 'menu-stadium';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.prepend(canvas);
    ctx = canvas.getContext('2d', { alpha: false });
    addEventListener('resize', () => { if (visible) { size(); if (still) frame(performance.now()); } });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && visible && !raf && !still) raf = requestAnimationFrame(loop); });
  }
  function size() {
    dpr = Math.min(devicePixelRatio || 1, document.documentElement.dataset.mob ? 2.5 : quality.effects > .8 ? 1.5 : 1);
    W = Math.max(320, innerWidth); H = Math.max(240, innerHeight);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildCrowd();
  }

  /* ---------- torcida (pré-desenhada; só desliza e pula na hora) ---------- */
  function buildCrowd() {
    const r = rng(7);
    const others = ['#c8cdd4', '#2b2f36', '#3a4350', '#56606e', '#1d232c'];
    // Três anéis da arquibancada: o mais alto é o mais distante (gente menor).
    tiers = [0, 1, 2].map(i => {
      const h = Math.round(H * [.13, .12, .11][i]), w = Math.round(W * 1.5), head = [2.2, 3, 4][i] * (W / 1600 + .35);
      const tier = document.createElement('canvas');
      tier.width = Math.max(1, Math.round(w * dpr)); tier.height = Math.max(1, Math.round(h * dpr));
      const g = tier.getContext('2d'); g.scale(dpr, dpr);
      const shade = g.createLinearGradient(0, 0, 0, h);
      shade.addColorStop(0, ['#0b1018', '#0d131c', '#111822'][i]); shade.addColorStop(1, ['#141c28', '#182231', '#1b2738'][i]);
      g.fillStyle = shade; g.fillRect(0, 0, w, h);
      const gap = head * 2.15, rows = Math.floor(h / gap);
      for (let row = 0; row < rows; row++) {
        const y = h - (row + .6) * gap;
        for (let x = (row % 2) * gap / 2; x < w; x += gap) {
          if (r() < .06) continue;
          const c = r() < .7 ? palette[Math.floor(r() * palette.length)] : others[Math.floor(r() * others.length)];
          const light = (.32 + .3 * (1 - row / rows)) * [.7, .85, 1][i];
          g.globalAlpha = light;
          g.fillStyle = c; g.fillRect(x - head * .9, y, head * 1.8, head * 1.6);          // corpo/camisa
          g.fillStyle = r() < .5 ? '#7a5a44' : r() < .5 ? '#5a3c2a' : '#3a261a';
          g.beginPath(); g.arc(x, y - head * .35, head * .62, 0, Math.PI * 2); g.fill();  // cabeça
        }
      }
      g.globalAlpha = 1;
      // Mureta e degraus.
      g.fillStyle = '#0006'; for (let row = 1; row < rows; row += 3) g.fillRect(0, h - row * gap - 1, w, 1);
      return { canvas: tier, w, h, slices: 14, phase: r() * 10 };
    });
    const f = rng(11);
    flags = Array.from({ length: 5 + Math.round(4 * Math.max(.4, quality.particles)) }, () => ({ x: f(), tier: Math.floor(f() * 2), size: .6 + f() * .6, phase: f() * 6, colors: f() < .5 ? [palette[0], palette[1]] : [palette[1], palette[0]] }));
    boards = ['BRASFC V2', 'TRIBANDA', 'COFRE FEDERAL', 'CERVEJA BRAÚNA', 'ARENA PLAY', 'PALPITEX BET', 'GUARANÁ ÁRTICO', 'REDE NACIONAL'];
  }

  /* ---------- túnel ---------- */
  function project(x, y, z, cam) {
    const f = H * .9 / Math.max(.05, z);
    return [W / 2 + (x - cam.x) * f, H * .52 + (y - cam.y) * f];
  }
  function tunnel(t) {
    const L = 12, p = ease(t / TUNNEL) * .9 + (t / TUNNEL) * .1;
    const camZ = p * (L - .9);
    const bob = Math.sin(t * 7.5) * .012;
    const cam = { x: Math.sin(t * 1.3) * .03, y: -.05 + bob };
    const hw = 1.3, top = -.95, floor = .85;
    ctx.fillStyle = '#05070a'; ctx.fillRect(0, 0, W, H);
    // Saída: o estádio lá no fundo, cada vez mais claro.
    const exitZ = L - camZ;
    const [x0, y0] = project(-hw, top, exitZ, cam), [x1, y1] = project(hw, floor, exitZ, cam);
    const sky = ctx.createLinearGradient(0, y0, 0, y1);
    sky.addColorStop(0, '#9fc3e8'); sky.addColorStop(.45, '#e9f3ff'); sky.addColorStop(.62, '#7dc46a'); sky.addColorStop(1, '#3f8f3a');
    ctx.fillStyle = sky; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    // Gente no fundo da saída (silhueta da arquibancada).
    ctx.fillStyle = '#2c3a4c'; ctx.fillRect(x0, y0 + (y1 - y0) * .3, x1 - x0, (y1 - y0) * .25);
    // Paredes de trás para a frente: cada metro do túnel é um anel.
    for (let z = Math.floor(L); z > camZ + .15; z -= .5) {
      const za = z - camZ, zb = Math.max(.12, z - .5 - camZ);
      // Mais claro perto da saída; o trecho perto da câmera fica na penumbra.
      const lit = Math.min(1, za / Math.max(.5, exitZ));
      const tone = (base, k) => 'rgb(' + base.map(v => Math.min(255, Math.round(v * k))).join(',') + ')';
      const A = project(-hw, top, za, cam), B = project(hw, top, za, cam), C = project(hw, floor, za, cam), D = project(-hw, floor, za, cam);
      const a = project(-hw, top, zb, cam), b = project(hw, top, zb, cam), c = project(hw, floor, zb, cam), d = project(-hw, floor, zb, cam);
      const poly = (pts, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const pt of pts.slice(1)) ctx.lineTo(pt[0], pt[1]); ctx.closePath(); ctx.fill(); };
      const shade = .22 + 1.05 * Math.pow(lit, 2.2);
      poly([A, a, d, D], tone([88, 92, 100], shade * .8));     // parede esquerda
      poly([B, b, c, C], tone([88, 92, 100], shade * .75));    // parede direita
      poly([A, B, b, a], tone([60, 64, 72], shade * .7));      // teto
      poly([D, C, c, d], tone([34, 70, 44], shade * .8));      // piso (passarela verde)
      // Juntas e luminárias no teto a cada metro.
      if (Number.isInteger(z)) {
        // Poça de luz no piso embaixo de cada luminária.
        if (quality.effects > 0) {
          const pc = project(0, floor, za - .25, cam), pr = project(.9, floor, za - .25, cam), rx = Math.max(2, pr[0] - pc[0]);
          const pool = ctx.createRadialGradient(pc[0], pc[1], 0, pc[0], pc[1], rx);
          pool.addColorStop(0, 'rgba(210,230,255,' + (.16 + .12 * lit) + ')'); pool.addColorStop(1, 'rgba(210,230,255,0)');
          ctx.save(); ctx.translate(pc[0], pc[1]); ctx.scale(1, .28); ctx.translate(-pc[0], -pc[1]); ctx.fillStyle = pool; ctx.fillRect(pc[0] - rx, pc[1] - rx, rx * 2, rx * 2); ctx.restore();
        }
        const l0 = project(-.35, top + .001, za, cam), l1 = project(.35, top + .001, za, cam), l2 = project(.35, top, Math.max(.12, za - .12), cam);
        ctx.fillStyle = 'rgba(245,250,255,' + (.75 + .25 * lit) + ')'; ctx.fillRect(l0[0], l0[1], l1[0] - l0[0], Math.max(1.5, l2[1] - l1[1]));
        if (quality.effects > 0) {
          const halo = ctx.createRadialGradient((l0[0] + l1[0]) / 2, l0[1], 0, (l0[0] + l1[0]) / 2, l0[1], (l1[0] - l0[0]) * .9);
          halo.addColorStop(0, 'rgba(220,235,255,.4)'); halo.addColorStop(1, 'rgba(220,235,255,0)');
          ctx.fillStyle = halo; ctx.fillRect(l0[0] - (l1[0] - l0[0]), l0[1] - (l1[0] - l0[0]), (l1[0] - l0[0]) * 3, (l1[0] - l0[0]) * 2);
        }
        // Faixa do clube na parede.
        if (z % 3 === 0) {
          const s0 = project(-hw + .001, -.25, za, cam), s1 = project(-hw + .001, .05, Math.max(.12, za - .45), cam);
          ctx.fillStyle = palette[0]; ctx.globalAlpha = .55 * lit + .2; ctx.fillRect(s0[0], s0[1], Math.max(1, s1[0] - s0[0]), s1[1] - s0[1]); ctx.globalAlpha = 1;
        }
      }
    }
    // Luz da saída invadindo o túnel.
    const glow = ctx.createRadialGradient((x0 + x1) / 2, (y0 + y1) / 2, 0, (x0 + x1) / 2, (y0 + y1) / 2, Math.max(W, H) * (.35 + p * .5));
    glow.addColorStop(0, 'rgba(230,245,255,' + (.06 + p * .4) + ')'); glow.addColorStop(1, 'rgba(230,245,255,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    // Clarão no fim.
    const white = Math.max(0, (t - TUNNEL + .8) / .8);
    if (white > 0) { ctx.fillStyle = 'rgba(255,255,255,' + Math.min(1, white) + ')'; ctx.fillRect(0, 0, W, H); }
  }

  /* ---------- estádio ---------- */
  function stadium(s, dt) {
    const enter = ease(s / 7);
    const drift = Math.sin(s * .06) * W * .05 + Math.sin(s * .023) * W * .03;
    const zoom = mix(1.18, 1, enter) + Math.sin(s * .05) * .01;
    const camX = mix(-W * .08, 0, enter) + drift, camY = mix(H * .1, 0, enter) + Math.sin(s * .08) * H * .006;
    const horizon = H * .56;
    ctx.save();
    ctx.translate(W / 2, H / 2); ctx.scale(zoom, zoom); ctx.translate(-W / 2, -H / 2 + camY);
    // Céu noturno com névoa dos refletores.
    const sky = ctx.createLinearGradient(0, -H * .2, 0, horizon);
    sky.addColorStop(0, '#050a14'); sky.addColorStop(.6, '#0e1d33'); sky.addColorStop(1, '#1c3354');
    ctx.fillStyle = sky; ctx.fillRect(-W, -H, W * 3, horizon + H);
    // Cobertura do estádio.
    ctx.fillStyle = '#070b12';
    ctx.beginPath(); ctx.moveTo(-W, H * .08); ctx.quadraticCurveTo(W / 2 - camX * .2, H * .0, W * 2, H * .08); ctx.lineTo(W * 2, H * .14); ctx.quadraticCurveTo(W / 2 - camX * .2, H * .06, -W, H * .14); ctx.closePath(); ctx.fill();
    // Arquibancadas: de cima (longe) para baixo (perto), com parallax e pulos em ondas.
    const tops = [H * .13, H * .25, H * .37];
    tiers.forEach((tier, i) => {
      const par = [.25, .45, .7][i];
      const x = -W * .25 - camX * par, y = tops[i];
      const jump = (Math.sin(s * 1.1 + i) * .5 + .5) * (i === 2 ? 1 : .6);
      const sliceW = tier.w / tier.slices;
      for (let k = 0; k < tier.slices; k++) {
        const off = still ? 0 : -Math.abs(Math.sin(s * 9 + k * .9 + tier.phase)) * (2.2 + i * 1.4) * jump;
        ctx.drawImage(tier.canvas, k * sliceW * dpr, 0, sliceW * dpr, tier.h * dpr, x + k * sliceW, y + off, sliceW + .5, tier.h);
      }
      // Faixa de concreto entre os anéis.
      ctx.fillStyle = '#0a0f17'; ctx.fillRect(-W, y + tier.h - 2, W * 3, H * .012);
      // Placas de patrocinador na mureta de cada anel.
      ctx.fillStyle = ['#13233a', '#152a45', '#183150'][i]; ctx.fillRect(-W, y + tier.h + H * .01, W * 3, H * .008);
    });
    // Névoa dos refletores: a torcida de longe fica mais apagada, como numa transmissão à noite.
    const haze = ctx.createLinearGradient(0, tops[0], 0, horizon);
    haze.addColorStop(0, 'rgba(18,30,48,.55)'); haze.addColorStop(.5, 'rgba(18,30,48,.25)'); haze.addColorStop(1, 'rgba(18,30,48,0)');
    ctx.fillStyle = haze; ctx.fillRect(-W, tops[0], W * 3, horizon - tops[0]);
    // Bandeiras e bandeirões.
    for (const flag of flags) {
      const tier = tiers[flag.tier + 1]; if (!tier) continue;
      const par = [.45, .7][flag.tier];
      const fx = -W * .25 - camX * par + flag.x * tier.w, fy = tops[flag.tier + 1] + tier.h * .35;
      const fw = W * .055 * flag.size, fh = fw * .62;
      ctx.strokeStyle = '#ddd'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(fx, fy + fh * 1.6); ctx.lineTo(fx, fy - fh * .2); ctx.stroke();
      for (let band = 0; band < 2; band++) {
        ctx.fillStyle = flag.colors[band];
        ctx.beginPath();
        for (let k = 0; k <= 12; k++) {
          const u = k / 12, wave = Math.sin(s * 4 + flag.phase + u * 5) * fh * .16 * u;
          const yy = fy + band * fh / 2 + wave;
          k ? ctx.lineTo(fx + u * fw, yy) : ctx.moveTo(fx + u * fw, yy);
        }
        for (let k = 12; k >= 0; k--) {
          const u = k / 12, wave = Math.sin(s * 4 + flag.phase + u * 5) * fh * .16 * u;
          ctx.lineTo(fx + u * fw, fy + (band + 1) * fh / 2 + wave);
        }
        ctx.closePath(); ctx.fill();
      }
    }
    // Flashes de celular e sinalizadores.
    if (!still && quality.particles > 0) {
      if (Math.random() < dt * 14 * quality.particles) flashes.push({ x: Math.random() * W * 1.4 - W * .2, y: H * (.14 + Math.random() * .34), life: 1 });
      if (quality.effects > .5 && flares.length < 3 && Math.random() < dt * .25) flares.push({ x: Math.random() * W, y: H * (.3 + Math.random() * .12), life: 6, color: Math.random() < .5 ? '#ff4d3d' : palette[0], smoke: [] });
    }
    flashes = flashes.filter(f => (f.life -= dt * 5) > 0);
    for (const f of flashes) { ctx.fillStyle = 'rgba(255,255,255,' + f.life + ')'; ctx.beginPath(); ctx.arc(f.x - camX * .4, f.y, 1.4 + f.life * 1.8, 0, Math.PI * 2); ctx.fill(); }
    flares = flares.filter(f => (f.life -= dt) > 0);
    for (const f of flares) {
      const fx = f.x - camX * .6;
      if (Math.random() < .5) f.smoke.push({ x: fx + (Math.random() - .5) * 6, y: f.y, r: 4, a: .35 });
      for (const p of f.smoke) { p.y -= dt * 22; p.x += dt * 8; p.r += dt * 14; p.a -= dt * .06; }
      f.smoke = f.smoke.filter(p => p.a > 0).slice(-60);
      for (const p of f.smoke) { ctx.fillStyle = 'rgba(160,160,170,' + p.a * .35 + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); }
      const g = ctx.createRadialGradient(fx, f.y, 0, fx, f.y, 60);
      g.addColorStop(0, f.color); g.addColorStop(.1, f.color + 'cc'); g.addColorStop(1, f.color + '00');
      ctx.globalAlpha = Math.min(1, f.life) * (.75 + Math.random() * .25); ctx.fillStyle = g; ctx.fillRect(fx - 60, f.y - 60, 120, 120); ctx.globalAlpha = 1;
    }
    // Placas de LED com patrocinadores rolando.
    const ledY = horizon - H * .035, ledH = H * .035;
    ctx.fillStyle = '#05070b'; ctx.fillRect(-W, ledY, W * 3, ledH);
    ctx.save(); ctx.beginPath(); ctx.rect(-W, ledY, W * 3, ledH); ctx.clip();
    ctx.font = '800 ' + Math.round(ledH * .58) + 'px Segoe UI, Arial, sans-serif'; ctx.textBaseline = 'middle';
    const unit = W * .3, scroll = (s * 60) % (unit * boards.length);
    for (let k = -2; k < boards.length * 2 + 4; k++) {
      const bx = -W + k * unit - scroll - camX * .85, label = boards[((k % boards.length) + boards.length) % boards.length];
      ctx.fillStyle = k % 2 ? '#0d1a2b' : '#10233a'; ctx.fillRect(bx, ledY, unit - 3, ledH);
      ctx.fillStyle = k % 3 === 0 ? palette[0] : '#e9f1ff'; ctx.fillText(label, bx + 16, ledY + ledH / 2);
    }
    // As placas somem atrás do menu (lado esquerdo), para não brigar com a leitura.
    const fade = ctx.createLinearGradient(0, 0, W * .45, 0);
    fade.addColorStop(0, 'rgba(5,7,11,.92)'); fade.addColorStop(1, 'rgba(5,7,11,0)');
    ctx.fillStyle = fade; ctx.fillRect(-W, ledY, W * 1.45, ledH);
    ctx.restore();
    // Gramado em perspectiva, com listras de corte.
    const vx = W / 2 - camX * 1.2, groundTop = horizon;
    const grass = ctx.createLinearGradient(0, groundTop, 0, H * 1.2);
    grass.addColorStop(0, '#1f6b34'); grass.addColorStop(1, '#2f9a48');
    ctx.fillStyle = grass; ctx.fillRect(-W, groundTop, W * 3, H);
    for (let k = -14; k <= 14; k++) {
      if (k % 2) continue;
      const a = vx + k * W * .028, b = vx + k * W * .2, c = vx + (k + 1) * W * .2, d = vx + (k + 1) * W * .028;
      ctx.fillStyle = 'rgba(255,255,255,.045)'; ctx.beginPath(); ctx.moveTo(a, groundTop); ctx.lineTo(b, H * 1.2); ctx.lineTo(c, H * 1.2); ctx.lineTo(d, groundTop); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-W, groundTop + H * .03); ctx.lineTo(W * 2, groundTop + H * .03); ctx.stroke();               // linha lateral do outro lado
    ctx.beginPath(); ctx.moveTo(vx, groundTop + H * .03); ctx.lineTo(vx + (W / 2) * .0, H * 1.2); ctx.stroke();                 // meio-campo
    ctx.beginPath(); ctx.ellipse(vx, groundTop + H * .2, W * .17, H * .085, 0, 0, Math.PI * 2); ctx.stroke();                  // círculo central
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(vx, groundTop + H * .2, 4, 2.5, 0, 0, Math.PI * 2); ctx.fill();
    // Torres de refletores com brilho.
    for (const side of [-1, 1]) {
      const tx = W / 2 + side * W * .55 - camX * .2, ty = H * .02;
      ctx.fillStyle = '#0c1118'; ctx.fillRect(tx - 3, ty, 6, H * .3);
      ctx.fillStyle = '#dfe9f5'; ctx.fillRect(tx - W * .05, ty - H * .02, W * .1, H * .045);
      if (quality.effects > 0) {
        const glare = ctx.createRadialGradient(tx, ty, 0, tx, ty, W * .35);
        glare.addColorStop(0, 'rgba(255,255,255,.55)'); glare.addColorStop(.15, 'rgba(210,230,255,.18)'); glare.addColorStop(1, 'rgba(210,230,255,0)');
        ctx.fillStyle = glare; ctx.fillRect(tx - W * .35, ty - W * .35, W * .7, W * .7);
        ctx.fillStyle = 'rgba(220,235,255,.05)';
        ctx.beginPath(); ctx.moveTo(tx - W * .04, ty); ctx.lineTo(tx - side * W * .45, horizon); ctx.lineTo(tx - side * W * .1, horizon); ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
    // Clarão da saída do túnel se desfazendo.
    if (s < FLASH) { ctx.fillStyle = 'rgba(255,255,255,' + (1 - s / FLASH) + ')'; ctx.fillRect(0, 0, W, H); }
  }

  function frame(now) {
    const t = still ? TUNNEL + FLASH + 8 : (now - start) / 1000;
    const dt = Math.min(.05, last ? (now - last) / 1000 : .016);
    last = now;
    if (t < TUNNEL && !introDone) tunnel(t);
    else { introDone = true; stadium(t - TUNNEL, dt); }
  }
  function loop(now) {
    raf = 0;
    if (!visible || document.hidden || !canvas.isConnected) return;
    // Enquanto a abertura do jogo estiver na tela, a câmera espera na boca do túnel.
    if (!introDone && document.querySelector('.cine-opening')) start = now;
    const step = quality.fps ? 1000 / quality.fps : 0;
    if (!step || now - last >= step - 2) frame(now);
    raf = requestAnimationFrame(loop);
  }
  // Mostra a cena (na primeira vez com a saída do túnel). colors: cores do clube da última carreira.
  function show(colors) {
    ensureCanvas();
    const wanted = (colors || []).filter(c => /^#[0-9a-f]{6}$/i.test(c));
    const lum = c => parseInt(c.slice(1, 3), 16) * .3 + parseInt(c.slice(3, 5), 16) * .59 + parseInt(c.slice(5, 7), 16) * .11;
    const sat = c => { const v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); return Math.max(...v) - Math.min(...v); };
    // A cor mais viva vira a principal da festa; a outra (ou branco/preto) acompanha.
    const sorted = [...wanted].sort((x, y) => sat(y) - sat(x));
    const base = sorted[0] || '#1c7f6c', second = sorted[1] || (lum(base) > 200 ? '#15181d' : '#f4f4f4');
    const nextPalette = lum(base) < 40 && sat(base) < 40 ? ['#f4f4f4', base, '#f4f4f4'] : [base, second, base];
    const q = settings(), calm = reduced();
    const changed = !visible || nextPalette.join() !== palette.join() || q.effects !== quality.effects || q.particles !== quality.particles || calm !== still;
    palette = nextPalette; quality = q; still = calm;
    if (!visible) { visible = true; canvas.classList.add('on'); if (!introDone) start = performance.now() - 0; else start = performance.now() - (TUNNEL + FLASH + 2) * 1000; size(); }
    else if (changed) size();
    if (still) { frame(performance.now()); return; }
    if (!raf) raf = requestAnimationFrame(loop);
  }
  function hide() {
    if (!canvas || !visible) return;
    visible = false; canvas.classList.remove('on');
    cancelAnimationFrame(raf); raf = 0;
  }
  // Pula a entrada (clique ou tecla durante o túnel).
  function skip() { if (!introDone) { introDone = true; start = performance.now() - TUNNEL * 1000; } document.querySelector('.fc-menu')?.classList.add('fc-ready'); }
  return { show, hide, skip, get intro() { return visible && !introDone; }, get colors() { return palette.slice(); }, get played() { return introDone || reduced(); } };
})();
