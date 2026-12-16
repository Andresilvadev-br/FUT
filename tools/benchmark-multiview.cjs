'use strict';
// Ultra Performance · MultiView: desenha N painéis lado a lado (2 colunas de 300 px; os que passam da tela ficam
// fora dela) com quadros de verdade (requestAnimationFrame) e mede o custo por quadro, os quadros lentos, quantas
// telas foram criadas e a memória delas. Falha se um quadro passar de 34 ms ou se houver mais de uma montagem por painel.
// Uso: node tools/benchmark-multiview.cjs [painéis]
const { chromium } = require('playwright');
const path = require('node:path'), root = path.resolve(__dirname, '..'), out = require('node:os').tmpdir();
(async () => {
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  const n = Number(process.argv[2] || 4);
  require('fs').writeFileSync(out + '/_m.html', '<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;display:grid;grid-template-columns:1fr 1fr;gap:4px}canvas{width:100%;height:300px;display:block}</style></head><body>' + Array.from({ length: n }, (_, i) => '<canvas id="c' + i + '"></canvas>').join('') + ['torcidas.js', 'pitch2d.js', 'ultra-stadium.js', 'living-world.js', 'ultrapitch.js'].map(f => '<script src="file://' + root + '/src/' + f + '"></script>').join('') + '</body></html>');
  await page.addInitScript(() => { const orig = Document.prototype.createElement; window.__cv = []; Document.prototype.createElement = function (t, ...a) { const el = orig.call(this, t, ...a); if (String(t).toLowerCase() === 'canvas') window.__cv.push(el); return el; }; });
  await page.goto('file://' + out + '/_m.html');
  const r = await page.evaluate(n => {
    const UP = window.UltraPitch; UP.set({ tvCamera: true });
    const panes = [];
    for (let i = 0; i < n; i++) {
      const view = UP.createView(document.getElementById('c' + i), { mine: [], multi: n > 1 });
      const home = { id: 'h' + i, name: 'Clube ' + i, color: ['#c4161c', '#2f6fd6', '#0a7d3b', '#f0b400', '#6a2c91'][i % 5] }, away = { id: 'a' + i, name: 'Rival ' + i, color: '#222' };
      view.setup(UP.stadiumFor(home, away, { capacity: 20000 + i * 12000, crowd: 18000 + i * 9000, week: 5, homeLook: { a: home.color, b: '#fff' }, awayLook: { a: '#222', b: '#fff' } }));
      const dir = window.BrasfcPitch.create(), list = [];
      for (const side of ['home', 'away']) for (let k = 0; k < 11; k++) list.push({ id: side + k, side, keeper: !k, f: k / 10, bu: 5 + k * 4, bv: 10 + (k * 37) % 80, seed: k });
      dir.sync(list); dir.start('home'); dir.snap();
      panes.push({ view, dir });
    }
    return new Promise(done => {
      const work = [], gaps = []; let last = null, f = 0;
      const step = now => {
        const s0 = performance.now();
        for (const p of panes) { p.dir.update(1 / 60, { running: true }); p.view.draw({ dir: p.dir, labels: new Map(), running: true, minute: 30 }, now); }
        if (f > 60) { work.push(performance.now() - s0); gaps.push(now - last); }
        last = now; f++;
        if (f < 420) requestAnimationFrame(step);
        else {
          work.sort((x, y) => x - y); const mem = window.__cv.reduce((x, c) => x + c.width * c.height * 4, 0);
          done({ med: work[work.length >> 1], p95: work[Math.floor(work.length * .95)], fps: Math.round(1000 * gaps.length / gaps.reduce((x, y) => x + y, 0)), slow: gaps.filter(g => g > 34).length, canvases: window.__cv.length, MB: Math.round(mem / 1048576), drawn: panes.filter(p => !p.view.perf.skipped).length, rebuilds: panes.reduce((x, p) => x + p.view.perf.static, 0) });
        }
      };
      requestAnimationFrame(step);
    });
  }, n);
  console.log(n, 'painéis', JSON.stringify(r), errors);
  if (errors.length || r.slow > 0 || r.rebuilds > n) process.exit(1);
  await b.close();
})();
