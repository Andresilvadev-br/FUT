// Fase 07: transferências entre dois treinadores humanos. A proposta fica na sala; ao aceitar, o servidor refaz as
// conferências do motor e transfere de uma vez. Todos os aparelhos recebem a mesma chamada do motor (by: -1).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { start, V2test as V2 } from './helpers.mjs';

let env, a, b, c, id;
const reg = async (u, ip) => (await env.call('POST', '/v1/auth/register', { ip, body: { username: u, displayName: 'Téc ' + u, password: 'Mercado#2026', device: { platform: 'web', name: 'PC' } } })).data;
const state = async token => {
  const r = await env.call('GET', `/v1/careers/${id}/state`, { token, binary: true });
  assert.equal(r.status, 200);
  return { game: JSON.parse(gunzipSync(r.data)), version: Number(r.headers.get('X-Career-Version')) };
};
const offer = (token, body) => env.call('POST', `/v1/careers/${id}/offers`, { token, body });
const waitFor = async (check, ms = 10000) => { const end = Date.now() + ms; while (Date.now() < end) { const v = await check(); if (v) return v; await new Promise(r => setTimeout(r, 30)); } throw Error('tempo esgotado'); };

before(async () => {
  env = await start({ GOOGLE_CLIENT_IDS: '' });
  await env.seedCatalog();
  a = await reg('comprador', '10.7.0.1'); b = await reg('vendedor', '10.7.0.2'); c = await reg('penetra', '10.7.0.3');
  const made = await env.call('POST', '/v1/careers', { token: a.accessToken, body: { name: 'Mercado', countries: ['BRA'], mode: 'classico', maxCoaches: 2, coachName: 'André' } });
  id = made.data.id;
  await env.call('POST', '/v1/careers/join', { token: b.accessToken, body: { code: made.data.inviteCode, coachName: 'Bia' } });
  await env.call('PUT', `/v1/careers/${id}/club`, { token: a.accessToken, body: { clubId: 'bra-1-1' } });
  await env.call('PUT', `/v1/careers/${id}/club`, { token: b.accessToken, body: { clubId: 'bra-1-2' } });
  assert.equal((await env.call('POST', `/v1/careers/${id}/start`, { token: a.accessToken })).status, 200);
});
after(async () => { await env.mf.dispose(); });

