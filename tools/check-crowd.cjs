const { chromium } = require('playwright');
'use strict';
// Ultra Crowd: desenha a torcida viva num Chromium sem tela (mosaico em etapas, bandeirão, ola e avalanche) e a beira do campo,
// salva as imagens e falha se algum efeito não disparar ou se a página der erro.
// Uso: node tools/check-crowd.cjs <pasta-de-saída>
const { mkdirSync } = require('node:fs');
const root = require('node:path').resolve(__dirname, '..'), out = require('node:path').resolve(process.argv[2] || 'prints-torcida');
mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1100, height: 620 } });
  const errors = []; page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  require('fs').writeFileSync(out + '/_c.html', '<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0"><canvas id="c" style="width:100vw;height:100vh;display:block"></canvas>' + ['torcidas.js', 'pitch2d.js', 'ultra-stadium.js', 'living-world.js', 'ultrapitch.js'].map(f => '<script src="file://' + root + '/src/' + f + '"></script>').join('') + '</body></html>');
  await page.goto('file://' + out + '/_c.html');
  await page.evaluate(() => {
    const UP = window.UltraPitch; UP.set({ tvCamera: false, zoom: .85 });
    const view = window.__view = UP.createView(document.getElementById('c'), { mine: ['home'] });
    const home = { id: 'g', name: 'Atlético Rubro', color: '#c4161c' }, away = { id: 'f', name: 'Esporte Celeste', color: '#2f6fd6' };
    const model = UP.stadiumFor(home, away, { capacity: 60000, crowd: 55000, big: true, week: 3, time: 'dia', weather: 'limpo', arena: { style: 'arena', custom: true, roof: 2, seats: 2, lights: 2, screen: 2 }, homeLook: { a: '#c4161c', b: '#111' }, awayLook: { a: '#2f6fd6', b: '#fff' } });
    model.coaches = { home: 'Técnico A', away: 'Técnico B' };
    view.setup(model);
    const dir = window.__dir = window.BrasfcPitch.create(), list = [];
    for (const side of ['home', 'away']) for (let i = 0; i < 11; i++) list.push({ id: side + i, side, keeper: !i, f: i / 10, bu: 5 + i * 4, bv: 10 + (i * 37) % 80, seed: i });
    dir.sync(list); dir.start('home'); dir.snap();
    window.__t = performance.now();
    window.__step = secs => { for (let k = 0; k < secs * 30; k++) { dir.update(1 / 30, { running: true }); window.__t += 33.4; view.draw({ dir, labels: new Map(), running: true, minute: 30 }, window.__t); } };
    window.__step(.5);
    view.touchTest.empty(0, 0); view.touchTest.empty(null);
  });
  const shot = async (name, fn, secs) => { await page.evaluate(([fn, secs]) => { if (fn) eval(fn); window.__step(secs); }, [fn, secs]); await page.screenshot({ path: out + '/crowd-' + name + '.png' }); };
  const ready = await page.evaluate(() => window.__view.mosaicReady);
  await shot('mos1', 'window.__view.touchTest.mosaic()', 1.3);
  await shot('mos2', null, 2.0);
  await shot('mos3', null, 2.5);
  await shot('band', 'window.__view.touchTest.bandeirao("home")', 2.5);
  await shot('ola', 'window.__view.touchTest.ola()', 3);
  await shot('aval', 'window.__view.react("goal","home")', .5);
  const fx = await page.evaluate(() => window.__view.crowdFx);
  // Living Touchline: bandeirinha levanta a bandeira no impedimento, fotógrafos disparam flash na chance.
  await shot('beira', 'window.__view.react("offside","home"); window.__view.react("chance","home")', .6);
  const crew = await page.evaluate(() => window.__view.crew);
  await b.close();
  console.log('mosaico pronto:', ready, 'efeitos:', fx, 'beira:', crew, 'erros:', errors.length);
  const miss = ['mosaico', 'bandeirao', 'ola', 'avalanche'].filter(k => !fx[k]);
  if (!(crew.bandeirinhas === 2 && crew.fotografos === 8 && crew.segurancas === 8 && crew.cinegrafista === 1 && crew.bandeira >= 1 && crew.flashes >= 1)) miss.push('beira');
  if (!ready || miss.length || errors.length) { console.error('falhou', { ready, miss, errors }); process.exit(1); }
})();
