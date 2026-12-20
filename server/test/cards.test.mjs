// Central Online: a lista de carreiras traz, num pedido só, o cartão de cada carreira em andamento (clube,
// competição, posição, forma, próximo jogo) calculado pelo servidor.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start, V2test as V2 } from './helpers.mjs';
import { coachCards } from '../src/cards.js';

let env, a, id;
before(async () => {
  env = await start({ GOOGLE_CLIENT_IDS: '' });
  const { buildParts, gz } = await import('../scripts/build-catalog.mjs');
  const { base, perCountry, manifest } = buildParts(V2.defaultCatalog());
  const bucket = await env.mf.getR2Bucket('SAVES');
  await bucket.put(`catalogo/${manifest.version}/base.json.gz`, gz(base));
  for (const [code, clubs] of Object.entries(perCountry)) await bucket.put(`catalogo/${manifest.version}/pais-${code}.json.gz`, gz(clubs));
  await bucket.put('catalogo/manifest-atual.json', JSON.stringify(manifest));
  a = (await env.call('POST', '/v1/auth/register', { ip: '10.9.0.1', body: { username: 'central', displayName: 'Central', password: 'Escudos#2026', device: { platform: 'web', name: 'PC' } } })).data;
  id = (await env.call('POST', '/v1/careers', { token: a.accessToken, body: { name: 'Central', countries: ['BRA'], mode: 'classico', maxCoaches: 2, coachName: 'Ana' } })).data.id;
  await env.call('PUT', `/v1/careers/${id}/club`, { token: a.accessToken, body: { clubId: 'bra-1-1' } });
  assert.equal((await env.call('POST', `/v1/careers/${id}/start`, { token: a.accessToken })).status, 200);
});
after(async () => { await env.mf.dispose(); });

test('lista com cards=1 traz o cartão real da carreira; sem cards=1 continua leve', async () => {
  const plain = await env.call('GET', '/v1/careers', { token: a.accessToken });
  assert.equal(plain.data.careers[0].live, undefined);
  const res = await env.call('GET', '/v1/careers?cards=1', { token: a.accessToken });
  assert.equal(res.status, 200);
  const live = res.data.careers.find(c => c.id === id).live;
  assert.ok(live, 'cartão presente');
  assert.equal(live.me, 0);
  assert.equal(live.card.clubId, 'bra-1-1');
  assert.ok(live.card.rank >= 1 && live.card.rank <= live.card.size);
  assert.ok(live.card.league);
  assert.ok(live.card.next && live.card.next.rival, 'próximo jogo com adversário');
  assert.equal(live.ready, false);
});

test('coachCards: posição, forma e próximo jogo saem do estado do jogo', () => {
  const game = V2.createCareer(V2.defaultCatalog(), ['BRA'], [{ name: 'Ana', clubId: 'bra-1-1' }], 7);
  const [card] = coachCards(V2, game);
  assert.equal(card.clubId, 'bra-1-1');
  assert.deepEqual(card.form, []);
  assert.ok(card.next.week >= game.week);
  assert.equal(typeof card.next.home, 'boolean');
});
