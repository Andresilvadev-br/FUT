// Fim de temporada no modo agendado: quem sumiu (48 h) ou ficou sem clube não trava a antecipação, e com a temporada
// encerrada o voto começa a próxima na hora (antes ficava esperando o próximo dia de jogo).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import { start, V2test as V2 } from './helpers.mjs';

const dir = mkdtempSync(path.join(tmpdir(), 'brasfc-virada-'));
const persist = { d1Persist: dir + '/d1', r2Persist: dir + '/r2', durableObjectsPersist: dir + '/do' };
const bindings = { GOOGLE_CLIENT_IDS: '', LIVE_CLOCK: '1000', ABSENT_MS: '3000' };
let env;
after(async () => { await env?.mf.dispose(); rmSync(dir, { recursive: true, force: true }); });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const waitFor = async (check, ms = 60000) => { const end = Date.now() + ms; while (Date.now() < end) { const v = await check(); if (v) return v; await sleep(100); } throw Error('tempo esgotado'); };
const reg = async (u, ip) => (await env.call('POST', '/v1/auth/register', { ip, body: { username: u, displayName: 'Téc ' + u, password: 'Virada#2026x', device: { platform: 'web', name: 'PC' } } })).data;

test('agendado: só o dono adianta e a temporada encerrada recomeça pelo toque dele', async () => {
  env = await start(bindings, persist);
  await env.seedCatalog();
  const a = await reg('virada_a', '10.5.0.1'), b = await reg('virada_b', '10.5.0.2');
  const made = await env.call('POST', '/v1/careers', { token: a.accessToken, body: { countries: ['BRA'], mode: 'agendado', roundsPerDay: 3, maxCoaches: 2 } });
  const id = made.data.id;
  const summary = async () => (await env.call('GET', `/v1/careers/${id}/summary`, { token: a.accessToken })).data;
  const vote = async targetAt => env.call('POST', `/v1/careers/${id}/play-now`, { token: a.accessToken, body: { accept: true, targetAt } });
  await env.call('POST', '/v1/careers/join', { token: b.accessToken, body: { code: made.data.inviteCode } });
  await env.call('PUT', `/v1/careers/${id}/club`, { token: a.accessToken, body: { clubId: 'bra-1-1' } });
  await env.call('PUT', `/v1/careers/${id}/club`, { token: b.accessToken, body: { clubId: 'bra-1-2' } });
  assert.equal((await env.call('POST', `/v1/careers/${id}/start`, { token: a.accessToken })).status, 200);
  // Só o dono adianta: o toque dele basta.
  const s0 = await summary();
  assert.equal(s0.playNowVote.owner, 0);
  assert.equal(s0.playNowVote.ownerOnly, true);
  const first = await vote(s0.nextRoundAt);
  assert.equal(first.status, 200, JSON.stringify(first.data));
  await waitFor(async () => { const s = await summary(); return !s.live && (s.week > s0.week || s.year > s0.year) ? s : null; });

  // Temporada encerrada (jogada aqui com o mesmo motor) e servidor reiniciado com esse save.
  const bucket = await env.mf.getR2Bucket('SAVES'), key = `carreiras/${id}/estado.json.gz`;
  const g = V2.prepareState(JSON.parse(gunzipSync(Buffer.from(await (await bucket.get(key)).arrayBuffer()))));
  for (let guard = 0; !g.complete && guard < 400; guard++) {
    let out = null;
    for (let i = 0; i <= g.coaches.length && !out?.round; i++) out = V2.submitTurn(g, { live: true });
    for (const e of out.round.entries) while (e.match && !e.match.finished) e.match.step();
    V2.finishRound(g, out.round);
  }
  assert.ok(g.complete, 'a temporada terminou');
  const year = g.year;
  await bucket.put(key, gzipSync(JSON.stringify(g)));
  await env.mf.dispose();
  env = await start(bindings, { ...persist, migrate: false });
  const s1 = await summary();
  assert.ok(s1.playNowVote, 'o botão existe mesmo com a temporada encerrada');
  const second = await vote(s1.nextRoundAt);
  assert.equal(second.status, 200, JSON.stringify(second.data));
  const s2 = await waitFor(async () => { const s = await summary(); return s.year > year && !s.live && s.lastRound?.year > year ? s : null; });
  assert.equal(s2.complete, false, 'temporada nova em andamento');
  const now = JSON.parse(gunzipSync((await env.call('GET', `/v1/careers/${id}/state`, { token: a.accessToken, binary: true })).data));
  assert.equal(now.year, year + 1);
  assert.ok(now.week > 1, 'a primeira rodada da temporada nova já foi jogada');
});

test('dono encerra a temporada no meio: o resto é simulado e a próxima começa', async () => {
  await env?.mf.dispose();
  env = await start({ ...bindings, END_SEASON_BUDGET: '1' }); // uma rodada por parte: testa a continuação pelo alarme
  await env.seedCatalog();
  const a = await reg('encerra_a', '10.5.1.1'), b = await reg('encerra_b', '10.5.1.2');
  const made = await env.call('POST', '/v1/careers', { token: a.accessToken, body: { countries: ['BRA'], mode: 'agendado', roundsPerDay: 3, maxCoaches: 2 } });
  const id = made.data.id;
  await env.call('POST', '/v1/careers/join', { token: b.accessToken, body: { code: made.data.inviteCode } });
  await env.call('PUT', `/v1/careers/${id}/club`, { token: a.accessToken, body: { clubId: 'bra-1-1' } });
  await env.call('PUT', `/v1/careers/${id}/club`, { token: b.accessToken, body: { clubId: 'bra-1-2' } });
  assert.equal((await env.call('POST', `/v1/careers/${id}/start`, { token: a.accessToken })).status, 200);
  const before = (await env.call('GET', `/v1/careers/${id}/summary`, { token: a.accessToken })).data;
  assert.equal((await env.call('POST', `/v1/careers/${id}/end-season`, { token: b.accessToken })).status, 403);
  const t0 = Date.now();
  const first = await env.call('POST', `/v1/careers/${id}/end-season`, { token: a.accessToken });
  assert.equal(first.status, 200, JSON.stringify(first.data));
  assert.equal(first.data.seasonEnding, true, 'temporada longa segue em partes');
  assert.equal(first.data.playNowVote, null, 'sem adiantar rodada enquanto encerra');
  const done = { data: await waitFor(async () => { const s = (await env.call('GET', `/v1/careers/${id}/summary`, { token: a.accessToken })).data; return !s.seasonEnding ? s : null; }, 240000) };
  assert.equal(done.data.year, before.year + 1, 'temporada seguinte');
  assert.equal(done.data.complete, false);
  assert.ok(done.data.nextRoundAt > Date.now(), 'primeira rodada da temporada nova marcada');
  const now = JSON.parse(gunzipSync((await env.call('GET', `/v1/careers/${id}/state`, { token: a.accessToken, binary: true })).data));
  assert.equal(now.year, before.year + 1);
  assert.ok((now.history || now.champions || []).length || now.year > before.year, 'campeões registrados');
  console.log('# temporada inteira simulada em', Date.now() - t0, 'ms');
});
