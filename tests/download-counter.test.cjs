const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');

const source = readFileSync(join(__dirname, '../site/_worker.js'), 'utf8');
const worker = import('data:text/javascript;base64,' + Buffer.from(source).toString('base64')).then(module => module.default);
const base = 'https://brasfc.pages.dev';
const asset = (id, name, download_count) => ({ id, name, download_count });

async function harness(t, github) {
  const cache = new Map();
  const writes = [];
  const calls = [];
  let now = 1_800_000_000_000;
  t.mock.method(Date, 'now', () => now);
  t.mock.method(globalThis, 'fetch', async url => {
    calls.push(url);
    return github(url);
  });
  const originalCaches = globalThis.caches;
  globalThis.caches = { default: {
    async match(key) {
      const record = cache.get(key.url);
      return record?.until > now ? record.response.clone() : undefined;
    },
    async put(key, response) {
      const seconds = Number(response.headers.get('Cache-Control').match(/max-age=(\d+)/)[1]);
      cache.set(key.url, { response: response.clone(), until: now + seconds * 1000 });
    },
  } };
  t.after(() => {
    if (originalCaches === undefined) delete globalThis.caches;
    else globalThis.caches = originalCaches;
  });
  const app = await worker;
  return {
    calls,
    advance(seconds) { now += seconds * 1000; },
    async request(path = '/api/downloads', method = 'GET') {
      const response = await app.fetch(new Request(base + path, { method }), {
        ASSETS: { fetch: () => new Response('landing') },
      }, { waitUntil: promise => writes.push(promise) });
      await Promise.all(writes.splice(0));
      return response;
    },
  };
}

test('soma todas as páginas e compartilha o mesmo cache de cinco minutos com o selo', async t => {
  const games = [
    asset(1, 'BRASFC-V2-Setup.exe', 1000),
    asset(2, 'BRASFC-V2.exe', 100),
    asset(3, 'BRASFC-V2-Windows-x64.zip', 20),
    asset(4, 'BRASFC-V2.html', 14),
    asset(5, 'BRASFC-V2.apk', 3),
  ];
  const auxiliary = ['BRASFC-V2-Homologacao.zip', 'BRASFC-V2-teste.exe', 'versao.txt', 'SHA256SUMS.txt', 'build.json']
    .map((name, index) => asset(index + 10, name, 90));
  const app = await harness(t, url => new URL(url).searchParams.get('page') === '1'
    ? Response.json([{ assets: [...games, ...auxiliary] }, { draft: true, assets: [asset(21, games[0].name, 999)] }], {
      headers: { Link: '<https://api.github.com/repositories/123/releases?per_page=100&page=2>; rel="next"' },
    })
    : Response.json([{ prerelease: true, assets: [games[0], asset(22, games[0].name, 7)] }]));
  const first = await app.request();
  assert.equal(first.headers.get('Cache-Control'), 'public, max-age=300');
  assert.deepEqual(await first.json(), { total: 1144, updatedAt: Date.now(), stale: false });
  app.advance(299);
  const badge = await app.request('/api/downloads.svg?a=cache-bust');
  assert.match(badge.headers.get('Content-Type'), /^image\/svg\+xml/);
  assert.match(await badge.text(), /1\.144/);
  assert.equal(app.calls.length, 2);
  app.advance(1);
  await app.request();
  assert.equal(app.calls.length, 4);
  assert.equal(await (await app.request('/jogar/')).text(), 'landing');
  assert.equal((await app.request('/api/downloads', 'POST')).status, 405);
  assert.equal(await (await app.request('/api/downloads', 'HEAD')).text(), '');
});

test('preserva o valor completo quando a API falha na segunda página e recupera depois', async t => {
  let unavailable = false;
  const app = await harness(t, url => {
    if (!unavailable) return Response.json([{ assets: [asset(1, 'BRASFC-V2.exe', 25)] }]);
    if (new URL(url).searchParams.get('page') === '2') return new Response(null, { status: 429 });
    return Response.json([{ assets: [asset(2, 'BRASFC-V2.html', 99)] }], {
      headers: { Link: '<https://api.github.com/repositories/123/releases?page=2>; rel="next"' },
    });
  });
  const valid = await (await app.request()).json();
  unavailable = true;
  app.advance(301);
  assert.deepEqual(await (await app.request()).json(), { ...valid, stale: true });
  assert.match(await (await app.request('/api/downloads.svg')).text(), /downloads: 25/);
  assert.equal(app.calls.length, 3);
  unavailable = false;
  app.advance(60);
  assert.equal((await (await app.request()).json()).stale, false);
});

test('indisponibilidade sem valor anterior não aparece como zero downloads', async t => {
  const app = await harness(t, () => new Response(null, { status: 502 }));
  const response = await app.request();
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'downloads_unavailable' });
  assert.match(await (await app.request('/api/downloads.svg')).text(), /indisponível/);
  assert.equal(app.calls.length, 1);
});
