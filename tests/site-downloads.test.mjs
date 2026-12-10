import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const source = await readFile(new URL('../site/_worker.js', import.meta.url), 'utf8');
const { default: worker } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
const origin = 'https://brasfc.pages.dev';
const name = 'BRASFC-V2-Setup.exe';
const url = origin + '/download/' + name;
const bytes = Uint8Array.of(77, 90, 42);
const upstream = 'https://github.com/Andresilvadev-br/FUT/releases/latest/download/' + name;

test('download streams the upstream without redirecting the browser', async t => {
  t.mock.method(globalThis, 'fetch', async (address, options) => {
    assert.equal(address, upstream);
    assert.equal(options.redirect, 'follow');
    return new Response(bytes, { headers: { 'Content-Length': '3' } });
  });
  const response = await worker.fetch(new Request(url), {}, {});
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Location'), null);
  assert.equal(response.headers.get('Content-Disposition'), 'attachment; filename="' + name + '"');
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), bytes);
});
test('R2 mirror takes priority over GitHub', async t => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('unexpected upstream'));
  const bucket = {
    async get(key) {
      if (key === 'latest.json') return { json: async () => ({ tag: 'v1.8.0', files: [name] }) };
      assert.equal(key, 'releases/v1.8.0/' + name);
      return { body: bytes, size: bytes.length };
    },
    async head(key) {
      assert.equal(key, 'releases/v1.8.0/' + name);
      return { size: bytes.length };
    },
  };
  const env = { BRASFC_DOWNLOADS: bucket };
  const response = await worker.fetch(new Request(url), env, {});
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), bytes);
  const head = await worker.fetch(new Request(url, { method: 'HEAD' }), env, {});
  assert.equal(head.headers.get('Content-Length'), '3');
  assert.equal(head.body, null);
});
test('rejects unknown files, invalid methods and upstream HTML', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response('<html>error</html>', { headers: { 'Content-Type': 'text/html' } }));
  assert.equal((await worker.fetch(new Request(origin + '/download/unknown.exe'), {}, {})).status, 404);
  assert.equal((await worker.fetch(new Request(url, { method: 'POST' }), {}, {})).status, 405);
  assert.equal((await worker.fetch(new Request(url), {}, {})).status, 503);
});
