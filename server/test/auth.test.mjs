import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { start, login, googleToken, otherKey, CLIENT_ID, counters } from './helpers.mjs';

let env;
before(async () => { env = await start(); });
after(async () => { await env.mf.dispose(); });

test('login Google cria uma conta por sub e reaproveita no segundo aparelho', async () => {
  const a = await login(env.call, { sub: '111111111111' }, { platform: 'web', name: 'Chrome' });
  assert.equal(a.needsProfile, true);
  assert.match(a.accessToken, /^bat_/); assert.match(a.refreshToken, /^brt_/);
  const b = await login(env.call, { sub: '111111111111' }, { platform: 'android', name: 'Moto G' });
  assert.equal(b.accountId, a.accountId);
  assert.notEqual(b.sessionId, a.sessionId);
  const c = await login(env.call, { sub: '222222222222' });
  assert.notEqual(c.accountId, a.accountId);
  const devices = await env.call('GET', '/v1/auth/devices', { token: b.accessToken });
  assert.deepEqual(devices.data.devices.map(d => d.platform).sort(), ['android', 'web']);
  assert.equal(devices.data.devices.find(d => d.current).name, 'Moto G');
  // os tokens nunca ficam guardados em claro
  const row = await env.db.prepare('SELECT access_hash, refresh_hash FROM sessions WHERE id = ?').bind(a.sessionId).first();
  assert.equal(row.access_hash, createHash('sha256').update(a.accessToken).digest('hex'));
  assert.equal(JSON.stringify(await env.db.prepare('SELECT * FROM sessions').all()).includes(a.accessToken), false);
});

test('ID tokens falsos, de outro app, vencidos ou de outro emissor são recusados', async () => {
  const bad = async (token, code) => {
    const r = await env.call('POST', '/v1/auth/google', { body: { idToken: token, device: { platform: 'web' } } });
    assert.equal(r.status, 401, code); assert.equal(r.data.error, code);
  };
  await bad(googleToken({}, { key: otherKey }), 'bad_token');
  await bad(googleToken({ aud: 'app-de-outro.apps.googleusercontent.com' }), 'bad_audience');
  await bad(googleToken({ exp: Math.floor(Date.now() / 1000) - 3600 }), 'expired_token');
  await bad(googleToken({ iss: 'https://evil.example' }), 'bad_token');
  await bad(googleToken({}, { kid: 'kid-desconhecido' }), 'bad_token');
  const parts = googleToken().split('.');
  const forged = parts[0] + '.' + Buffer.from(JSON.stringify({ iss: 'https://accounts.google.com', aud: CLIENT_ID, sub: '999999999999', exp: 9e9 })).toString('base64url') + '.' + parts[2];
  await bad(forged, 'bad_token');
  const r = await env.call('POST', '/v1/auth/google', { body: { idToken: googleToken({ aud: 'outro-android.apps.googleusercontent.com' }), device: { platform: 'android' } } });
  assert.equal(r.status, 200, 'client ID do Android também é aceito');
  assert.ok(counters.jwks <= 2, 'chaves do Google em cache');
});

test('renovação troca o token, e reutilizar um token antigo derruba a sessão', async () => {
  const s = await login(env.call, { sub: '333333333333' });
  const r1 = await env.call('POST', '/v1/auth/refresh', { body: { refreshToken: s.refreshToken } });
  assert.equal(r1.status, 200);
  assert.notEqual(r1.data.refreshToken, s.refreshToken);
  assert.equal((await env.call('GET', '/v1/me', { token: s.accessToken })).status, 401, 'acesso antigo deixa de valer');
  assert.equal((await env.call('GET', '/v1/me', { token: r1.data.accessToken })).status, 200);
  // alguém reapresenta o token antigo (copiado): a sessão inteira cai, inclusive o token novo
  const stolen = await env.call('POST', '/v1/auth/refresh', { body: { refreshToken: s.refreshToken } });
  assert.equal(stolen.status, 401);
  assert.equal((await env.call('GET', '/v1/me', { token: r1.data.accessToken })).status, 401);
  assert.equal((await env.call('POST', '/v1/auth/refresh', { body: { refreshToken: r1.data.refreshToken } })).status, 401);
  const audit = await env.db.prepare("SELECT event FROM audit_log WHERE event = 'refresh_reuse'").all();
  assert.equal(audit.results.length, 1);
});

test('logout e remoção de aparelho encerram só a sessão escolhida', async () => {
  const pc = await login(env.call, { sub: '444444444444' }, { platform: 'windows', name: 'PC' });
  const cel = await login(env.call, { sub: '444444444444' }, { platform: 'android', name: 'Cel' });
  const intruso = await login(env.call, { sub: '555555555555' });
  assert.equal((await env.call('DELETE', '/v1/auth/devices/' + pc.sessionId, { token: intruso.accessToken })).status, 404, 'não remove aparelho de outra conta');
  assert.equal((await env.call('DELETE', '/v1/auth/devices/' + pc.sessionId, { token: cel.accessToken })).status, 200);
  assert.equal((await env.call('GET', '/v1/me', { token: pc.accessToken })).status, 401);
  assert.equal((await env.call('POST', '/v1/auth/refresh', { body: { refreshToken: pc.refreshToken } })).status, 401);
  assert.equal((await env.call('POST', '/v1/auth/logout', { token: cel.accessToken })).status, 200);
  assert.equal((await env.call('GET', '/v1/me', { token: cel.accessToken })).status, 401);
});

