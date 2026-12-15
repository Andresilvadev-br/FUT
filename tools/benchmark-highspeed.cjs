'use strict';
// Benchmark do aplicativo completo: CPU do motor + diretor + Canvas + HUD + autosave.
const { chromium } = require('playwright');
const { writeFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const html = resolve(process.argv[2] || 'dist/BRASFC-V2.html');
const output = process.argv[3] || 'highspeed.json';
(async () => {
  const browser = await chromium.launch();
  const results = [];
  try {
    const speeds = (process.env.BENCH_SPEEDS || '1,2,4,8').split(',').map(Number);
    const version = process.env.BENCH_VERSION || require('../package.json').version;
    for (const speed of speeds) {
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
      await context.addInitScript(version => {
        localStorage.setItem('brasfc-v2:novidades-vistas', version);
        localStorage.setItem('brasfc-v2:versao-aberta', version);
        localStorage.setItem('brasfc-v2:nextgen-etapas-vistas', '99');
        localStorage.setItem('brasfc-v2:camera-lenta', '0');
        let seed = 20261215; Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
        localStorage.setItem('brasfc-v2:ct-animacao', 'off');
        localStorage.setItem('brasfc-v2:tela-de-jogo', JSON.stringify({ mode: 'ultrapitch', quality: 'media', entrance: false, audio: { master: 0 } }));
        localStorage.setItem('brasfc-v2:graficos', JSON.stringify({ profile: 'equilibrado', fps: 60, sound: false, opening: false }));
      }, version);
      const page = await context.newPage(), errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.on('dialog', d => d.accept());
      const action = (a, v) => '[data-action="' + a + '"]' + (v === undefined ? '' : '[data-value="' + v + '"]');
      const click = (a, v) => page.locator(action(a, v)).first().click({ timeout: 30000 });
      await page.goto(pathToFileURL(html).href);
      await page.waitForSelector(action('new'), { timeout: 60000 });
      const closeNews = page.locator('.wn-close');
      if (await closeNews.isVisible()) await closeNews.click();
      await click('new');
      await page.locator('[data-input="coach-name"]').first().fill('Benchmark');
      await click('pick-open', 0); await click('pick-club', 1); await click('pick-confirm'); await click('start');
      await page.waitForSelector(action('advance'), { timeout: 120000 });
      // A apresentação de criação pode terminar depois de o botão Jogar já existir.
      // Só interagir com a carreira depois de fechar a cinemática e os avisos reais.
      await page.locator('.cine-layer').waitFor({ state: 'hidden', timeout: 90000 });
      for (let i = 0; i < 20; i++) {
        const modal = page.locator('.modal-back').first();
        if (!(await modal.isVisible())) { await page.waitForTimeout(350); if (!(await modal.isVisible())) break; }
        const close = modal.locator('button').filter({ hasText: /^(Depois|Começar|OK|Entendi|Fechar|Continuar)$/ }).first();
        if (await close.isVisible()) await close.click();
        else {
          const explicit = modal.locator('[data-action="close-modal"]').first();
          if (await explicit.isVisible()) await explicit.click();
          else await modal.click({ position: { x: 4, y: 4 } });
        }
        await page.waitForTimeout(350);
        await page.locator('.cine-layer').waitFor({ state: 'hidden', timeout: 90000 });
      }
      await page.locator('.modal-back').waitFor({ state: 'hidden', timeout: 15000 });
      await click('advance');
      await page.waitForSelector('#live .upx canvas', { timeout: 60000 });
      await click('live-speed', speed);
      await page.waitForFunction(() => { const t = window.__brasfcTest.live(); return t && !t.introWait && !t.intro?.some(Boolean) && t.tick > 0; });
      await page.waitForTimeout(1200);
      const result = await page.evaluate(async speed => {
        const gaps = [], draws = [], tasks = [], step = window.__brasfcLive(), first = window.__brasfcTest.live().tick;
        window.__brasfcPerf?.('start');
        const observer = typeof PerformanceObserver === 'function' && PerformanceObserver.supportedEntryTypes?.includes('longtask') ? new PerformanceObserver(list => { for (const e of list.getEntries()) tasks.push(e.duration); }) : null;
        observer?.observe({ entryTypes: ['longtask'] });
        const view = window.__brasfcTest.mm().view, original = view.draw;
        view.draw = function (...args) { const at = performance.now(), result = original.apply(this, args); if (result) draws.push({ at, ms: performance.now()-at }); return result; };
        const canvas = document.querySelector('#live .upx canvas');
        let last = performance.now(), begin = last, frames = 0;
        await new Promise(done => {
          const loop = now => {
            if (!document.querySelector('#live .upx canvas') || !window.__brasfcTest.live() || now - begin >= 12000) { done(); return; }
            if (frames++) gaps.push(now - last); last = now; requestAnimationFrame(loop);
          }; requestAnimationFrame(loop);
        });
        observer?.disconnect(); view.draw = original;
        const stats = window.__brasfcLive(), end = window.__brasfcTest.live();
        const drawGaps = draws.slice(1).map((d,i) => d.at - draws[i].at), ds = drawGaps.slice().sort((a,b)=>b-a);
        const drawMs = draws.map(d=>d.ms).sort((a,b)=>a-b);
        const frameSpan = drawGaps.reduce((a,b)=>a+b,0);
        const sorted = gaps.slice().sort((a,b) => b-a), tail = sorted.slice(0, Math.max(1, Math.ceil(gaps.length*.01)));
        const sum = gaps.reduce((a,b) => a+b,0);
        return { speed, duration: sum, renderedFps: 1000*drawGaps.length / Math.max(1,frameSpan), renderStalls: drawGaps.filter(g=>g>29.2).length, renderP99: ds[Math.min(ds.length-1,Math.floor(ds.length*.01))] || 0, renderWorst: ds[0] || 0, drawP95: drawMs[Math.floor(drawMs.length*.95)] || 0, longTasks: tasks.length, longestTask: Math.max(0,...tasks), fps: 1000*gaps.length / Math.max(1,sum), stalls: gaps.filter(g => g > 29.2).length,
          p99Gap: sorted[Math.min(sorted.length-1, Math.floor(sorted.length*.01))] || 0, worstGap: sorted[0] || 0,
          onePercentLow: 1000*tail.length/Math.max(1,tail.reduce((a,b) => a+b,0)), ticks: (end?.tick || first)-first,
          simMs: stats.simMs-step.simMs, steps: stats.steps-step.steps, maxStepMs: stats.maxStepMs,
          pressure: stats.pacePressure, audit: window.__brasfcPerf?.(), canvasPreserved: canvas === document.querySelector('#live .upx canvas') };
      }, speed);
      assert.deepEqual(errors, [], 'erros JavaScript');
      assert.ok(result.duration >= 3000 && result.ticks > 0, 'partida ativa para medição');
      assert.ok(result.renderedFps > 0, 'nenhum quadro efetivamente renderizado');
      results.push(result); writeFileSync(output, JSON.stringify(results, null, 2)); console.log(JSON.stringify(result));
      await context.close();
    }
  } finally { await browser.close(); }
  writeFileSync(output, JSON.stringify(results, null, 2));
})().catch(error => { console.error(error); process.exitCode=1; });
