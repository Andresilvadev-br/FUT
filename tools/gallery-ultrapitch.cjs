'use strict';
// Galeria visual do Ultra Pitch: desenha estádios (arquitetura × capacidade × horário × clima × cenário) com o renderizador
// de verdade num Chromium sem tela e salva uma imagem por combinação e uma prancha com todas.
// Uso: node tools/gallery-ultrapitch.cjs <pasta-de-saída> [filtro-json] [--size=960x540]
//   filtro: {"architecture":["arena"],"time":["noite"],"capacity":["cap",30000]} limita as combinações ("cap" = capacidade de referência
//   da arquitetura; "wide": true afasta a câmera para ver o estádio inteiro).
const { chromium } = require('playwright');
const { mkdirSync, writeFileSync } = require('node:fs');
const { resolve } = require('node:path');
const root = process.env.BRASFC_BENCH_ROOT ? resolve(process.env.BRASFC_BENCH_ROOT) : resolve(__dirname, '..');
const out = resolve(process.argv[2] || 'galeria-ultrapitch');
const filter = process.argv[3] && !process.argv[3].startsWith('--') ? JSON.parse(process.argv[3]) : {};
const sizeArg = (process.argv.find(a => a.startsWith('--size=')) || '--size=960x540').slice(7).split('x').map(Number);
const strict = process.argv.includes('--strict'), stress = process.argv.includes('--stress');
const target = Number((process.argv.find(a => a.startsWith('--target-fps=')) || '--target-fps=60').split('=')[1]);
if (!Number.isFinite(target) || target < 30 || target > 500) throw Error('target-fps deve estar entre 30 e 500');
mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: sizeArg[0], height: sizeArg[1] }, deviceScaleFactor: 1 });
  // Mesma sequência aleatória nas duas versões para reduzir a variação entre amostras.
  await page.addInitScript(() => { let seed = 123456789; Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296); });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  writeFileSync(out + '/_galeria.html', '<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;background:#000"><canvas id="c" style="width:100vw;height:100vh;display:block"></canvas>' +
    ['torcidas.js', 'pitch2d.js', 'ultra-stadium.js', 'living-world.js', 'ultrapitch.js'].map(f => '<script src="file://' + root + '/src/' + f + '"></script>').join('') + '</body></html>');
  await page.goto('file://' + out + '/_galeria.html');
  if (errors.length) throw Error('falha ao carregar: ' + errors.join('\n'));
  const combos = await page.evaluate(filter => {
    const UP = window.UltraPitch;
    const pick = (key, list) => filter[key] ? list.filter(v => filter[key].includes(v)) : list;
    const archs = pick('architecture', UP.ARCHITECTURES || ['modesto', 'popular', 'classico', 'europeu', 'arena']);
    const out = [];
    for (const architecture of archs) for (const cap of filter.capacity || [6000, 22000, 48000, 75000]) for (const capacity of [cap === 'cap' ? window.UltraStadium.spec(architecture).cap : cap]) for (const time of (filter.time || ['dia', 'noite'])) for (const weather of (filter.weather || ['limpo']))
      for (const scenery of filter.scenery || [undefined]) out.push({ architecture, capacity, time, weather, scenery, wide: !!filter.wide, access: filter.access, zoom: filter.zoom, extra: filter.arena });
    return out;
  }, filter);
  if (!combos.length) { await browser.close(); throw Error('Nenhum cenário selecionado; benchmark não executado'); }
  const shots = [];
  for (const combo of combos) {
    const name = [combo.architecture, combo.capacity, combo.time, combo.weather, combo.scenery].filter(Boolean).join('-');
    await page.evaluate(({ combo, target, stress }) => {
      const UP = window.UltraPitch, canvas = document.getElementById('c');
      window.__view?.destroy?.();
      if (combo.wide) UP.set({ tvCamera: false, zoom: combo.zoom || .85 });
      UP.set({ quality: target > 120 ? 'ultra' : target > 60 ? 'alta' : 'media' });
      const view = window.__view = UP.createView(canvas, { mine: ['home'] });
      const home = { id: 'galeria-' + combo.architecture, name: 'Atlético Rubro', color: '#c4161c' }, away = { id: 'galeria-fora', name: 'Esporte Celeste', color: '#2f6fd6' };
      const arena = { style: UltraStadium.spec(combo.architecture).family, architecture: combo.architecture, custom: true, roof: 2, seats: 2, lights: 2, screen: 1, access: combo.access ?? 2, pitch: 1, ...(combo.extra || {}) };
      const model = UP.stadiumFor(home, away, { capacity: combo.capacity, crowd: combo.capacity * .8, week: 3, time: combo.time, weather: combo.weather, arena, homeLook: { a: '#c4161c', b: '#111' }, awayLook: { a: '#2f6fd6', b: '#fff' } });
      if (combo.scenery) model.scenery = combo.scenery;
      if (combo.zoom) UP.set({ tvCamera: false, zoom: combo.zoom });
      view.setup(model);
      const dir = window.BrasfcPitch.create(), list = [];
      const spots = [[50, 95], [15, 75], [38, 78], [62, 78], [85, 75], [30, 55], [50, 58], [70, 55], [20, 30], [50, 25], [80, 30]];
      for (const side of ['home', 'away']) spots.forEach(([x, y], i) => { const keeper = !i, f = keeper ? 0 : Math.max(.08, (100 - y) / 90); list.push({ id: side + i, side, keeper, f, bu: keeper ? 3 : 8 + f * 38, bv: 10 + x * .8, seed: i * 1.7 }); });
      dir.sync(list); dir.start('home'); dir.snap();
      // Mede quadros realmente desenhados, incluindo picos de efeitos, não apenas callbacks do navegador.
      const labels = new Map(), state = { dir, labels, running: true };
      return new Promise(done => {
        const gaps = [], work = [], stamps = []; let last = null, start = null, lastDraw = null, minScale = 1, fired = 0;
        const loop = now => {
          if (start === null) start = now;
          const dt = last === null ? 1 / 60 : Math.min(.1, (now - last) / 1000); last = now;
          dir.update(dt, { running: true, share: .5 });
          const elapsed = now - start - 2000;
          if (stress && elapsed >= 1000 + fired * 3000 && fired < 5) {
            view.touchTest.flares('home'); view.touchTest.flares('away');
            view.touchTest.ola(); view.touchTest.mosaic(); view.touchTest.bandeirao('home'); view.touchTest.kick('home');
            view.touchTest.empty(fired % 2 ? .15 : .65, fired % 2 ? .05 : .35);
            fired++;
          }
          const a = performance.now(), drawn = view.draw(state, now), cost = performance.now() - a;
          if (elapsed >= 0 && drawn) {
            if (lastDraw !== null) gaps.push(now - lastDraw);
            lastDraw = now; stamps.push(now); work.push(cost);
            minScale = Math.min(minScale, view.performance.scale);
          }
          if (elapsed < (stress ? 20000 : 5000)) requestAnimationFrame(loop);
          else {
            const q = (arr, p) => arr.slice().sort((x, y) => x - y)[Math.min(arr.length - 1, Math.floor(arr.length * p))] || 0;
            let left = 0, minFps = Infinity, violations = 0;
            for (let i = 0; i < stamps.length; i++) {
              while (stamps[i] - stamps[left] >= 1000) left++;
              if (stamps[i] - stamps[0] >= 1000) { const fps = i - left + 1; minFps = Math.min(minFps, fps); if (fps < target - 10) violations++; }
            }
            // Uma média de 60 FPS pode esconder um congelamento isolado: mede cada intervalo,
            // o 1% mais lento e as janelas de 250 ms, além da janela de um segundo.
            let shortLeft = 0, shortViolations = 0;
            for (let i = 0; i < stamps.length; i++) {
              while (stamps[i] - stamps[shortLeft] >= 250) shortLeft++;
              if (stamps[i] - stamps[0] >= 250 && (i - shortLeft + 1) * 4 < target - 10 - 4) shortViolations++;
            }
            const sorted = gaps.slice().sort((x, y) => y - x), tail = sorted.slice(0, Math.max(1, Math.ceil(sorted.length * .01)));
            const onePercentLow = tail.length ? 1000 * tail.length / tail.reduce((x, y) => x + y, 0) : 0;
            // Dois períodos do monitor = ao menos um frame perdido em taxa nativa.
            const stalls = gaps.filter(g => g > 1.75 * 1000 / target + 1).length;
            const avg = work.reduce((x, y) => x + y, 0) / Math.max(1, work.length);
            const fps = stamps.length > 1 ? 1000 * (stamps.length - 1) / (stamps.at(-1) - stamps[0]) : 0;
            done({ avg, p95: q(work, .95), p99Gap: q(gaps, .99), max: Math.max(0, ...gaps), slow: gaps.filter(g => g > 1000 / (target - 10) + 1).length, fps, minFps: Number.isFinite(minFps) ? minFps : 0, violations, shortViolations, stalls, onePercentLow, minScale, target });
          }
        };
        requestAnimationFrame(loop);
      });
    }, { combo, target, stress }).then(r => { combo.ms = r; });
    const file = out + '/' + name + '.png';
    await page.screenshot({ path: file });
    shots.push({ name, file, ms: combo.ms });
  }
  writeFileSync(out + '/index.json', JSON.stringify({ shots, errors }, null, 1));
  for (const s of shots) console.log(s.name.padEnd(34), 'média', s.ms.avg.toFixed(2), 'ms  p95', s.ms.p95.toFixed(2), 'fps', s.ms.fps.toFixed(0), 'pior intervalo', s.ms.max.toFixed(0), 'ms  quedas', s.ms.slow, 'mínimo 1s', s.ms.minFps, 'violações', s.ms.violations, 'violações 250ms', s.ms.shortViolations, 'travadas', s.ms.stalls, '1% low', s.ms.onePercentLow.toFixed(1), 'escala mínima', s.ms.minScale);
  console.log(shots.length + ' imagens em ' + out + (errors.length ? '\nerros:\n' + errors.slice(0, 10).join('\n') : ''));
  await browser.close();
  if (strict && (errors.length || !shots.length || shots.some(s => s.ms.minFps < target - 10 || s.ms.violations > 0 || s.ms.shortViolations > 0 || s.ms.stalls > 0 || s.ms.onePercentLow < target - 10))) process.exitCode = 1;
})();