test('login pelo navegador do sistema (Windows/Android): ticket, confirmação e resgate com segredo', async () => {
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('hex');
  const t = await env.call('POST', '/v1/auth/link', { body: { challenge, device: { platform: 'windows', name: 'PC da sala' } } });
  assert.equal(t.status, 201);
  assert.match(t.data.loginUrl, /^https:\/\/api\.example\/entrar\?ticket=lnk_/);
  const page = await env.call('GET', '/entrar?ticket=' + t.data.ticket);
  assert.equal(page.status, 200);
  assert.match(page.data, /accounts\.google\.com\/gsi\/client/);
  assert.ok(page.data.includes(CLIENT_ID));
  assert.match(page.headers.get('Content-Security-Policy'), /frame-ancestors 'none'/);
  assert.equal((await env.call('GET', '/entrar?ticket=<script>')).status, 400);

  assert.deepEqual((await env.call('POST', '/v1/auth/link/claim', { body: { ticket: t.data.ticket, verifier } })).data, { pending: true });
  const wrong = await env.call('POST', '/v1/auth/link/claim', { body: { ticket: t.data.ticket, verifier: randomBytes(32).toString('base64url') } });
  assert.equal(wrong.status, 403, 'quem só viu a URL não resgata o login');

  const ok = await env.call('POST', '/v1/auth/link/complete', { body: { ticket: t.data.ticket, idToken: googleToken({ sub: '666666666666' }) } });
  assert.equal(ok.status, 200);
  const again = await env.call('POST', '/v1/auth/link/complete', { body: { ticket: t.data.ticket, idToken: googleToken({ sub: '777777777777' }) } });
  assert.equal(again.status, 409, 'outra conta não sequestra um ticket já confirmado');

  const claim = await env.call('POST', '/v1/auth/link/claim', { body: { ticket: t.data.ticket, verifier } });
  assert.equal(claim.status, 200);
  assert.match(claim.data.accessToken, /^bat_/);
  const devices = await env.call('GET', '/v1/auth/devices', { token: claim.data.accessToken });
  assert.equal(devices.data.devices[0].name, 'PC da sala');
  assert.equal(devices.data.devices[0].platform, 'windows');
  assert.equal((await env.call('POST', '/v1/auth/link/claim', { body: { ticket: t.data.ticket, verifier } })).status, 410, 'o ticket vira sessão uma vez só');
});

test('ticket vencido não serve mais', async () => {
  const verifier = randomBytes(32).toString('base64url');
  const t = await env.call('POST', '/v1/auth/link', { body: { challenge: createHash('sha256').update(verifier).digest('hex'), device: { platform: 'android' } } });
  await env.db.prepare('UPDATE login_tickets SET expires_at = 1 WHERE id = ?').bind(t.data.ticket).run();
  assert.equal((await env.call('POST', '/v1/auth/link/complete', { body: { ticket: t.data.ticket, idToken: googleToken() } })).status, 410);
  assert.equal((await env.call('POST', '/v1/auth/link/claim', { body: { ticket: t.data.ticket, verifier } })).status, 410);
});

test('limite de tentativas de login por IP', async () => {
  let last;
  for (let i = 0; i < 22; i++) last = await env.call('POST', '/v1/auth/google', { ip: '10.9.9.9', body: { idToken: 'x.y.z', device: { platform: 'web' } } });
  assert.equal(last.status, 429);
  assert.equal(last.data.error, 'rate_limited');
  assert.notEqual((await env.call('POST', '/v1/auth/google', { ip: '10.9.9.10', body: { idToken: 'x.y.z', device: { platform: 'web' } } })).status, 429);
});

test('rotas protegidas exigem token, CORS só para as origens do jogo, erros sem detalhes internos', async () => {
  assert.equal((await env.call('GET', '/v1/me')).status, 401);
  assert.equal((await env.call('GET', '/v1/me', { token: 'bat_inventado' })).status, 401);
  const pre = await env.mf.dispatchFetch('https://api.example/v1/me', { method: 'OPTIONS', headers: { Origin: 'https://jogo.example' } });
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get('Access-Control-Allow-Origin'), 'https://jogo.example');
  const evil = await env.mf.dispatchFetch('https://api.example/v1/me', { method: 'OPTIONS', headers: { Origin: 'https://evil.example' } });
  assert.equal(evil.status, 403);
  assert.equal(evil.headers.get('Access-Control-Allow-Origin'), null);
  assert.equal((await env.call('POST', '/v1/auth/google', { raw: 'nada', headers: { 'Content-Type': 'text/plain' } })).status, 415);
  assert.equal((await env.call('GET', '/v1/nao-existe')).status, 404);
  assert.equal((await env.call('GET', '/v1/auth/google')).status, 405);
});
