// Quitação dos empréstimos bancários feita pela liga online: só clubes de treinador, sem mexer no caixa; carreira
// criada depois da quitação já nasce marcada (empréstimos novos seguem as regras normais).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { start, V2test as V2 } from './helpers.mjs';
import { forgiveCoachLoans } from '../src/loans.js';

test('forgiveCoachLoans: zera os empréstimos dos clubes de treinador e não mexe no caixa nem nos do computador', () => {
  const state = V2.createCareer(V2.defaultCatalog(), ['BRA'], [{ name: 'A', clubId: 'bra-1-1' }], 'quitacao');
  const ai = state.clubs['bra-1-2'];
  V2.takeLoan(state, 'bra-1-1', 5_000_000, 20);
  V2.takeLoan(state, ai.id, 5_000_000, 20);
  state.coaches.push({ name: 'Demitido', clubId: null });
  const mine = state.clubs['bra-1-1'], cash = mine.cash, aiLoans = ai.loans.length;
  assert.ok(mine.loans.length);
  assert.deepEqual(forgiveCoachLoans(state), [mine.name]);
  assert.deepEqual(mine.loans, []);
  assert.equal(mine.cash, cash, 'caixa intacto');
  assert.equal(ai.loans.length, aiLoans, 'clube do computador fica como está');
  assert.match(state.news[0].text, /quitados pela organização da liga/);
  assert.deepEqual(forgiveCoachLoans(state), [], 'nada mais a quitar');
});

let env, a, id;
before(async () => {
  env = await start({ GOOGLE_CLIENT_IDS: '' });
  await env.seedCatalog();
  a = (await env.call('POST', '/v1/auth/register', { ip: '10.9.0.1', body: { username: 'banco', displayName: 'Banco', password: 'Emprestimo#2026', device: { platform: 'web', name: 'PC' } } })).data;
  id = (await env.call('POST', '/v1/careers', { token: a.accessToken, body: { name: 'Banco', countries: ['BRA'], mode: 'classico', maxCoaches: 2, coachName: 'Ana' } })).data.id;
  await env.call('PUT', `/v1/careers/${id}/club`, { token: a.accessToken, body: { clubId: 'bra-1-1' } });
  assert.equal((await env.call('POST', `/v1/careers/${id}/start`, { token: a.accessToken })).status, 200);
});
after(async () => { await env.mf.dispose(); });

test('carreira nova: empréstimo tomado depois da quitação continua valendo', async () => {
  const sum = (await env.call('GET', `/v1/careers/${id}/summary`, { token: a.accessToken })).data;
  const r = await env.call('POST', `/v1/careers/${id}/commands`, { token: a.accessToken, body: { baseVersion: sum.version, commands: [{ fn: 'takeLoan', args: ['bra-1-1', 5_000_000, 20] }] } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  for (let i = 0; i < 2; i++) await env.call('GET', `/v1/careers/${id}/summary`, { token: a.accessToken });
  const game = JSON.parse(gunzipSync((await env.call('GET', `/v1/careers/${id}/state`, { token: a.accessToken, binary: true })).data));
  assert.equal(game.clubs['bra-1-1'].loans.length, 1);
});