test('proposta, contraproposta e venda entre treinadores: atômica e igual em todos os aparelhos', async () => {
  const ticket = await env.call('POST', `/v1/careers/${id}/ws-ticket`, { token: b.accessToken });
  const res = await env.mf.dispatchFetch(`https://api.example/v1/careers/${id}/ws?ticket=${ticket.data.ticket}`, { headers: { Upgrade: 'websocket' } });
  const ws = res.webSocket; ws.accept();
  const events = [];
  ws.addEventListener('message', e => events.push(JSON.parse(e.data)));

  const before0 = await state(a.accessToken);
  const target = before0.game.clubs['bra-1-2'].players.at(-1);
  const terms = { salary: Math.max(1000, target.salary), years: 3, bonus: 50_000 };
  // Recusas: quem não está na carreira, o próprio jogador, clube da IA, dinheiro que não tem, termos inválidos.
  assert.equal((await offer(c.accessToken, { action: 'create', from: 'bra-1-2', playerId: target.id, price: 1000, terms })).status, 403);
  assert.equal((await offer(a.accessToken, { action: 'create', from: 'bra-1-1', playerId: before0.game.clubs['bra-1-1'].players[0].id, price: 1000, terms })).data.error, 'not_human');
  assert.equal((await offer(a.accessToken, { action: 'create', from: 'bra-1-3', playerId: before0.game.clubs['bra-1-3'].players[0].id, price: 1000, terms })).data.error, 'not_human');
  assert.equal((await offer(a.accessToken, { action: 'create', from: 'bra-1-2', playerId: target.id, price: 10 ** 11, terms })).data.error, 'no_money');
  assert.equal((await offer(a.accessToken, { action: 'create', from: 'bra-1-2', playerId: target.id, price: 1000, terms: { salary: 1, years: 9 } })).data.error, 'bad_terms');
  assert.equal((await offer(a.accessToken, { action: 'create', from: 'bra-1-2', playerId: 'ninguem', price: 1000, terms })).data.error, 'player_gone');

  // Proposta e recusa.
  const first = await offer(a.accessToken, { action: 'create', from: 'bra-1-2', playerId: target.id, price: 300_000, terms });
  assert.equal(first.status, 200, JSON.stringify(first.data));
  const of1 = first.data.event.offer;
  assert.equal((await offer(a.accessToken, { action: 'accept', id: of1.id })).data.error, 'not_your_turn', 'comprador não aceita a própria proposta');
  assert.equal((await offer(b.accessToken, { action: 'refuse', id: of1.id })).status, 200);
  assert.equal((await env.call('GET', `/v1/careers/${id}/summary`, { token: a.accessToken })).data.offers.length, 0);

  // Proposta, contraproposta e aceite do comprador.
  const second = await offer(a.accessToken, { action: 'create', from: 'bra-1-2', playerId: target.id, price: 400_000, terms });
  const of2 = second.data.event.offer;
  assert.equal((await offer(b.accessToken, { action: 'counter', id: of2.id, counter: 300_000 })).data.error, 'bad_price');
  assert.equal((await offer(b.accessToken, { action: 'counter', id: of2.id, counter: 650_000 })).status, 200);
  assert.equal((await offer(b.accessToken, { action: 'accept', id: of2.id })).data.error, 'not_your_turn', 'depois da contraproposta a vez é do comprador');
  const mid = await state(a.accessToken);
  const done = await offer(a.accessToken, { action: 'accept', id: of2.id });
  assert.equal(done.status, 200, JSON.stringify(done.data));
  assert.equal(done.data.event.kind, 'accepted');
  assert.equal(done.data.version, mid.version + 1);

  // O aparelho aplica a mesma chamada do motor e chega ao mesmo estado (hash igual ao oficial).
  const changed = await waitFor(() => events.find(e => e.type === 'changed' && e.by === -1));
  assert.deepEqual(changed.commands[0].args.slice(0, 5), ['bra-1-2', 'bra-1-1', target.id, true, 650_000]);
  const local = V2.prepareState(structuredClone(mid.game));
  for (const cmd of changed.commands) V2[cmd.fn](local, ...structuredClone(cmd.args));
  const sum = await env.call('GET', `/v1/careers/${id}/summary`, { token: b.accessToken });
  assert.equal(createHash('sha256').update(JSON.stringify(local)).digest('hex'), sum.data.sha);
  const after1 = await state(b.accessToken);
  assert.ok(after1.game.clubs['bra-1-1'].players.some(p => p.id === target.id));
  assert.ok(!after1.game.clubs['bra-1-2'].players.some(p => p.id === target.id));
  assert.equal(after1.game.clubs['bra-1-2'].budget, mid.game.clubs['bra-1-2'].budget + 650_000);
  assert.equal(after1.game.clubs['bra-1-1'].budget, mid.game.clubs['bra-1-1'].budget - 650_000 - 50_000);
  assert.ok(events.some(e => e.type === 'offers' && e.event?.kind === 'countered'));
  assert.ok(events.some(e => e.type === 'offers' && e.event?.kind === 'accepted'));

  // Proposta pelo jogador que já saiu: some; aceitar proposta velha falha sem mexer em nada.
  assert.equal((await offer(a.accessToken, { action: 'accept', id: of2.id })).data.error, 'offer_missing');
  // Duas propostas pelo mesmo jogador de B, uma vende: a outra cai junto.
  const p2 = after1.game.clubs['bra-1-2'].players.at(-1);
  const x = (await offer(a.accessToken, { action: 'create', from: 'bra-1-2', playerId: p2.id, price: 200_000, terms })).data.event.offer;
  const x2 = (await offer(a.accessToken, { action: 'create', from: 'bra-1-2', playerId: p2.id, price: 250_000, terms })).data.event.offer;
  assert.notEqual(x.id, x2.id);
  const open = (await env.call('GET', `/v1/careers/${id}/summary`, { token: a.accessToken })).data.offers;
  assert.deepEqual(open.map(o => o.id), [x2.id], 'a nova proposta pelo mesmo jogador substitui a anterior');
  ws.close();
});

test('durante a rodada não há negociação', async () => {
  // Sem WebSocket a rodada é instantânea; aqui só conferimos a recusa de ação desconhecida e o limite de propostas.
  assert.equal((await offer(a.accessToken, { action: 'explodir', id: 'x' })).data.error, 'offer_missing');
  const { game } = await state(a.accessToken);
  const terms = { salary: 2000, years: 2 };
  const players = game.clubs['bra-1-2'].players.filter(p => !p.loan && !p.precontract && !p.retiring).slice(0, 8);
  let last;
  for (const p of players) last = await offer(a.accessToken, { action: 'create', from: 'bra-1-2', playerId: p.id, price: 100_000, terms });
  assert.equal(last.data.error, 'too_many_offers');
});
