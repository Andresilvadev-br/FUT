'use strict';
// Galeria visual do Ultra Pitch: desenha estádios (arquitetura × capacidade × horário × clima × cenário) com o renderizador
// de verdade num Chromium sem tela e salva uma imagem por combinação e uma prancha com todas.
// Uso: node tools/gallery-ultrapitch.cjs <pasta-de-saída> [filtro-json] [--size=960x540]
//   filtro: {"architecture":["arena"],"time":["noite"],"capacity":["cap",30000]} limita as combinações ("cap" = capacidade de referência
//   da arquitetura; "wide": true afasta a câmera para ver o estádio inteiro).
const { chromium } = require('playwright');
const { mkdirSync, writeFileSync } = require('node:fs');
const { resolve } = require('node:path');
const root = resolve(__dirname, '..');
const out = resolve(process.argv[2] || 'galeria-ultrapitch');
const filter = process.argv[3] && !process.argv[3].startsWith('--') ? JSON.parse(process.argv[3]) : {};
const sizeArg = (process.argv.find(a => a.startsWith('--size=')) || '--size=960x540').slice(7).split('x').map(Number);
mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: sizeArg[0], height: sizeArg[1] }, deviceScaleFactor: 1 });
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
    for (const architecture of archs) for (const cap of filter.capacity || [6000, 22000, 48000, 75000]) for (const capacity of [cap === 'cap' ? window.UltraStadium.spec(architecture).cap : cap]) for (const time of pick('time', ['dia', 'noite'])) for (const weather of pick('weather', ['limpo']))
      for (const scenery of filter.scenery || [undefined]) out.push({ architecture, capacity, time, weather, scenery, wide: !!filter.wide, access: filter.access, zoom: filter.zoom, extra: filter.arena });
    return out;
  }, filter);
  const shots = [];
  for (const combo of combos) {
    const name = [combo.architecture, combo.capacity, combo.time, combo.weather, combo.scenery].filter(Boolean).join('-');
    await page.evaluate(combo => {
      const UP = window.UltraPitch, canvas = document.getElementById('c');
      window.__view?.destroy?.();
      if (combo.wide) UP.set({ tvCamera: false, zoom: combo.zoom || .85 });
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
      let t = performance.now();
      for (let i = 0; i < 40; i++) { dir.update(1 / 30, { running: true, share: .5 }); t += 34; view.draw({ dir, labels: new Map(), running: true }, t); }
      // Medição: 3 s de quadros reais (requestAnimationFrame, como no jogo): tempo de cada quadro e quadros perdidos.
      return new Promise(done => {
        const gaps = [], work = []; let last = 0, start = 0;
        const loop = now => {
          if (!start) start = now; else gaps.push(now - last);
          last = now;
          dir.update(1 / 60, { running: true, share: .5 });
          const a = performance.now(); view.draw({ dir, labels: new Map(), running: true }, now); work.push(performance.now() - a);
          if (now - start < 3000) requestAnimationFrame(loop);
          else { work.sort((x, y) => x - y); const avg = work.reduce((x, y) => x + y, 0) / work.length; done({ avg, p95: work[Math.floor(work.length * .95)], max: Math.max(...gaps), slow: gaps.filter(g => g > 34).length, fps: 1000 * gaps.length / gaps.reduce((x, y) => x + y, 0) }); }
        };
        requestAnimationFrame(loop);
      });
    }, combo).then(r => { combo.ms = r; });
    const file = out + '/' + name + '.png';
    await page.screenshot({ path: file });
    shots.push({ name, file, ms: combo.ms });
  }
  writeFileSync(out + '/index.json', JSON.stringify({ shots, errors }, null, 1));
  for (const s of shots) console.log(s.name.padEnd(34), 'média', s.ms.avg.toFixed(2), 'ms  p95', s.ms.p95.toFixed(2), 'fps', s.ms.fps.toFixed(0), 'pior intervalo', s.ms.max.toFixed(0), 'ms  quedas', s.ms.slow);
  console.log(shots.length + ' imagens em ' + out + (errors.length ? '\nerros:\n' + errors.slice(0, 10).join('\n') : ''));
  await browser.close();
})();
