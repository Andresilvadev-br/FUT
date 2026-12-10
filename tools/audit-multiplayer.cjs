'use strict';
/* Fase 05 · E2E do multiplayer local (hot seat), totalmente offline.
   Uso: node tools/audit-multiplayer.cjs [--coaches 4] [--layout dividida|sequencial] [--mode countries|same|mixed]
        [--size 1920x1080] [--rounds 1] [--crash] [--motion] [--shots pasta] [--transfer] [--manual-reload]
   Cria a carreira pela interface, passa a vez de cada treinador, joga rodadas completas com intervenções
   individuais (substituição, mentalidade e arraste no campo), confere a fila por ordem de criação, o isolamento
   entre treinadores, a retomada depois de fechar o jogo à força e os resultados gravados no save. */
const assert = require('node:assert/strict');
const { resolve, join } = require('node:path');
const { pathToFileURL } = require('node:url');
const { mkdirSync } = require('node:fs');
const { chromium } = require('playwright');

const arg = (name, fallback) => { const i = process.argv.indexOf('--' + name); return i < 0 ? fallback : process.argv[i + 1]; };
const flag = name => process.argv.includes('--' + name);
const log = (...items) => { if (process.env.DEBUG) console.error(new Date().toISOString().slice(11, 19), ...items); };
const COACHES = Number(arg('coaches', 4)), LAYOUT = arg('layout', 'dividida'), MODE = arg('mode', 'countries');
const [W, H] = arg('size', '1920x1080').split('x').map(Number), ROUNDS = Number(arg('rounds', 1)), SHOTS = arg('shots', '');
const URL = pathToFileURL(resolve(__dirname, '../dist/BRASFC-V2.html')).href;
const VERSION = require('../package.json').version;

