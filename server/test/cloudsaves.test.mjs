import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync, gunzipSync } from 'node:zlib';
import { createRequire } from 'node:module';
import { start } from './helpers.mjs';

const require = createRequire(import.meta.url);
require('../../src/engine.js'); require('../../src/saves.js');
const { V2, V2Saves } = globalThis;
const career = (seed, weeks = 0) => {
  const st = V2.createCareer(V2.defaultCatalog(), ['BRA'], [{ name: 'A', clubId: 'bra-1-1' }], seed);
  for (let i = 0; i < weeks; i++) V2.submitTurn(st);
  V2Saves.validate(st);
  return st;
};
let env, a, b;
before(async () => {
  env = await start({ GOOGLE_CLIENT_IDS: '' });
  const reg = async (u, ip) => (await env.call('POST', '/v1/auth/register', { ip, body: { username: u, displayName: u, password: 'Nuvem#2026x', device: { platform: 'windows', name: 'PC de ' + u } } })).data;
  a = await reg('dono_save', '10.8.0.1'); b = await reg('outro_save', '10.8.0.2');
});
after(async () => { await env.mf.dispose(); });
const up = (token, slot, state, base, extra = {}) => env.call('PUT', '/v1/saves/' + slot, { token, raw: extra.raw ?? gzipSync(JSON.stringify(state)), headers: { 'Content-Type': 'application/gzip', ...(base === undefined ? {} : { 'X-Save-Base-Version': String(base) }) } });

test('enviar, listar e baixar: o arquivo volta idêntico e com o resumo da carreira', async () => {
  const st = career('nuvem-1', 2);
  const r = await up(a.accessToken, 'carreira-001', st, 0);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.save.version, 1);
  assert.equal(r.data.save.week, st.week);
  assert.equal(r.data.save.device, 'PC de dono_save');
  assert.equal(r.data.save.label, st.clubs['bra-1-1'].name);
  const list = await env.call('GET', '/v1/saves', { token: a.accessToken });
  assert.equal(list.data.saves.length, 1);
  const got = await env.call('GET', '/v1/saves/carreira-001', { token: a.accessToken, binary: true });
  assert.equal(got.headers.get('X-Save-Version'), '1');
  assert.deepEqual(JSON.parse(gunzipSync(got.data)), JSON.parse(JSON.stringify(st)));
  assert.equal((await env.call('GET', '/v1/saves', { token: b.accessToken })).data.saves.length, 0, 'cada conta vê só os seus');
  assert.equal((await env.call('GET', '/v1/saves/carreira-001', { token: b.accessToken })).status, 404);
});

test('conflito: um aparelho não apaga o progresso enviado por outro', async () => {
  const st = career('nuvem-2');
  assert.equal((await up(a.accessToken, 'carreira-002', st, 0)).status, 200);
  const pc = await up(a.accessToken, 'carreira-002', career('nuvem-2', 1), 1);
  assert.equal(pc.data.save.version, 2);
  const cel = await up(a.accessToken, 'carreira-002', career('nuvem-2', 3), 1); // celular ainda achava que era a versão 1
  assert.equal(cel.status, 409);
  assert.equal(cel.data.error, 'save_conflict');
  assert.equal(cel.data.server.version, 2);
  assert.equal(cel.data.server.device, 'PC de dono_save');
  assert.equal((await up(a.accessToken, 'carreira-002', career('nuvem-2', 3), 0)).status, 409, 'criar de novo por cima também é conflito');
  const forced = await up(a.accessToken, 'carreira-002', career('nuvem-2', 3), 2); // jogador escolheu manter a do celular
  assert.equal(forced.data.save.version, 3);
  assert.equal((await up(a.accessToken, 'carreira-002', st)).data.error, 'base_version_required');
});

test('só aceita saves que o jogo abriria', async () => {
  assert.equal((await up(a.accessToken, 'lixo-0001', null, 0, { raw: Buffer.from('{"schema":1}') })).data.error, 'gzip_required');
  assert.equal((await up(a.accessToken, 'lixo-0001', null, 0, { raw: gzipSync('não é json') })).data.error, 'bad_save');
  const broken = career('nuvem-3'); broken.week = -5;
  const r = await up(a.accessToken, 'lixo-0001', broken, 0);
  assert.equal(r.status, 422); assert.equal(r.data.error, 'invalid_save');
  assert.equal((await up(a.accessToken, '../x', career('x'), 0)).status, 404, 'caminho estranho não vira rota');
  assert.equal((await up(a.accessToken, 'ab', career('x'), 0)).data.error, 'bad_slot');
  // bomba de descompressão: 300 MB de zeros cabem em poucos KB comprimidos
  const bomb = gzipSync(Buffer.alloc(300 * 1024 * 1024), { level: 9 });
  const big = await up(a.accessToken, 'bomba-001', null, 0, { raw: bomb });
  assert.equal(big.status, 413);
  assert.equal((await env.call('GET', '/v1/saves', { token: a.accessToken })).data.saves.some(s => s.slot.startsWith('lixo') || s.slot.startsWith('bomba')), false);
});

test('apagar exige a versão atual; limite de carreiras; excluir a conta apaga os saves', async () => {
  const del1 = await env.call('DELETE', '/v1/saves/carreira-002?version=2', { token: a.accessToken });
  assert.equal(del1.status, 409, 'versão antiga não apaga');
  assert.equal((await env.call('DELETE', '/v1/saves/carreira-002?version=3', { token: a.accessToken })).status, 200);
  const st = career('lim');
  for (let i = 0; i < 10; i++) assert.equal((await up(b.accessToken, 'slot-limite-' + i, st, 0)).status, 200);
  const full = await up(b.accessToken, 'slot-limite-x', st, 0);
  assert.equal(full.data.error, 'slots_full');
  const keysBefore = (await (await env.mf.getR2Bucket('SAVES')).list({ prefix: 'saves/' + b.accountId + '/' })).objects.length;
  assert.equal(keysBefore, 10);
  assert.equal((await env.call('DELETE', '/v1/me', { token: b.accessToken })).status, 200);
  const keysAfter = (await (await env.mf.getR2Bucket('SAVES')).list({ prefix: 'saves/' + b.accountId + '/' })).objects.length;
  assert.equal(keysAfter, 0);
});

test('o jogo (site, APK e exe) pode enviar o cabeçalho de versão e ler a versão baixada', async () => {
  const pre = await env.mf.dispatchFetch('https://api.example/v1/saves/abc123', { method: 'OPTIONS', headers: { Origin: 'https://jogo.example', 'Access-Control-Request-Method': 'PUT', 'Access-Control-Request-Headers': 'authorization,content-type,x-save-base-version' } });
  assert.equal(pre.status, 204);
  assert.match(pre.headers.get('Access-Control-Allow-Headers'), /X-Save-Base-Version/);
  const got = await env.mf.dispatchFetch('https://api.example/v1/saves/abc123', { headers: { Origin: 'https://jogo.example' } });
  assert.match(got.headers.get('Access-Control-Expose-Headers') || '', /X-Save-Version/);
  await got.arrayBuffer();
});
