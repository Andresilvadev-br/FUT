// Fase 07: ausência. Sem sinal por 48 h (aqui, 1,5 s) o treinador não trava a rodada clássica; com 72 h (2,25 s) a
// diretoria demite e todos os aparelhos aplicam a mesma demissão do motor.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { start, V2test as V2 } from './helpers.mjs';

let env, a, b, id;
const reg = async (u, ip) => (await env.call('POST', '/v1/auth/register', { ip, body: { username: u, displayName: 'Téc ' + u, password: 'Ausente#2026', device: { platform: 'web', name: 'PC' } } })).data;
const waitFor = async (check, ms = 20000) => { const end = Date.now() + ms; while (Date.now() < end) { const v = await check(); if (v) return v; await new Promise(r => setTimeout(r, 30)); } throw Error('tempo esgotado'); };

before(async () => {
  env = await start({ GOOGLE_CLIENT_IDS: '', LIVE_CLOCK: '400', ABSENT_MS: '1500' });
  await env.seedCatalog();
  a = await reg('presente', '10.6.0.1'); b = await reg('sumido', '10.6.0.2');
  const made = await env.call('POST', '/v1/careers', { token: a.accessToken, body: { name: 'Ausência', countries: ['BRA'], mode: 'classico', maxCoaches: 2 } });
  id = made.data.id;
  await env.call('POST', '/v1/careers/join', { token: b.accessToken, body: { code: made.data.inviteCode } });
  await env.call('PUT', `/v1/careers/${id}/club`, { token: a.accessToken, body: { clubId: 'bra-1-1' } });
  await env.call('PUT', `/v1/careers/${id}/club`, { token: b.accessToken, body: { clubId: 'bra-1-2' } });
  assert.equal((await env.call('POST', `/v1/careers/${id}/start`, { token: a.accessToken })).status, 200);
});
after(async () => { await env.mf.dispose(); });

test('ausente não trava a rodada; com 72 h a diretoria demite', async () => {
  const ticket = await env.call('POST', `/v1/careers/${id}/ws-ticket`, { token: a.accessToken });
  const res = await env.mf.dispatchFetch(`https://api.example/v1/careers/${id}/ws?ticket=${ticket.data.ticket}`, { headers: { Upgrade: 'websocket' } });
  const ws = res.webSocket; ws.accept();
  const events = [];
  ws.addEventListener('message', e => events.push(JSON.parse(e.data)));
  const sum0 = (await env.call('GET', `/v1/careers/${id}/summary`, { token: a.accessToken })).data;
  assert.equal(sum0.coaches[1].absent, false);
  assert.equal((await env.call('POST', `/v1/careers/${id}/ready`, { token: a.accessToken, body: { ready: true } })).status, 200);
  // B some: depois do prazo de ausência a rodada roda mesmo assim (o auxiliar escala o time dele).
  await waitFor(() => events.some(e => e.type === 'round')).catch(async e => { console.log(JSON.stringify(events.map(x => x.type)).slice(0, 400), JSON.stringify((await env.call('GET', `/v1/careers/${id}/summary`, { token: a.accessToken })).data).slice(0, 600)); throw e; });
  const r = await env.call('GET', `/v1/careers/${id}/state`, { token: a.accessToken, binary: true });
  const afterRound = JSON.parse(gunzipSync(r.data));
  assert.ok(afterRound.week > sum0.week || afterRound.year > sum0.year);
  const sum1 = (await env.call('GET', `/v1/careers/${id}/summary`, { token: a.accessToken })).data;
  assert.equal(sum1.coaches[1].absent, true);
  assert.equal(sum1.coaches[0].absent, false, 'quem está conectado nunca fica ausente');
  // Demissão por ausência: mesma chamada do motor para todos.
  const fired = await waitFor(() => events.find(e => e.type === 'changed' && e.by === -1 && e.commands?.[0]?.fn === 'fireCoach'));
  assert.equal(fired.commands[0].args[0], 1);
  const local = V2.prepareState(afterRound);
  for (const cmd of fired.commands) V2[cmd.fn](local, ...cmd.args);
  const sum2 = (await env.call('GET', `/v1/careers/${id}/summary`, { token: a.accessToken })).data;
  assert.equal(createHash('sha256').update(JSON.stringify(local)).digest('hex'), sum2.sha);
  assert.equal(sum2.coaches[1].clubId, null);
  assert.equal(sum2.coaches[0].clubId, 'bra-1-1', 'quem está presente segue no cargo');
  assert.ok(local.coaches[1].fired);
  ws.close();
});
