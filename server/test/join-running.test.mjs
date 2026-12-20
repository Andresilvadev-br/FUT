// Entrar numa carreira em andamento: convite vale enquanto houver vaga, o treinador novo pede um clube da IA, o dono
// aceita (ou recusa) e ele assume o clube do jeito que está (o técnico da IA sai), entra nas rodadas seguintes e o estado bate com o do aparelho.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { start, V2test as V2 } from './helpers.mjs';

let env, a, x, y, id, invite;
const reg = async (u, ip) => (await env.call('POST', '/v1/auth/register', { ip, body: { username: u, displayName: 'Téc ' + u, password: 'Carreira#2026', device: { platform: 'web', name: 'PC' } } })).data;
const state = async token => {
  const r = await env.call('GET', `/v1/careers/${id}/state`, { token, binary: true });
  return r.status === 200 ? { game: JSON.parse(gunzipSync(r.data)), version: Number(r.headers.get('X-Career-Version')), index: Number(r.headers.get('X-Coach-Index')) } : { status: r.status };
};
const waitFor = async (check, ms = 30000) => { const end = Date.now() + ms; while (Date.now() < end) { const v = await check(); if (v) return v; await new Promise(r => setTimeout(r, 100)); } throw Error('tempo esgotado'); };

before(async () => {
  env = await start({ GOOGLE_CLIENT_IDS: '', LIVE_CLOCK: '1000' });
  await env.seedCatalog();
  a = await reg('dono_and', '10.7.0.1'); x = await reg('novo_and', '10.7.0.2'); y = await reg('cheio_and', '10.7.0.3');
  const made = await env.call('POST', '/v1/careers', { token: a.accessToken, body: { name: 'Em andamento', countries: ['BRA'], mode: 'classico', maxCoaches: 2, coachName: 'Ana' } });
  id = made.data.id; invite = made.data.inviteCode;
  await env.call('PUT', `/v1/careers/${id}/club`, { token: a.accessToken, body: { clubId: 'bra-1-1' } });
  assert.equal((await env.call('POST', `/v1/careers/${id}/start`, { token: a.accessToken })).status, 200);
  await env.call('POST', `/v1/careers/${id}/ready`, { token: a.accessToken, body: { ready: true } });
  await waitFor(async () => (await env.call('GET', `/v1/careers/${id}/summary`, { token: a.accessToken })).data.lastRound);
});
after(async () => { await env.mf.dispose(); });

