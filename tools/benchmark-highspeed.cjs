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
    for (const speed of [4, 8]) {
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
      await context.addInitScript(() => {
        localStorage.setItem('brasfc-v2:ct-animacao', 'off');
        localStorage.setItem('brasfc-v2:tela-de-jogo', JSON.stringify({ mode: 'ultrapitch', quality: 'media', entrance: false, audio: { master: 0 } }));
        localStorage.setItem('brasfc-v2:graficos', JSON.stringify({ profile: 'equilibrado', fps: 60, sound: false, opening: false }));
      });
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
      await click('pick-open', 0); await click('pick-confirm'); await click('start');
      await page.waitForSelector(action('advance'), { timeout: 120000 });
      for (let i = 0; i < 12; i++) {
        const close = page.locator('.modal-back button').filter({ hasText: /^(Depois|Começar|OK|Entendi|Fechar|Continuar)$/ }).first();
        if (!(await close.isVisible())) break;
        await close.click(); await page.waitForTimeout(100);
      }
      await click('advance');
      await page.waitForSelector('#live .upx canvas', { timeout: 60000 });
      await click('live-speed', speed);
      await page.waitForFunction(() => { const t = window.__brasfcTest.live(); return t && !t.introWait && !t.intro?.some(Boolean) && t.tick > 0; });
      const result = await page.evaluate(async speed => {
        const gaps = [], step = window.__brasfcLive(), first = window.__brasfcTest.live().tick;
        const canvas = document.querySelector('#live .upx canvas');
        let last = performance.now(), begin = last, frames = 0;
        await new Promise(done => {
          const loop = now => {
            if (!document.querySelector('#live .upx canvas') || !window.__brasfcTest.live() || now - begin >= 6500) { done(); return; }
            if (frames++) gaps.push(now - last); last = now; requestAnimationFrame(loop);
          }; requestAnimationFrame(loop);
        });
        const stats = window.__brasfcLive(), end = window.__brasfcTest.live();
        const sorted = gaps.slice().sort((a,b) => b-a), tail = sorted.slice(0, Math.max(1, Math.ceil(gaps.length*.01)));
        const sum = gaps.reduce((a,b) => a+b,0);
        return { speed, duration: sum, fps: 1000*gaps.length / Math.max(1,sum), stalls: gaps.filter(g => g > 29.2).length,
          p99Gap: sorted[Math.min(sorted.length-1, Math.floor(sorted.length*.01))] || 0, worstGap: sorted[0] || 0,
          onePercentLow: 1000*tail.length/Math.max(1,tail.reduce((a,b) => a+b,0)), ticks: (end?.tick || first)-first,
          simMs: stats.simMs-step.simMs, steps: stats.steps-step.steps, maxStepMs: stats.maxStepMs,
          pressure: stats.pacePressure, canvasPreserved: canvas === document.querySelector('#live .upx canvas') };
      }, speed);
      assert.deepEqual(errors, [], 'erros JavaScript');
      assert.ok(result.duration >= 3000 && result.ticks > 0, 'partida ativa para medição');
      results.push(result); console.log(JSON.stringify(result));
      await context.close();
    }
  } finally { await browser.close(); }
  writeFileSync(output, JSON.stringify(results, null, 2));
})().catch(error => { console.error(error); process.exitCode=1; });
