// Escudos e uniformes fora do estado oficial: o estado fica leve (cada comando regrava menos) e as imagens chegam à
// parte, uma vez, por /media. O hash que os aparelhos conferem é o do estado sem imagens.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync, gzipSync } from 'node:zlib';
import { start, V2test as V2 } from './helpers.mjs';
import { stripMedia } from '../src/media.js';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
let env, a, id;
before(async () => {
  env = await start({ GOOGLE_CLIENT_IDS: '' });
  const { buildParts, gz } = await import('../scripts/build-catalog.mjs');
  const full = V2.defaultCatalog();
  for (const club of Object.values(full.clubs)) if (club.country === 'BRA') Object.assign(club, { crest: PNG, kit: PNG, kit2: PNG });
  const { base, perCountry, manifest } = buildParts(full);
  const bucket = await env.mf.getR2Bucket('SAVES');
  await bucket.put(`catalogo/${manifest.version}/base.json.gz`, gz(base));
  for (const [code, clubs] of Object.entries(perCountry)) await bucket.put(`catalogo/${manifest.version}/pais-${code}.json.gz`, gz(clubs));
  await bucket.put('catalogo/manifest-atual.json', JSON.stringify(manifest));
  a = (await env.call('POST', '/v1/auth/register', { ip: '10.8.0.1', body: { username: 'midia', displayName: 'Mídia', password: 'Escudos#2026', device: { platform: 'web', name: 'PC' } } })).data;
  const made = await env.call('POST', '/v1/careers', { token: a.accessToken, body: { name: 'Mídia', countries: ['BRA'], mode: 'classico', maxCoaches: 2, coachName: 'Ana' } });
  id = made.data.id;
  await env.call('PUT', `/v1/careers/${id}/club`, { token: a.accessToken, body: { clubId: 'bra-1-1' } });
  assert.equal((await env.call('POST', `/v1/careers/${id}/start`, { token: a.accessToken })).status, 200);
});
after(async () => { await env.mf.dispose(); });

test('o estado oficial não leva imagens; /media entrega escudos e uniformes à parte', async () => {
  const st = await env.call('GET', `/v1/careers/${id}/state`, { token: a.accessToken, binary: true });
  const text = gunzipSync(st.data).toString();
  assert.ok(!text.includes('data:image/'), 'estado sem imagens');
  const game = JSON.parse(text);
  assert.equal(game.clubs['bra-1-1'].crest, undefined);
  const media = await env.call('GET', `/v1/careers/${id}/media`, { token: a.accessToken, binary: true });
  assert.equal(media.status, 200);
  assert.match(media.headers.get('Cache-Control') || '', /immutable/);
  const map = JSON.parse(gunzipSync(media.data));
  assert.equal(map['bra-1-1'].crest, PNG);
  assert.equal(map['bra-1-1'].kit2, PNG);
  // Comando continua funcionando e o estado segue sem imagens.
  const sum = (await env.call('GET', `/v1/careers/${id}/summary`, { token: a.accessToken })).data;
  const r = await env.call('POST', `/v1/careers/${id}/commands`, { token: a.accessToken, body: { baseVersion: sum.version, commands: [{ fn: 'tactic', patch: { mentality: 'ofensiva' } }] } });
  assert.equal(r.status, 200);
  const after = gunzipSync((await env.call('GET', `/v1/careers/${id}/state`, { token: a.accessToken, binary: true })).data).toString();
  assert.ok(!after.includes('data:image/'));
});

test('/crests entrega só os escudos do país, sem os uniformes', async () => {
  const res = await env.call('GET', `/v1/careers/${id}/crests?country=BRA`, { token: a.accessToken, binary: true });
  assert.equal(res.status, 200);
  const map = JSON.parse(gunzipSync(res.data));
  assert.equal(map['bra-1-1'], PNG);
  assert.ok(Object.keys(map).length > 10);
  assert.ok(!JSON.stringify(map).includes('kit'));
  assert.equal((await env.call('GET', `/v1/careers/${id}/crests?country=ARG`, { token: a.accessToken })).data.error, 'bad_country');
});

test('quem não é da carreira não baixa as imagens', async () => {
  const b = (await env.call('POST', '/v1/auth/register', { ip: '10.8.0.2', body: { username: 'intruso', displayName: 'X', password: 'Escudos#2026', device: { platform: 'web', name: 'PC' } } })).data;
  const r = await env.call('GET', `/v1/careers/${id}/media`, { token: b.accessToken, binary: true });
  assert.ok([401, 403, 404].includes(r.status), String(r.status));
  const c = await env.call('GET', `/v1/careers/${id}/crests?country=BRA`, { token: b.accessToken, binary: true });
  assert.ok([401, 403, 404].includes(c.status), String(c.status));
});

test('stripMedia: carreira antiga perde as imagens de clubes, seleções e escudos de seleção, sem mexer no resto', () => {
  const game = { clubs: { x: { id: 'x', name: 'X', crest: PNG, kit: PNG, color: '#112233', players: [{ id: 'p' }] } },
    nations: { BRA: { id: 'sel:BRA', crest: PNG, name: 'Brasil' } }, nationCrests: { BRA: PNG, ARG: PNG } };
  const media = stripMedia(game);
  assert.deepEqual(Object.keys(media).sort(), ['sel:ARG', 'sel:BRA', 'x']);
  assert.equal(game.clubs.x.crest, undefined); assert.equal(game.clubs.x.color, '#112233'); assert.equal(game.nations.BRA.crest, undefined);
  assert.deepEqual(game.nationCrests, {});
  assert.deepEqual(stripMedia(game), {}, 'idempotente');
});