test('treinador novo entra com a carreira rolando, assume um clube da IA e joga as próximas rodadas', async () => {
  const joined = await env.call('POST', '/v1/careers/join', { token: x.accessToken, body: { code: invite, coachName: 'Novo' } });
  assert.equal(joined.status, 200, JSON.stringify(joined.data));
  assert.equal(joined.data.status, 'running');
  assert.equal((await state(x.accessToken)).status, 403, 'antes de assumir um clube, não está na sala');
  assert.equal((await env.call('PUT', `/v1/careers/${id}/club`, { token: x.accessToken, body: { clubId: 'bra-1-1' } })).data.error, 'club_taken');
  assert.equal((await env.call('PUT', `/v1/careers/${id}/club`, { token: x.accessToken, body: { clubId: 'eng-1-1' } })).data.error, 'bad_club');
  const before = await state(a.accessToken);
  const asked = await env.call('PUT', `/v1/careers/${id}/club`, { token: x.accessToken, body: { clubId: 'bra-1-3' } });
  assert.equal(asked.status, 200, JSON.stringify(asked.data));
  assert.equal(asked.data.coaches.find(c => c.me).clubId, null, 'o pedido espera o dono');
  assert.deepEqual({ pending: asked.data.joinRequest.pending, clubId: asked.data.joinRequest.clubId }, { pending: true, clubId: 'bra-1-3' });
  assert.equal((await state(x.accessToken)).status, 403, 'antes do aceite, não está na sala');
  // O dono vê o pedido no resumo da sala (a janela abre quando ele entra na carreira); o treinador novo não decide.
  const summary = (await env.call('GET', `/v1/careers/${id}/summary`, { token: a.accessToken })).data;
  assert.equal(summary.joinRequests.length, 1);
  assert.equal(summary.joinRequests[0].clubId, 'bra-1-3');
  assert.equal(summary.joinRequests[0].name, 'Novo');
  // Painel da liga na Central Online: o cartão do dono traz os pedidos; o de quem pediu, não.
  const cards = (await env.call('GET', '/v1/careers?cards=1', { token: a.accessToken })).data.careers.find(c => c.id === id);
  assert.equal(cards.live.owner, true);
  assert.equal(cards.live.joinRequests.length, 1);
  assert.equal(cards.live.joinRequests[0].clubId, 'bra-1-3');
  assert.ok(cards.live.coaches.some(c => c.name === 'Ana' && c.clubId === 'bra-1-1'));
  assert.equal((await env.call('POST', `/v1/careers/${id}/join-requests`, { token: x.accessToken, body: { accountId: x.accountId, accept: true } })).status, 403);
  const accepted = await env.call('POST', `/v1/careers/${id}/join-requests`, { token: a.accessToken, body: { accountId: x.accountId, accept: true } });
  assert.equal(accepted.status, 200, JSON.stringify(accepted.data));
  assert.equal(accepted.data.accepted, true);
  assert.equal((await env.call('GET', `/v1/careers/${id}/summary`, { token: a.accessToken })).data.joinRequests.length, 0);
  const took = await env.call('GET', `/v1/careers/${id}`, { token: x.accessToken });
  assert.equal(took.data.coaches.find(c => c.me).clubId, 'bra-1-3');
  const mine = await state(x.accessToken);
  assert.equal(mine.index, 1);
  assert.equal(mine.game.coaches[1].clubId, 'bra-1-3');
  assert.equal(mine.game.coaches[1].name, 'Novo');
  assert.ok(!mine.game.clubs['bra-1-3'].manager, 'o técnico da IA saiu');
  // O aparelho aplica a mesma chamada do motor sobre o estado anterior e chega ao mesmo estado.
  const local = V2.prepareState(before.game);
  V2.addCoach(local, 'Novo', 'bra-1-3');
  assert.equal(JSON.stringify(local.coaches), JSON.stringify(mine.game.coaches));
  assert.equal(JSON.stringify(local.clubs['bra-1-3']), JSON.stringify(mine.game.clubs['bra-1-3']));
  // Trocar de clube depois de assumir: só pelo mercado de técnicos.
  assert.equal((await env.call('PUT', `/v1/careers/${id}/club`, { token: x.accessToken, body: { clubId: 'bra-1-4' } })).data.error, 'already_started');
  // A liga ficou cheia.
  assert.equal((await env.call('POST', '/v1/careers/join', { token: y.accessToken, body: { code: invite } })).data.error, 'career_full');
  // Rodada clássica: agora espera os dois.
  const week = mine.game.week;
  await env.call('POST', `/v1/careers/${id}/ready`, { token: a.accessToken, body: { ready: true } });
  assert.equal((await state(a.accessToken)).game.week, week, 'falta o pronto do treinador novo');
  const r = await env.call('POST', `/v1/careers/${id}/ready`, { token: x.accessToken, body: { ready: true } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  await waitFor(async () => { const s = await state(x.accessToken); return s.game && s.game.week > week; });
  const cmd = await env.call('POST', `/v1/careers/${id}/commands`, { token: x.accessToken, body: { baseVersion: (await state(x.accessToken)).version, commands: [{ fn: 'setTicket', args: ['bra-1-3', 45] }] } });
  assert.equal(cmd.status, 200, JSON.stringify(cmd.data));
});

test('o dono recusa o pedido e a pessoa sai da liga', async () => {
  const made = await env.call('POST', '/v1/careers', { token: a.accessToken, body: { name: 'Recusa', countries: ['BRA'], mode: 'classico', maxCoaches: 3, coachName: 'Ana' } });
  const cid = made.data.id;
  await env.call('PUT', `/v1/careers/${cid}/club`, { token: a.accessToken, body: { clubId: 'bra-1-1' } });
  await env.call('POST', `/v1/careers/${cid}/start`, { token: a.accessToken });
  assert.equal((await env.call('POST', '/v1/careers/join', { token: y.accessToken, body: { code: made.data.inviteCode } })).status, 200);
  assert.equal((await env.call('PUT', `/v1/careers/${cid}/club`, { token: y.accessToken, body: { clubId: 'bra-1-5' } })).status, 200);
  const refused = await env.call('POST', `/v1/careers/${cid}/join-requests`, { token: a.accessToken, body: { accountId: y.accountId, accept: false } });
  assert.equal(refused.status, 200, JSON.stringify(refused.data));
  assert.equal(refused.data.accepted, false);
  assert.equal((await env.call('GET', `/v1/careers/${cid}`, { token: y.accessToken })).status, 403);
  assert.equal((await env.call('GET', `/v1/careers/${cid}/summary`, { token: a.accessToken })).data.joinRequests.length, 0);
});

test('quem entrou e ainda não assumiu clube pode desistir', async () => {
  const made = await env.call('POST', '/v1/careers', { token: a.accessToken, body: { name: 'Outra', countries: ['BRA'], mode: 'classico', maxCoaches: 3, coachName: 'Ana' } });
  await env.call('PUT', `/v1/careers/${made.data.id}/club`, { token: a.accessToken, body: { clubId: 'bra-1-1' } });
  await env.call('POST', `/v1/careers/${made.data.id}/start`, { token: a.accessToken });
  assert.equal((await env.call('POST', '/v1/careers/join', { token: y.accessToken, body: { code: made.data.inviteCode } })).status, 200);
  assert.equal((await env.call('PUT', `/v1/careers/${made.data.id}/club`, { token: y.accessToken, body: { clubId: 'bra-1-5' } })).status, 200);
  const left = await env.call('DELETE', `/v1/careers/${made.data.id}/members/me`, { token: y.accessToken });
  assert.equal(left.status, 200, JSON.stringify(left.data));
  assert.equal((await env.call('GET', `/v1/careers/${made.data.id}`, { token: y.accessToken })).status, 403);
  assert.equal((await env.call('GET', `/v1/careers/${made.data.id}/summary`, { token: a.accessToken })).data.joinRequests.length, 0, 'o pedido saiu junto');
});
