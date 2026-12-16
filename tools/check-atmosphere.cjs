'use strict';
// Ultra Atmosphere: desenha o mesmo jogo em vários climas e horários num Chromium sem tela, avançando o relógio da
// partida, salva as imagens e falha se a luz do fim de tarde, os refletores, a chuva, o gramado molhado, a neblina,
// o jogo de manhã ou o desgaste do gramado não aparecerem (ou se a página der erro).
// Uso: node tools/check-atmosphere.cjs <pasta-de-saída>
const { chromium } = require('playwright');
const { mkdirSync, writeFileSync } = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..'), out = path.resolve(process.argv[2] || 'prints-clima');
mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1100, height: 620 } });
  const errors = []; page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  writeFileSync(out + '/_a.html', '<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0"><canvas id="c" style="width:100vw;height:100vh;display:block"></canvas>' + ['torcidas.js', 'pitch2d.js', 'ultra-stadium.js', 'living-world.js', 'ultrapitch.js'].map(f => '<script src="file://' + root + '/src/' + f + '"></script>').join('') + '</body></html>');
  await page.goto('file://' + out + '/_a.html');
  await page.evaluate(() => {
    window.__scene = (time, weather, seed) => {
      const UP = window.UltraPitch; UP.set({ tvCamera: false, zoom: .85 });
      const view = window.__view = UP.createView(document.getElementById('c'), { mine: ['home'] });
      const home = { id: 'g' + seed, name: 'Atlético Rubro', color: '#c4161c' }, away = { id: 'f', name: 'Esporte Celeste', color: '#2f6fd6' };
      const model = UP.stadiumFor(home, away, { capacity: 40000, crowd: 32000, week: 20, time, weather, homeLook: { a: '#c4161c', b: '#111' }, awayLook: { a: '#2f6fd6', b: '#fff' } });
      model.coaches = { home: 'A', away: 'B' };
      view.setup(model);
      const dir = window.__dir = window.BrasfcPitch.create(), list = [];
      for (const side of ['home', 'away']) for (let i = 0; i < 11; i++) list.push({ id: side + i, side, keeper: !i, f: i / 10, bu: 5 + i * 4, bv: 10 + (i * 37) % 80, seed: i });
      dir.sync(list); dir.start('home'); dir.snap();
      window.__t = performance.now(); window.__min = 0;
    };
    // avança o relógio da partida (minutos) desenhando ~6 quadros por minuto, com a bola passeando pelas áreas
    window.__play = (to, secs = 0) => {
      const frames = Math.max(1, Math.round((to - window.__min) * 6)), from = window.__min;
      for (let k = 0; k < frames + secs * 30; k++) {
        const min = Math.min(to, from + (to - from) * k / frames);
        window.__dir.update(1 / 30, { running: true }); window.__t += 33.4;
        const b = window.__dir.ball; b.x = 50 + 42 * Math.sin(k * .7); b.y = 50 + 20 * Math.cos(k * 1.3);
        window.__view.draw({ dir: window.__dir, labels: new Map(), running: true, minute: min }, window.__t);
      }
      window.__min = to;
      return window.__view.atmosphere;
    };
  });
  const run = async (name, time, weather, to, extra) => {
    const a = await page.evaluate(([time, weather, to, extra]) => { window.__scene(time, weather, 7); if (extra) eval(extra); return window.__play(to, 1); }, [time, weather, to, extra || '']);
    await page.screenshot({ path: out + '/clima-' + name + '.png' });
    return a;
  };
  const r = {};
  r.tardeCedo = await run('tarde-20', 'tarde', 'limpo', 20);
  r.tardeFim = await run('tarde-80', 'tarde', 'limpo', 80);
  r.noite = await run('noite', 'noite', 'limpo', 10);
  r.chuva = await run('chuva', 'dia', 'chuva', 70);
  r.virou = await run('virou-chuva', 'dia', 'nublado', 60, 'window.__view.forceRain = 0.7');
  r.neblina = await run('neblina', 'tarde', 'neblina', 10);
  r.manha = await run('manha', 'manha', 'limpo', 30);
  await b.close();
  console.log(JSON.stringify(r, null, 1), 'erros:', errors.length);
  const fail = [];
  if (!(r.tardeCedo.light === 0 && r.tardeCedo.dusk === 0)) fail.push('tarde cedo sem refletor e sem escurecer');
  if (!(r.tardeFim.light === 1 && r.tardeFim.dusk > .5)) fail.push('fim de tarde escuro com refletores');
  if (r.noite.light !== 1) fail.push('noite com refletores');
  if (!(r.chuva.rain > .3 && r.chuva.wet > .55)) fail.push('chuva e gramado molhado');
  if (!(r.virou.rain > .3 && r.virou.wet > 0)) fail.push('chuva começando no meio do jogo');
  if (r.neblina.fog !== 1) fail.push('neblina');
  if (!(r.manha.time === 'manha' && r.manha.light === 0)) fail.push('manhã');
  if (!(r.chuva.scuffs > 10 && r.tardeFim.scuffs > r.tardeCedo.scuffs)) fail.push('desgaste do gramado');
  if (fail.length || errors.length) { console.error('falhou', fail, errors); process.exit(1); }
})();
