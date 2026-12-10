'use strict';

const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { mkdtemp, readFile, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { pathToFileURL } = require('node:url');

async function until(check, label, milliseconds = 15000) {
  const end = Date.now() + milliseconds;
  do {
    const value = await check();
    if (value) return value;
    await delay(60);
  } while (Date.now() < end);
  throw Error('Tempo esgotado: ' + label);
}

async function main() {
  const profile = await mkdtemp(join(tmpdir(), 'brasfc-e2e-'));
  const browser = spawn(process.env.CHROMIUM || 'chromium', [
    '--headless', '--no-sandbox', '--disable-dev-shm-usage', '--remote-debugging-port=0',
    '--window-size=1280,720', '--disable-background-networking', '--user-data-dir=' + profile, 'about:blank'
  ], { stdio: 'ignore' });
  let connection;
  try {
    const port = await until(async () => {
      if (browser.exitCode !== null) throw Error('Chromium saiu com código ' + browser.exitCode);
      return (await readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => '')).split('\n')[0];
    }, 'Chromium');
    const tabs = await (await fetch('http://localhost:' + port + '/json/list')).json();
    connection = new WebSocket(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl);
    await new Promise((done, reject) => {
      connection.addEventListener('open', done, { once: true });
      connection.addEventListener('error', reject, { once: true });
    });
    const pending = new Map(), exceptions = [], remote = [];
    let counter = 0;
    connection.addEventListener('message', message => {
      const event = JSON.parse(message.data);
      const response = pending.get(event.id);
      if (response) {
        pending.delete(event.id);
        if (event.error) response.reject(Error(event.error.message));
        else response.done(event.result);
      } else if (event.method === 'Runtime.exceptionThrown') {
        exceptions.push(event.params.exceptionDetails.exception?.description || event.params.exceptionDetails.text);
      } else if (event.method === 'Network.requestWillBeSent' && event.params.request.url.startsWith('http')) {
        remote.push(event.params.request.url);
      }
    });
    const cdp = (method, params = {}) => new Promise((done, reject) => {
      const id = ++counter;
      pending.set(id, { done, reject });
      connection.send(JSON.stringify({ id, method, params }));
    });
    const evaluate = async expression => {
      const result = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
      return result.result.value;
    };
    const found = selector => evaluate('!!document.querySelector(' + JSON.stringify(selector) + ')');
    const click = async selector => {
      await until(() => found(selector), selector);
      assert.ok(await evaluate('(element => { if (element.disabled) return false; element.click(); return true; })(document.querySelector(' +
        JSON.stringify(selector) + '))'), selector);
    };
    const button = (action, value) => '[data-action="' + action + '"]' + (value === undefined ? '' : '[data-value="' + value + '"]');
    const menu = async () => {
      await until(() => found(button('new')), 'menu');
      await delay(150);
      if (await found('.wn-close')) await click('.wn-close');
      await evaluate("localStorage.setItem('brasfc-v2:ct-animacao', 'off')"); // a semana do CT não atrasa as esperas
    };
    const worldArg = process.argv.indexOf('--world');
    const importWorld = async () => {
      const folder = resolve(process.argv[worldArg + 1]);
      const index = JSON.parse(await readFile(join(folder, 'index.json'), 'utf8'));
      const files = index.chunks.filter(({ file }) => file.startsWith('clubs-') || ['data.zip', 'national-teams.zip'].includes(file))
        .map(({ file }) => join(folder, file));
      const { root } = await cdp('DOM.getDocument');
      const { nodeId } = await cdp('DOM.querySelector', { nodeId: root.nodeId, selector: '#pack-input' });
      await cdp('DOM.setFileInputFiles', { nodeId, files });
      await until(() => found('.db-box.ready'), 'importação real de ZIP sem rede', 90000);
    };
    const readSave = () => evaluate('(' + (async () => {
      const db = await new Promise((yes, no) => {
        const open = indexedDB.open('BRASFC V2', 1);
        open.onsuccess = () => yes(open.result);
        open.onerror = () => no(open.error);
      });
      const get = key => new Promise((yes, no) => {
        const read = db.transaction('storage').objectStore('storage').get(key);
        read.onsuccess = () => yes(read.result);
        read.onerror = () => no(read.error);
      });
      const [first] = await get('saves') || [];
      if (!first) { db.close(); return null; }
      const { state, revision } = await get('save:' + first.id);
      db.close();
      return { id: first.id, revision, activeCoach: state.activeCoach, week: state.week, coaches: state.coaches.length, results: state.results.length,
        countries: state.countries.length, leagues: Object.keys(state.leagues).length,
        management: state.coaches.map(coach => {
          const club = state.clubs[coach.clubId];
          return { watch: club?.watch || [], staff: club?.staff || {},
            signed: club?.players.some(player => player.releaseClause === 7500000 && player.appearanceBonus === 2000) || false };
        }),
        coachTeams: state.coaches.map(coach => [state.clubs[coach.clubId]?.country, state.clubs[coach.clubId]?.division]),
        log: state.liveLog ? { tick: state.liveLog.tick, subs: state.liveLog.subs, decisions: state.liveLog.decisions.length } : null };
    }).toString() + ')()');

    await cdp('Page.enable');
    await cdp('Runtime.enable');
    await cdp('Network.enable');
    await cdp('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
    await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await cdp('Page.navigate', { url: pathToFileURL(resolve('dist/BRASFC-V2.html')).href });
    if (!process.argv.includes('--mobile')) await menu();

    if (process.argv.includes('--mobile')) {
      const resize = async (width, height) => {
        await cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true, screenWidth: width, screenHeight: height,
          screenOrientation: { type: width > height ? 'landscapePrimary' : 'portraitPrimary', angle: width > height ? 90 : 0 } });
        await delay(240);
      };
      await cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
      await resize(320, 568);
      const fits = async selector => {
        await until(() => found(selector), selector);
        const overflow = await evaluate(`(selector => [...document.querySelectorAll(selector)].filter(el => {
          const rect = el.getBoundingClientRect();
          return rect.width && (rect.left < -1 || rect.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 2);
        }).map(el => el.className))(${JSON.stringify(selector)})`);
        assert.deepEqual(overflow, [], selector);
      };
      await until(() => found('.wn-close'), 'novidades da atualização', 30000);
      await fits('.wn, .wn-head, .wn-details, .wn-strip, .wn-foot');
      assert.ok(await evaluate("document.querySelector('.wn-details').getBoundingClientRect().height > 0 && !document.querySelector('.wn-stage')"));
      await resize(568, 320);
      await fits('.wn, .wn-head, .wn-details, .wn-strip, .wn-foot');
      await click('.wn-close');
      if (worldArg !== -1) await importWorld();
      const viewportChecks = [[320, 568], [390, 844], [430, 932], [568, 320], [844, 390]];
      const setupFits = async selector => {
        await fits(selector);
        const sizes = await evaluate(`(() => {
          const panel = document.querySelector('.ms-panel').getBoundingClientRect();
          return { top: panel.top, bottom: panel.bottom, height: visualViewport.height, pageHeight: document.documentElement.scrollHeight };
        })()`);
        assert.ok(sizes.top >= 0 && sizes.bottom <= sizes.height + 1 && sizes.pageHeight <= sizes.height + 1, JSON.stringify(sizes));
      };
      for (const [width, height] of viewportChecks) {
        await resize(width, height);
        const insets = width < height ? [32, 0, 24, 0] : [0, 31, 14, 31];
        await evaluate(`['top', 'right', 'bottom', 'left'].forEach((edge, i) => document.documentElement.style.setProperty('--safe-' + edge, ${JSON.stringify(insets)}[i] + 'px'))`);
        await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
        await fits('.fc-top, .fc-brand');
        const header = await evaluate(`({
          top: document.querySelector('.fc-brand .mark').getBoundingClientRect().top,
          inset: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-top')),
          scroll: scrollY
        })`);
        assert.ok(header.top >= header.inset, JSON.stringify({ width, height, ...header }));
        await click(button('new'));
        await setupFits('.ms-panel, .ms-tabs, .ms-content, .ms-footer');
        await click(button('setup-panel', 'leagues'));
        await setupFits('.ms-panel, .ms-leagues, .ms-footer');
        if (width === 390) await click(button('all-countries', 1));
        await click(button('setup-panel', 'options'));
        await setupFits('.ms-panel, .ms-options, .ms-footer');
        await click(button('setup-panel', 'coaches'));
        await click(button('pick-open', 0));
        await fits('.picker, .picker-left, .pick-card, .pick-panel, .picker-foot');
        const picker = await evaluate(`(() => {
          const rect = selector => document.querySelector(selector).getBoundingClientRect();
          const pitch = rect('.pick-pitch');
          return {
            countryAbove: rect('.pick-card.country').bottom <= rect('.pick-card.team').top,
            leagueBelow: rect('.pick-card.team').bottom <= rect('.pick-card.league').top,
            rosterRight: rect('.pick-panel').left >= rect('.picker-left').right,
            fits: document.documentElement.scrollHeight <= visualViewport.height + 1 &&
              rect('.picker-foot').bottom <= visualViewport.height,
            players: [...document.querySelectorAll('.pick-spot')].filter(player => {
              const box = player.getBoundingClientRect();
              return box.left >= pitch.left && box.right <= pitch.right && box.top >= pitch.top && box.bottom <= pitch.bottom;
            }).length
          };
        })()`);
        assert.deepEqual(picker, { countryAbove: true, leagueBelow: true, rosterRight: true, fits: true, players: 11 }, width + 'x' + height);
        if (width === 390) {
          const label = selector => evaluate('document.querySelector(' + JSON.stringify(selector) + ').textContent');
          const country = await label('.pick-card.country b');
          await click(button('pick-country', 1));
          assert.notEqual(await label('.pick-card.country b'), country);
          await click(button('pick-country', -1));
          assert.equal(await label('.pick-card.country b'), country);
          const division = await label('.pick-card.league b');
          await click(button('pick-division', 1));
          assert.notEqual(await label('.pick-card.league b'), division);
          const before = await label('.pick-card.team h3');
          const { x, y } = await evaluate(`(() => {
            const box = document.querySelector('.pick-crest-row .crest').getBoundingClientRect();
            return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
          })()`);
          await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
          await cdp('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - 40, y }] });
          await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          const club = await label('.pick-card.team h3');
          assert.notEqual(club, before);
          assert.equal(await label('.pick-panel h2 span'), club);
          await click(button('pick-club', -1));
          assert.equal(await label('.pick-card.team h3'), before);
          await click(button('pick-club', 1));
          await click(button('pick-confirm'));
          assert.equal(await evaluate("document.querySelector('.ms-coach .pick-chip b').textContent"), club);
        } else await click(button('pick-cancel'));
        await click(button('route', 'home'));
      }
      await resize(390, 844);
      await click(button('new'));
      await click(button('setup-panel', 'leagues'));
      if (worldArg !== -1) {
        await click(button('all-countries', 1));
        assert.match(await evaluate("document.querySelector('.ms-summary').textContent"), /^49 países/);
        await click(button('all-countries', 0));
      }
      await click(button('setup-league-page', 1));
      assert.match(await evaluate("document.querySelector('.ms-page span').textContent"), /^2 \/ /);
      await evaluate(`(() => {
        const search = document.querySelector('[data-input="setup-league-search"]');
        search.focus();
        search.value = 'Brasil';
        search.dispatchEvent(new Event('input', { bubbles: true }));
      })()`);
      assert.ok(await evaluate("document.activeElement.dataset.input === 'setup-league-search' && document.querySelectorAll('.ms-league').length === 1 && document.querySelector('.ms-league').textContent.includes('Brasil')"));
      if (worldArg !== -1) await click('.ms-league input');
      await click(button('setup-panel', 'coaches'));
      await click(button('add-coach'));
      assert.ok(await found(button('pick-open', 1)));
      await click(button('setup-coach-page', -1));
      assert.ok(await found(button('pick-open', 0)));
      await click(button('setup-coach-page', 1));
      await click(button('remove-coach', 1));
      await evaluate(`(() => {
        const name = document.querySelector('[data-input="coach-name"]');
        name.value = 'Mobile';
        name.dispatchEvent(new Event('input', { bubbles: true }));
      })()`);
      await click(button('pick-open', 0));
      await click(button('pick-confirm'));
      await click(button('start'));
      await fits('.bg-head, .bg-cards, .bg-steps, .bg-progress, .bg-count');
      await until(() => found('.squad-wrap'), 'elenco no celular');
      if (await found('.modal-back [data-action="close-modal"]')) await click('.modal-back [data-action="close-modal"]');

      for (const [width, height] of viewportChecks) {
        const portrait = width < height;
        await resize(width, height);
        const geometry = await evaluate(`(${function (portrait) {
          const root = document.documentElement;
          const insets = portrait ? [32, 0, 24, 0] : [0, 31, 14, 31];
          ['top', 'right', 'bottom', 'left'].forEach((edge, index) => root.style.setProperty('--safe-' + edge, insets[index] + 'px'));
          const nav = document.querySelector('.tools');
          const rail = nav.getBoundingClientRect();
          const board = document.querySelector('.board').getBoundingClientRect();
          const wrap = document.querySelector('.squad-wrap');
          const row = wrap.querySelector('tbody tr');
          const cell = row.querySelector('td.energy');
          const energy = cell.querySelector('.bar').getBoundingClientRect();
          const rowRect = row.getBoundingClientRect();
          const tabs = [...nav.querySelectorAll('.tool')].filter(el => el.getBoundingClientRect().height);
          const missingIcons = tabs.flatMap(el => {
            const button = el.getBoundingClientRect();
            const icon = el.querySelector('svg').getBoundingClientRect();
            const label = el.querySelector('span').getBoundingClientRect();
            const hit = document.elementFromPoint(icon.x + icon.width / 2, icon.y + icon.height / 2);
            return icon.height >= 18 && icon.top >= button.top && label.bottom <= button.bottom &&
              button.bottom <= rail.bottom + 1 && el.contains(hit) ? [] : [{ tab: el.textContent, hit: hit?.tagName, bottom: button.bottom, limit: rail.bottom }];
          });
          wrap.scrollTop = wrap.scrollHeight;
          const last = wrap.querySelector('tbody tr:last-child').getBoundingClientRect();
          return { mode: root.dataset.mob, count: tabs.length, missingIcons, pageFits: root.scrollWidth === innerWidth,
            boardClear: portrait ? board.bottom <= rail.top + 1 : board.left >= rail.right,
            navFits: rail.bottom <= visualViewport.height + 1,
            energyAligned: getComputedStyle(cell).display === 'table-cell' && energy.top >= rowRect.top && energy.bottom <= rowRect.bottom,
            lastRowVisible: last.bottom <= wrap.getBoundingClientRect().bottom + 1 };
        }})(${portrait})`);
        assert.deepEqual(geometry, { mode: portrait ? 'port' : 'land', count: 5, missingIcons: [], pageFits: true,
          boardClear: true, navFits: true, energyAligned: true, lastRowVisible: true }, width + 'x' + height);
        await click('[data-mobile="more"]');
        assert.ok(await found('[data-mobile="more"][aria-expanded="true"]'));
        await click('.mob-more ' + button('view', 'agenda'));
        await until(() => found('.agenda-list'), 'agenda pelo painel Mais');
        assert.ok(await found('[data-mobile="more"][aria-expanded="false"]'));
        await click(button('view', 'squad'));
      }
      await resize(390, 844);
      await click(button('view', 'market'));
      await evaluate("document.querySelector('[data-input=mk-q]').focus()");
      await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 340, deviceScaleFactor: 1, mobile: true, screenWidth: 390, screenHeight: 844 });
      await delay(260);
      assert.ok(await evaluate("document.documentElement.dataset.mob === 'port' && document.activeElement.dataset.input === 'mk-q'"));
      await evaluate('document.activeElement.blur()');
      await resize(390, 844);
      await click('[data-mobile="more"]');
      await click('.mob-more ' + button('view', 'teams'));
      assert.ok(await evaluate(`[...document.querySelectorAll('.tv-club')].every(el => el.offsetHeight >= 40)`));
      await click(button('advance'));
      await until(() => found('.mm-act button'), 'partida no celular');
      if (await found('.cine-moment.blocking')) await click('.cine-moment.blocking');
      await click('.mm-act button');
      await until(() => found('.bf-side.human .bf-man[data-ldrag]'), 'ajustes durante a partida');
      const dragTargets = async (selector, exclude) => evaluate(`((selector, exclude) => [...document.querySelectorAll(selector)].flatMap(el => {
        const hit = el.getBoundingClientRect();
        const x = hit.x + hit.width / 2, y = hit.y + hit.height / 2;
        return el.dataset.ldrag !== exclude && el.contains(document.elementFromPoint(x, y)) ? [{ x, y, key: el.dataset.ldrag }] : [];
      }))(${JSON.stringify(selector)}, ${JSON.stringify(exclude)})`);
      const touchDrag = async (from, to) => {
        const point = ({ x, y }) => [{ x, y, id: 1 }];
        await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(from) });
        for (const part of [.3, .6, 1]) {
          await cdp('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point({ x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part }) });
        }
        await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      };
      const playerSelector = '.bf-side.human .bf-man[data-ldrag]:not([data-leaving]):not([data-slot=gol])';
      const [player, teammate] = await dragTargets(playerSelector, '');
      assert.ok(player && teammate, 'titulares visíveis');
      await touchDrag(player, teammate);
      await until(async () => (await readSave()).log?.decisions === 1, 'troca de posições gravada sem toque longo');
      const [moved] = await dragTargets(playerSelector, teammate.key);
      const [slot] = await dragTargets('.bf-side.human .bf-slot[data-ldrag]', '');
      assert.ok(moved && slot, 'jogador e vaga do campo visíveis');
      await touchDrag(moved, slot);
      await until(async () => (await readSave()).log?.decisions === 2, 'movimento para vaga gravado');
      const slotName = slot.key.split('|')[1];
      await until(() => found('[data-ldrag="' + moved.key + '"][data-slot="' + slotName + '"]'), 'jogador na vaga antes de voltar ao jogo');
      const saved = await readSave();
      await cdp('Page.reload');
      await menu();
      await click(button('load', saved.id));
      await until(() => found('[data-ldrag="' + moved.key + '"][data-slot="' + slotName + '"]'), 'ajuste restaurado na mesma partida');

      assert.deepEqual(exceptions, []);
      assert.deepEqual(remote, []);
      console.log(JSON.stringify({ mobile: viewportChecks, bottomTabs: 5, lastRow: true, keyboard: true, news: true, careerIntro: true, liveTouch: ['swap', 'slot'] }));
      return;
    }

    if (process.argv.includes('--storage')) {
      const result = await evaluate('(' + (async () => {
        const open = () => new Promise((done, fail) => {
          const request = indexedDB.open('BRASFC storage audit');
          request.onupgradeneeded = () => request.result.createObjectStore('storage');
          request.onsuccess = () => done(request.result);
          request.onerror = () => fail(request.error);
        });
        const [firstDb, secondDb] = await Promise.all([open(), open()]);
        try {
          const state = V2.createCareer(V2.defaultCatalog(), ['BRA'], [{ clubId: 'bra-1-1', name: 'Teste' }], 'storage-audit');
          const first = V2Saves.indexed(firstDb), second = V2Saves.indexed(secondDb);
          await first.save('a', state, { id: 'a' }, null);
          const attempts = await Promise.allSettled([first.save('a', state, { id: 'a' }, 1), second.save('a', state, { id: 'a' }, 1)]);
          const stale = await Promise.allSettled([second.remove('a', 1)]);
          const revision = (await first.load('a')).revision;
          await first.remove('a', revision);
          const index = await second.list();
          // Duas instâncias do fallback, com o mesmo armazenamento real do navegador.
          const memory = V2Saves.local(localStorage, 'audit-unlocked:');
          const alternate = V2Saves.local(localStorage, 'audit-unlocked:');
          const blocked = await Promise.allSettled([memory.save('a', state, { id: 'a' }, null), alternate.remove('a', null)]);
          return { concurrentWrites: attempts.filter(x => x.status === 'fulfilled').length,
            staleDeleteRejected: stale[0].status === 'rejected', revision, remaining: index.length,
            unsafeWritesRejected: blocked.filter(x => x.status === 'rejected').length };
        } finally { firstDb.close(); secondDb.close(); }
      }).toString() + ')()');
      assert.deepEqual(result, { concurrentWrites: 1, staleDeleteRejected: true, revision: 2, remaining: 0, unsafeWritesRejected: 2 });
      assert.deepEqual(exceptions, []);
      assert.deepEqual(remote, []);
      console.log(JSON.stringify(result));
      return;
    }

    if (process.argv.includes('--management')) {
      await click(button('new'));
      await evaluate(`(() => {
        const field = document.querySelector('[data-input=coach-name]');
        field.value = 'Gestão';
        field.dispatchEvent(new Event('input', { bubbles: true }));
      })()`);
      await click(button('pick-open', 0));
      await click(button('pick-confirm'));
      await click(button('start'));
      await until(async () => (await readSave())?.revision === 1, 'save inicial');
      await click(button('view', 'market'));
      const watch = await evaluate(`document.querySelector('[data-action=watch-player]')?.dataset.value`);
      assert.ok(watch);
      await click(button('watch-player', watch));
      await until(async () => (await readSave()).management[0].watch.includes(watch), 'lista persistida');
      await click(button('market-tab', 'observados'));
      assert.ok(await found('button' + button('watch-player', watch)));
      await click(button('market-tab', 'livres'));
      assert.ok(await evaluate("document.querySelector('#market-results').textContent.includes('Nenhum jogador livre')"));
      await click(button('view', 'training'));
      await click(button('ct-tab', 'mercado'));
      const doctor = await evaluate(`document.querySelector('[data-action=ct-hire]:not([disabled])')?.dataset.value`);
      assert.ok(doctor);
      await click(button('ct-hire', doctor));
      await click(button('ct-hire', doctor));
      await until(async () => (await readSave()).management[0].staff.medico?.id === doctor, 'comissão persistida');
      await click(button('view', 'finances'));
      assert.ok(await evaluate("document.querySelector('.board').textContent.includes('Saldo projetado')"));
      await click(button('finance-tab', 'contratos'));
      await click(button('renew-talk'));
      const input = (key, value) => evaluate('document.querySelector("[data-input=contract-' + key + ']").value = ' + value);
      await input('clause', 7500000);
      await input('appearance', 2000);
      await click(button('contract-sign'));
      await until(async () => (await readSave()).management[0].signed, 'contrato persistido');
      assert.deepEqual(remote, []);
      assert.deepEqual(exceptions, []);
      console.log(JSON.stringify({ observed: true, commission: 2, renewed: true, zeroExternalRequests: true }));
      return;
    }

    if (process.argv.includes('--ten') || worldArg !== -1) {
      const world = worldArg !== -1;
      if (world) await importWorld();
      await click(button('new'));
      await click(button('all-countries', 1));
      const countries = world ? await evaluate(`Array.from(document.querySelectorAll('[data-input=country]'), input => ({
        code: input.value,
        name: input.closest('tr').cells[1].textContent,
        divisions: Number(input.closest('tr').cells[2].textContent)
      }))`) : [];
      const choices = countries.filter(item => item.divisions > 1).slice(0, 10);
      if (world) assert.equal(choices.length, 10);
      for (let i = 1; i < 10; i++) await click(button('add-coach'));
      for (let i = 0; i < 10; i++) {
        await evaluate('((field) => { field.value = "Treinador ' + i +
          '"; field.dispatchEvent(new Event("input", { bubbles: true })); })(document.querySelectorAll("[data-input=coach-name]")[' + i + '])');
        await click(button('pick-open', i));
        if (world) {
          const country = () => evaluate('document.querySelector(".pick-card.country b").textContent');
          for (let n = 0; await country() !== choices[i].name && n < countries.length; n++) await click(button('pick-country', 1));
          assert.equal(await country(), choices[i].name);
          await click(button('pick-division', -1));
        } else {
          for (let n = 0; n < i; n++) await click(button('pick-country', 1));
        }
        await click(button('pick-confirm'));
      }
      await click(button('start'));
      await until(async () => (await readSave())?.coaches === 10, 'carreira de dez treinadores', world ? 90000 : 30000);
      const initial = await readSave();
      if (world) {
        assert.equal(initial.countries, countries.length);
        assert.equal(initial.leagues, countries.reduce((sum, country) => sum + country.divisions, 0));
        assert.deepEqual(initial.coachTeams, choices.map(item => [item.code, item.divisions]));
      }
      for (let i = 1; i < 10; i++) {
        await click(button('advance'));
        await until(async () => (await readSave()).activeCoach === i, 'turno ' + i, 30000);
      }
      await click(button('advance'));
      await until(() => found(button('live-speed', 8)), 'rodada com dez treinadores', 30000);
      const cards = await evaluate('document.querySelectorAll(".sp-card").length');
      assert.ok(cards >= 3, 'painéis simultâneos: ' + cards);
      await click(button('live-layout', 'sequencial'));
      await until(() => found('.sq-steps'), 'dez treinadores no modo sequencial');
      const stepCount = await evaluate('document.querySelector(".sq-steps").children.length');
      assert.ok(stepCount >= 3);
      assert.deepEqual(remote, []);
      assert.deepEqual(exceptions, []);
      console.log(JSON.stringify({ localCoaches: 10, countries: initial.countries, leagues: initial.leagues,
        ...(world ? { coachTeams: initial.coachTeams } : {}), simultaneousPanels: cards, sequentialEntries: stepCount, zeroExternalRequests: true, exceptions: 0 }));
      return;
    }

    await click(button('new'));
    await click(button('add-coach'));
    for (let i = 0; i < 2; i++) {
      await evaluate('((field) => { field.value = "Treinador ' + i +
        '"; field.dispatchEvent(new Event("input", { bubbles: true })); })(document.querySelectorAll("[data-input=coach-name]")[' + i + '])');
      await click(button('pick-open', i));
      if (i === 1) await click(button('pick-division', 1));
      await click(button('pick-confirm'));
    }
    await click(button('start'));
    await until(() => found(button('advance')), 'primeira carreira');
    await until(async () => (await readSave())?.revision === 1, 'save da criação');

    await evaluate('window.normalPut = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function () { throw new DOMException("teste de quota", "QuotaExceededError"); };');
    await click(button('advance'));
    await until(async () => evaluate('document.querySelector("#toast").classList.contains("error")'), 'erro de persistência na rodada');
    assert.equal((await readSave()).activeCoach, 0);
    await evaluate('IDBObjectStore.prototype.put = window.normalPut;');
    await evaluate('document.querySelector("[data-action=advance]").click(); document.querySelector("[data-action=advance]")?.click();');
    const between = await until(async () => { const value = await readSave(); return value.activeCoach === 1 && value; }, 'save entre turnos');
    assert.equal(between.week, 1);
    assert.equal(between.results, 0);
    assert.equal(between.revision, 2);

    await cdp('Page.reload');
    await menu();
    await click(button('load', between.id));
    await click(button('advance'));
    await until(() => found(button('live-speed', 8)), 'rodada de dois treinadores');
    await click(button('live-layout', 'sequencial'));
    await until(() => found('.sq-steps'), 'modo sequencial');
    await click(button('live-speed', 8));
    await until(() => found(button('live-back')), 'primeiro ajuste', 22000);
    const paused = await until(async () => { const value = await readSave(); return value.log?.subs != null && value; }, 'save da pausa');
    const subs = paused.log.subs;
    await evaluate('((field) => { field.value = "4-4-2"; field.dispatchEvent(new Event("change", { bubbles: true })); })(document.querySelector("[data-input=live-tactic][data-name=formation]"))');
    await until(async () => (await readSave()).log?.decisions === 1, 'ajuste tático gravado');
    const panelSide = await evaluate('document.querySelector("[data-action=live-advanced]").dataset.value');
    assert.ok(['home', 'away'].includes(panelSide));
    await click(button('live-advanced', panelSide));
    await evaluate('((field) => { field.value = "4"; field.dispatchEvent(new Event("change", { bubbles: true })); })(document.querySelector("[data-input=advanced-value][data-name=linha][data-side]"))');
    await until(async () => (await readSave()).log?.decisions === 2, 'linha defensiva gravada');
    const vacancy = '.bf-side.human .bf-slot[data-action=live-pick]';
    const player = '.bf-side.human .bf-man[data-action=live-pick]';
    await until(() => found(vacancy), 'vagas táticas da integração');
    assert.ok(await found('.bf-side.human .bf-man .bf-nota'));
    const beforeMove = await evaluate('document.querySelectorAll(' + JSON.stringify(player) + ')[1].dataset.value');
    const targetSlot = await evaluate('document.querySelector(' + JSON.stringify(vacancy) + ').dataset.value');
    await click(button('live-pick', beforeMove));
    await click(button('live-pick', targetSlot));
    await until(async () => (await readSave()).log?.decisions === 3, 'nova vaga gravada');
    await cdp('Page.reload');
    await menu();
    await click(button('load', between.id));
    await until(() => found(button('live-back')), 'abrir novamente o ajuste salvo');
    assert.equal((await readSave()).log.subs, subs);
    assert.equal((await readSave()).log.decisions, 3);
    assert.equal(await found(vacancy + '[data-value="' + targetSlot + '"]'), false);
    let nextLeague = 0;
    for (let i = 0; i < 12; i++) {
      const next = await until(async () => {
        for (const action of ['live-close', 'live-back', 'live-next']) if (await found(button(action))) return action;
      }, 'ajuste ou fim de jogo', 22000);
      if (next === 'live-close') { await click(button(next)); break; }
      if (next === 'live-next') nextLeague++;
      await click(button(next));
      await delay(160);
    }
    const final = await until(async () => { const value = await readSave(); return value.week === 2 && value; }, 'primeira rodada consolidada');
    assert.equal(final.activeCoach, 0);
    assert.equal(nextLeague, 1);
    assert.ok(final.results > 0);
    assert.equal(final.log, null);
    assert.deepEqual(exceptions, []);
    assert.deepEqual(remote, []);

    for (const [width, height] of [[1024, 600], [1920, 1080]]) {
      await cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      for (const view of ['squad', 'agenda', 'lineup', 'tables', 'teams', 'finances']) {
        await click(button('view', view));
        assert.ok(await evaluate('document.querySelector(".board h1").textContent.trim().length > 0'), view);
      }
    }
    await click(button('view', 'lineup'));
    await click(button('advanced-tactics'));
    const field = '[data-input=advanced-value][data-name=compactacao]:not([data-side])';
    await until(() => found(field), 'instruções avançadas na escalação');
    const beforeAdvanced = await readSave();
    await evaluate('((field) => { field.value = "4"; field.dispatchEvent(new Event("change", { bubbles: true })); })(document.querySelector(' + JSON.stringify(field) + '))');
    await until(async () => (await readSave()).revision > beforeAdvanced.revision, 'instruções da escalação gravadas');
    assert.equal(await evaluate('document.querySelector(' + JSON.stringify(field) + ').value'), '4');
    assert.deepEqual(exceptions, []);
    assert.deepEqual(remote, []);
    console.log(JSON.stringify({ offline: true, remoteRequests: remote.length, seconds: Math.round(performance.now() / 1000),
      revisionBeforeRound: between.revision, liveDecisionsSaved: 3, nextLeague, roundResults: final.results, browserExceptions: exceptions.length,
      resolutions: ['1280x720', '1024x600', '1920x1080'] }, null, 2));
  } finally {
    connection?.close();
    const stopped = new Promise(done => browser.once('exit', done));
    browser.kill();
    await Promise.race([stopped, delay(2000)]);
    await rm(profile, { recursive: true, force: true, maxRetries: 3 });
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