async function main() {
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  const context = await browser.newContext({ viewport: { width: W, height: H }, reducedMotion: flag('motion') ? 'no-preference' : 'reduce' });
  const remote = [], errors = [];
  await context.route('**/*', route => { const url = route.request().url(); if (/^(file|data|blob):/.test(url)) return route.continue(); remote.push(url); return route.abort(); });
  await context.setOffline(true);
  await context.addInitScript(version => {
    localStorage.setItem('brasfc-v2:novidades-vistas', version);
    localStorage.setItem('brasfc-v2:ct-animacao', 'off');
    localStorage.setItem('brasfc-v2:graficos', JSON.stringify({ profile: 'economico', particles: 0, effects: 0, intensity: .6, sound: false, opening: false, fps: 60, volume: 0 }));
  }, VERSION);
  let page = await context.newPage();
  const watch = p => { p.on('pageerror', error => errors.push(error.message)); p.on('dialog', dialog => dialog.accept()); };
  watch(page);
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const shot = async name => { if (SHOTS) await page.screenshot({ path: join(SHOTS, name + '.png') }); };
  const act = (action, value) => '[data-action="' + action + '"]' + (value === undefined ? '' : '[data-value="' + value + '"]');
  const click = async (selector, timeout = 15000) => { await page.locator(selector).first().click({ timeout }); };
  const readSave = () => page.evaluate(async () => {
    const db = await new Promise((yes, no) => { const open = indexedDB.open('BRASFC V2', 1); open.onsuccess = () => yes(open.result); open.onerror = () => no(open.error); });
    const get = key => new Promise((yes, no) => { const read = db.transaction('storage').objectStore('storage').get(key); read.onsuccess = () => yes(read.result); read.onerror = () => no(read.error); });
    const [first] = await get('saves') || [];
    if (!first) { db.close(); return null; }
    const { state } = await get('save:' + first.id);
    db.close();
    const ids = state.results.map(result => result.id + '|' + result.year + '|' + result.week);
    const managed = state.coaches.map(coach => state.clubs[coach.clubId]).map(club => club && ({
      id: club.id, budget: club.budget, league: club.country + '-' + club.division,
      players: club.players.map(({ id, name, position, skill, salary, contract, releaseClause, appearanceBonus }) =>
        ({ id, name, position, skill, salary, contract, releaseClause, appearanceBonus }))
    }));
    return { managed, negotiation: state.negotiation?.step, activeCoach: state.activeCoach, week: state.week, ready: state.ready.length, results: state.results.length, distinct: new Set(ids).size,
      coaches: state.coaches.map(coach => coach.name), clubs: state.coaches.map(coach => coach.clubId),
      log: state.liveLog ? { tick: state.liveLog.tick, subs: state.liveLog.subs ?? null, actor: state.liveLog.actor ?? null, queue: (state.liveLog.queue || []).length, reason: state.liveLog.reason ?? null,
        resumePaused: state.liveLog.resumePaused ?? false, decisions: state.liveLog.decisions.length } : null };
  });
  const clearModals = async () => {
    for (let i = 0; i < 12; i++) {
      const button = page.locator('.modal-back button', { hasText: /^(Depois|Começar|OK|Entendi|Fechar|Continuar)$/ }).first();
      if (await button.count() && await button.isVisible()) { await button.click().catch(() => {}); await page.waitForTimeout(120); continue; }
      const close = page.locator('.modal-back [data-action="close-modal"]').first();
      if (await close.count() && await close.isVisible()) { await close.click().catch(() => {}); await page.waitForTimeout(120); continue; }
      break;
    }
  };

  // ---------- criação da carreira ----------
  await page.goto(URL);
  await click(act('new'));
  if (MODE !== 'same') await click(act('all-countries', 1));
  for (let i = 1; i < COACHES; i++) await click(act('add-coach'));
  for (let i = 0; i < COACHES; i++) {
    await page.locator('[data-input="coach-name"]').nth(i).fill('Técnico ' + (i + 1));
    await click(act('pick-open', i));
    if (MODE === 'same') for (let n = 0; n < i; n++) await click(act('pick-club', 1));
    else for (let n = 0; n < i; n++) await click(act('pick-country', 1));
    if (MODE === 'mixed' && i % 2) await click(act('pick-division', 1));
    await click(act('pick-confirm'));
  }
  if (SHOTS) await shot('01-setup');
  await click(act('start'));
  await page.waitForSelector(act('advance'), { timeout: 120000 });
  if (flag('transfer')) {
    assert.equal(COACHES, 2, 'use --coaches 2 --mode same');
    await clearModals();
    const opening = await readSave();
    const [buyer, seller] = opening.managed;
    const player = seller.players.filter(entry => entry.position === 'MEI').sort((a, b) => a.skill - b.skill)[0];
    assert.ok(player);
    await click(act('view', 'market'));
    await page.locator('[data-input=mk-league]').selectOption(seller.league);
    await page.locator('[data-input=mk-club]').selectOption(seller.id);
    await page.locator('[data-input=mk-q]').fill(player.name);
    await click(act('offer', seller.id + '|' + player.id));
    await page.locator('[data-input=bid]').fill('100000');
    await page.locator('[data-input=bid-salary]').fill('200000');
    await page.locator('[data-input=bid-years]').selectOption('2');
    await page.locator('[data-input=contract-bonus]').fill('20000');
    await page.locator('[data-input=contract-clause]').fill('9000000');
    await page.locator('[data-input=contract-appearance]').fill('2000');
    await click(act('bid', ''));
    await click(act('negotiation-open'));
    assert.equal((await readSave()).negotiation, 'seller');
    await page.locator('[data-input=counter]').fill('175000');
    await click(act('negotiation-counter'));
    await click(act('negotiation-open'));
    assert.equal((await readSave()).negotiation, 'buyer');
    await click(act('negotiation-accept'));
    await page.waitForFunction(() => !document.querySelector('.modal-back'));
    const settled = await readSave();
    assert.equal(settled.activeCoach, 0);
    assert.equal(settled.ready, 0);
    assert.equal(settled.week, opening.week);
    assert.equal(settled.managed[0].budget, buyer.budget - 195000);
    assert.equal(settled.managed[1].budget, seller.budget + 175000);
    assert.ok(!settled.managed[1].players.some(entry => entry.id === player.id));
    const signing = settled.managed[0].players.find(entry => entry.id === player.id);
    assert.equal(signing.salary, 50000);
    assert.equal(signing.contract, 3);
    assert.equal(signing.releaseClause, 9000000);
    assert.equal(signing.appearanceBonus, 2000);
    assert.deepEqual(remote, []);
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ humanTransfer: true, counter: 175000, signingFee: 20000, activeCoach: 0, offline: true }));
    await browser.close();
    return;
  }
  if (flag('manual-reload')) {
    assert.equal(COACHES, 1, 'use --coaches 1');
    await clearModals();
    await click(act('advance'));
    await click(act('live-pause'));
    await click(act('live-subs'));
    await page.waitForSelector('.bf-side.human');
    await page.waitForFunction(async () => {
      const db = await new Promise((ok, fail) => {
        const request = indexedDB.open('BRASFC V2', 1);
        request.onsuccess = () => ok(request.result);
        request.onerror = () => fail(request.error);
      });
      const read = key => new Promise((ok, fail) => {
        const request = db.transaction('storage').objectStore('storage').get(key);
        request.onsuccess = () => ok(request.result);
        request.onerror = () => fail(request.error);
      });
      try {
        const [save] = await read('saves');
        return (await read('save:' + save.id)).state.liveLog?.resumePaused === true;
      } finally { db.close(); }
    });
    const original = await readSave();
    assert.equal(original.log.resumePaused, true);
    await page.reload();
    await click(act('load'));
    await page.waitForSelector('.bf-side.human');
    await click(act('live-back'));
    await page.waitForFunction(() => document.querySelector('[data-action=live-pause]')?.textContent.includes('Continuar'));
    assert.deepEqual(remote, []);
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ pauseRestored: true, editableCoach: original.log.actor, offline: true }));
    await browser.close();
    return;
  }
  const report = { coaches: COACHES, layout: LAYOUT, mode: MODE, size: W + 'x' + H, rounds: [], interventions: 0, decisions: 0, handoffs: 0 };

  // Semanas sem jogo de treinador (datas de copa) são simuladas direto e não contam como rodada ao vivo.
  for (let round = 0, attempts = 0; round < ROUNDS && attempts < ROUNDS + 6; round++, attempts++) {
    await clearModals();
    // ---------- turnos: cada treinador confirma na ordem de criação ----------
    const before = await readSave();
    assert.equal(before.activeCoach, 0);
    for (let i = 0; i < COACHES; i++) {
      await clearModals();
      // Clique duplo no Jogar: a vez anda uma só vez.
      await page.evaluate(() => { const button = document.querySelector('[data-action="advance"]'); button.click(); button.click(); });
      if (i < COACHES - 1) {
        await page.waitForFunction(n => document.querySelector('.modal-back .turn-order li.now, .modal-back .handoff') && true, i + 1, { timeout: 30000 });
        const saved = await readSave();
        assert.equal(saved.activeCoach, i + 1, 'vez do treinador ' + (i + 2));
        assert.equal(saved.week, before.week, 'a rodada não começa antes da última confirmação');
        // Passagem de vez: o próximo treinador aparece com a ordem dos confirmados.
        const order = await page.locator('.turn-order li').evaluateAll(items => items.map(item => item.className));
        assert.equal(order.length, COACHES);
        assert.equal(order.filter(c => c === 'done').length, i + 1);
        assert.equal(order.indexOf('now'), i + 1);
        report.handoffs++;
        if (SHOTS && round === 0 && i === 0) await shot('02-vez');
        await page.locator('.modal-back button', { hasText: 'Começar' }).click();
      }
    }
    // ---------- rodada ao vivo ----------
    const started = await page.waitForSelector('#live .live, .modal-back', { timeout: 60000 });
    if (!(await page.locator('#live .live').count())) { await clearModals(); report.rounds.push({ week: before.week, live: false }); round--; continue; }
    const layoutNow = await page.evaluate(() => document.querySelector('.sp-mode [aria-checked="true"]')?.dataset.value || '');
    if (layoutNow && layoutNow !== LAYOUT) await click(act('live-layout', LAYOUT));
    await click(act('live-speed', 8));
    const batches = []; let batch = null, crashed = !flag('crash'), dragged = false, shotSplit = false;
    for (let guard = 0; guard < 4000; guard++) {
      const view = await page.evaluate(() => ({
        done: !!document.querySelector('[data-action="live-close"]'), next: !!document.querySelector('[data-action="live-next"]'),
        turn: document.querySelector('.bf-turn b')?.textContent || null, forced: !!document.querySelector('.bf-queue') || /vez de/i.test(document.querySelector('.bf-turn small')?.textContent || ''),
        editable: document.querySelectorAll('.bf-side.human').length, sides: document.querySelectorAll('.bf-side').length,
        cards: document.querySelectorAll('.sp-card').length, paused: !!document.querySelector('[data-action="live-pause"]') && /Continuar/.test(document.querySelector('[data-action="live-pause"]').textContent)
      }));
      if (guard % 50 === 0) log(JSON.stringify(view));
      if (view.done) break;
      if (view.next) { await click(act('live-next')); continue; }
      if (!view.sides) {
        if (batch) { batches.push(batch); batch = null; }
        if (SHOTS && !shotSplit && view.cards && round === 0) { await page.waitForTimeout(1500); await shot('03-rodada'); shotSplit = true; }
        // Fechamento inesperado depois do primeiro intervalo: o processo morre sem aviso e a carreira é reaberta.
        if (!crashed && batches.length) {
          crashed = true;
          log('queda forçada');
          await page.waitForTimeout(600);
          const saved = await readSave();
          const cdp = await context.newCDPSession(page);
          log('crash'); await Promise.race([cdp.send('Page.crash').catch(() => {}), new Promise(r => setTimeout(r, 3000))]);
          log('fechando'); await Promise.race([page.close().catch(() => {}), new Promise(r => setTimeout(r, 5000))]);
          log('reabrindo');
          page = await context.newPage(); watch(page);
          await page.goto(URL);
          await click(act('load'));
          await page.waitForSelector('#live .live', { timeout: 60000 });
          log('retomada'); const resumed = await readSave();
          assert.ok(resumed.log, 'a rodada continua no save');
          assert.equal(resumed.log.decisions, saved.log.decisions, 'decisões preservadas');
          if (saved.log.subs !== null && resumed.log.tick === saved.log.tick) {
            assert.equal(resumed.log.actor, saved.log.actor, 'treinador da janela preservado');
            assert.equal(resumed.log.reason, saved.log.reason, 'motivo da parada preservado');
            assert.equal(resumed.log.queue, saved.log.queue, 'fila de intervenções preservada');
          }
          assert.ok(resumed.log.tick >= saved.log.tick - 1, 'relógio preservado');
          report.crash = { tickBefore: saved.log.tick, tickResumed: resumed.log.tick, decisions: resumed.log.decisions };
          // Uma janela obrigatória ou a passagem de liga ocupa o lugar do botão
          // Pausar. O laço abaixo primeiro resolve o que foi restaurado.
          const pause = page.locator(act('live-pause')).first();
          if (await pause.isVisible() && (await pause.textContent()).includes('Continuar')) await pause.click();
          const speed = page.locator(act('live-speed', 8)).first();
          if (await speed.isVisible()) await speed.click();
          continue;
        }
        await page.waitForTimeout(120);
        continue;
      }
      // ---------- janela de um treinador ----------
      if (view.forced) {
        const stop = (await page.evaluate(() => window.__brasfcLive())).stop;
        if (batch && batch.stop !== stop) { batches.push(batch); batch = null; }
        batch ||= Object.assign([], { stop });
        batch.push(view.turn);
        report.interventions++;
        const reason = ((await page.locator('.bf-turn small').first().textContent()) || '').split('·')[0].trim();
        (report.reasons ||= {})[reason] = (report.reasons[reason] || 0) + 1;
        assert.equal(view.editable, 1, 'só o lado do treinador da vez fica editável');
        if (SHOTS && report.interventions === 1 && round === 0) await shot('04-intervalo');
        const side = page.locator('.bf-side.human');
        // Substituição: reserva (linha) e depois um titular de linha.
        const sub = side.locator('.bf-sub[data-action="live-pick"]').filter({ hasNotText: /GOL ·/ }).first();
        const man = side.locator('.bf-man[data-action="live-pick"]').nth(5);
        if (await sub.count() && await man.count()) {
          await sub.click(); await man.click(); report.decisions++;
          await page.waitForTimeout(80);
        }
        // Mentalidade: muda para outra opção.
        const mentality = side.locator('select[data-name="mentality"]');
        if (await mentality.count()) {
          const values = await mentality.locator('option').evaluateAll(options => options.map(option => option.value));
          const current = await mentality.inputValue();
          await mentality.selectOption(values.find(value => value !== current)); report.decisions++;
          await page.waitForTimeout(80);
        }
        // Campo tático: arrasta um titular para uma vaga livre da grade.
        if (!dragged) {
          const slot = side.locator('.bf-slot').first(), player = side.locator('.bf-man[data-ldrag]').nth(3);
          if (await slot.count() && await player.count()) {
            const from = await player.boundingBox(), to = await slot.boundingBox();
            await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2); await page.mouse.down();
            await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 }); await page.mouse.up();
            await page.waitForTimeout(250); dragged = true; report.decisions++;
          }
        }
        await click(act('live-back'));
        continue;
      }
      // Janela aberta sem fila (retomada de save antigo ou consulta): volta ao jogo.
      await click(act('live-back'));
    }
    if (batch) batches.push(batch);
    // A fila respeita a ordem de criação dos treinadores dentro de cada parada.
    for (const list of batches) {
      const order = list.map(name => Number(name.replace(/\D/g, '')));
      assert.deepEqual(order, [...order].sort((a, b) => a - b), 'ordem de criação na fila: ' + list.join(', '));
    }
    const playing = await readSave();
    assert.ok(playing.log, 'rodada registrada no save');
    assert.equal(playing.log.queue, 0);
    const stats = await page.evaluate(() => window.__brasfcLive());
    if (SHOTS && round === 0) await shot('05-fim');
    // Clique duplo em Continuar: a rodada fecha uma vez só.
    await page.evaluate(() => { const button = document.querySelector('[data-action="live-close"]'); button.click(); button.click(); });
    await page.waitForFunction(() => !document.querySelector('#live .live'), null, { timeout: 30000 });
    await page.waitForTimeout(400);
    const after = await readSave();
    assert.equal(after.log, null);
    assert.equal(after.week, before.week + 1, 'uma rodada encerrada');
    assert.equal(after.distinct, after.results, 'nenhum resultado duplicado');
    assert.equal(after.activeCoach, 0);
    report.rounds.push({ week: before.week, results: after.results - before.results, batches: batches.map(list => list.length), decisionsSaved: playing.log.decisions,
      simMsPerStep: +(stats.simMs / Math.max(1, stats.steps)).toFixed(2), maxStepMs: +stats.maxStepMs.toFixed(1), paintMs: +(stats.paintMs / Math.max(1, stats.paints)).toFixed(2), paints: stats.paints, steps: stats.steps, frames: stats.frames,
      heapMB: +((await page.evaluate(() => performance.memory?.usedJSHeapSize || 0)) / 1048576).toFixed(1), timersAfterClose: (await page.evaluate(() => window.__brasfcLive())).timers });
  }
  // Layout: nada sai da janela.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  assert.equal(overflow, false, 'sem rolagem horizontal');
  report.heapMB = +((await page.evaluate(() => performance.memory?.usedJSHeapSize || 0)) / 1048576).toFixed(1);
  if (flag('crash')) assert.ok(report.crash, 'a queda e a retomada foram exercitadas');
  assert.deepEqual(remote, [], 'nenhuma requisição externa');
  assert.deepEqual(errors, [], 'sem exceções na página');
  report.offline = true;
  console.log(JSON.stringify(report));
  await browser.close();
}
main().catch(error => { console.error(error); process.exit(1); });
