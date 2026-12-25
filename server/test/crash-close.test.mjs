// Queda no meio do fechamento da rodada ao vivo: o estado novo já está no R2, mas a sala (meta) e o registro da
// rodada ao vivo ficaram como antes. Ao voltar, o servidor não pode refazer a rodada em cima do estado já avançado
// (jogaria outra semana com as decisões desta); só termina o fechamento.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import { start, V2test as V2 } from './helpers.mjs';

const dir = mkdtempSync(path.join(tmpdir(), 'brasfc-queda-'));
const persist = { d1Persist: dir + '/d1', r2Persist: dir + '/r2', durableObjectsPersist: dir + '/do' };
let env;
after(async () => { await env?.mf.dispose(); rmSync(dir, { recursive: true, force: true }); });
const waitFor = async (check, ms = 30000) => { const end = Date.now() + ms; while (Date.now() < end) { const v = await check(); if (v) return v; await new Promise(r => setTimeout(r, 100)); } throw Error('tempo esgotado'); };

test('rodada já gravada no save antes da queda: fecha sem refazer e sem pular semana', async () => {
  env = await start({ GOOGLE_CLIENT_IDS: '', LIVE_CLOCK: '1' }, persist);
  await env.seedCatalog();
  const a = (await env.call('POST', '/v1/auth/register', { ip: '10.9.0.1', body: { username: 'queda_and', displayName: 'Ana', password: 'Carreira#2026', device: { platform: 'web', name: 'PC' } } })).data;
  const made = await env.call('POST', '/v1/careers', { token: a.accessToken, body: { name: 'Queda', countries: ['BRA'], mode: 'classico', maxCoaches: 2, coachName: 'Ana', halfSeconds: 45 } });
  const id = made.data.id, summary = async () => (await env.call('GET', `/v1/careers/${id}/summary`, { token: a.accessToken })).data;
  await env.call('PUT', `/v1/careers/${id}/club`, { token: a.accessToken, body: { clubId: 'bra-1-1' } });
  assert.equal((await env.call('POST', `/v1/careers/${id}/start`, { token: a.accessToken })).status, 200);
  await env.call('POST', `/v1/careers/${id}/ready`, { token: a.accessToken, body: { ready: true } });
  const running = await waitFor(async () => { const s = await summary(); return s.live?.active ? s : null; });
  // O "fechamento" que caiu: o save no R2 já tem a rodada jogada (mesmo motor), a sala ainda não.
  const bucket = await env.mf.getR2Bucket('SAVES'), key = `carreiras/${id}/estado.json.gz`;
  const prev = JSON.parse(gunzipSync(Buffer.from(await (await bucket.get(key)).arrayBuffer())));
  const before = { week: prev.week, year: prev.year };
  const g = V2.prepareState(structuredClone(prev));
  let out = null;
  for (let i = 0; i <= g.coaches.length && !out?.round; i++) out = V2.submitTurn(g, { live: true });
  for (const e of out.round.entries) while (e.match && !e.match.finished) e.match.step();
  V2.finishRound(g, out.round);
  assert.notDeepEqual({ week: g.week, year: g.year }, before, 'a rodada avança a semana');
  await bucket.put(key, gzipSync(JSON.stringify(g)));
  // Servidor reinicia (mesmos dados gravados, memória zerada).
  await env.mf.dispose();
  env = await start({ GOOGLE_CLIENT_IDS: '', LIVE_CLOCK: '1' }, { ...persist, migrate: false });
  const done = await waitFor(async () => { const s = await summary(); return !s.live && s.lastRound ? s : null; });
  assert.equal(done.roundRunning ?? false, false);
  assert.deepEqual({ week: done.lastRound.week, year: done.lastRound.year }, before, 'a rodada fechada é a que estava ao vivo');
  assert.ok(done.version > running.version, 'a versão sobe para os aparelhos baixarem o estado novo');
  const r = await env.call('GET', `/v1/careers/${id}/state`, { token: a.accessToken, binary: true });
  const now = JSON.parse(gunzipSync(r.data));
  assert.deepEqual({ week: now.week, year: now.year }, { week: g.week, year: g.year }, 'nenhuma semana a mais foi jogada');
  assert.equal(now.results.length, g.results.length, 'os resultados são os da rodada gravada, sem repetição');
  // A sala segue normal: a próxima rodada começa e fecha.
  await env.call('POST', `/v1/careers/${id}/ready`, { token: a.accessToken, body: { ready: true } });
  await waitFor(async () => { const s = await summary(); return s.live?.active ? s : null; });
});
