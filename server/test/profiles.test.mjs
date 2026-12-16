import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start, login } from './helpers.mjs';

let env;
before(async () => { env = await start(); });
after(async () => { await env.mf.dispose(); });

function png(w, h) {
  const b = Buffer.alloc(64); Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b); b.write('IHDR', 12); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); return b;
}
function jpeg(w, h) { return Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 11, 8, h >> 8, h & 255, w >> 8, w & 255, 3, 0, 0, 0, 0, 0, 0]); }

test('perfil: criação, nome de usuário único sem diferenciar maiúsculas, edição parcial e perfil público', async () => {
  const a = await login(env.call, { sub: '100000000001' });
  const b = await login(env.call, { sub: '100000000002' });
  assert.equal((await env.call('PUT', '/v1/me/profile', { token: a.accessToken, body: { displayName: 'Sem usuário' } })).data.error, 'profile_incomplete');
  const made = await env.call('PUT', '/v1/me/profile', { token: a.accessToken, body: { username: 'Tecnico_10', displayName: '  Técnico   Dez ', bio: 'Campeão‮ invertido', nationality: 'bra', favoriteClub: 'bra-1-1' } });
  assert.equal(made.status, 200);
  assert.equal(made.data.profile.username, 'tecnico_10');
  assert.equal(made.data.profile.displayName, 'Técnico Dez');
  assert.equal(made.data.profile.bio, 'Campeão invertido', 'caracteres de controle de direção removidos');
  assert.equal(made.data.profile.nationality, 'BRA');
  assert.equal((await env.call('GET', '/v1/usernames/TECNICO_10')).data.available, false);
  assert.equal((await env.call('GET', '/v1/usernames/livre_1')).data.available, true);
  const taken = await env.call('PUT', '/v1/me/profile', { token: b.accessToken, body: { username: 'tecnico_10', displayName: 'Outro' } });
  assert.equal(taken.status, 409); assert.equal(taken.data.error, 'username_taken');
  for (const [username, code] of [['ab', 'bad_username'], ['com espaço', 'bad_username'], ['admin', 'reserved_username'], ['brasfc_time', 'reserved_username']])
    assert.equal((await env.call('PUT', '/v1/me/profile', { token: b.accessToken, body: { username, displayName: 'Outro' } })).data.error, code, username);
  assert.equal((await env.call('PUT', '/v1/me/profile', { token: a.accessToken, body: { nationality: 'Brasil' } })).data.error, 'bad_nationality');
  const edit = await env.call('PUT', '/v1/me/profile', { token: a.accessToken, body: { bio: 'Nova bio' } });
  assert.equal(edit.data.profile.username, 'tecnico_10'); assert.equal(edit.data.profile.bio, 'Nova bio');
  const pub = await env.call('GET', '/v1/profiles/tecnico_10');
  assert.equal(pub.status, 200);
  assert.equal(pub.data.profile.displayName, 'Técnico Dez');
  assert.equal(JSON.stringify(pub.data).includes('@'), false, 'e-mail nunca aparece no perfil público');
  assert.equal((await env.call('GET', '/v1/profiles/ninguem')).status, 404);
});

test('foto e banner: só imagens reais, com limite de tamanho e dimensão, servidas sem farejar tipo', async () => {
  const s = await login(env.call, { sub: '100000000003' });
  assert.equal((await env.call('PUT', '/v1/me/avatar', { token: s.accessToken, raw: png(256, 256) })).data.error, 'profile_required');
  await env.call('PUT', '/v1/me/profile', { token: s.accessToken, body: { username: 'fotogenico', displayName: 'Foto' } });
  assert.equal((await env.call('PUT', '/v1/me/avatar', { token: s.accessToken, raw: '<svg onload=alert(1)>' })).status, 415);
  assert.equal((await env.call('PUT', '/v1/me/avatar', { token: s.accessToken, raw: png(5000, 5000) })).status, 400);
  assert.equal((await env.call('PUT', '/v1/me/avatar', { token: s.accessToken, raw: Buffer.concat([png(100, 100), Buffer.alloc(600 * 1024)]) })).status, 413);
  const up = await env.call('PUT', '/v1/me/avatar', { token: s.accessToken, raw: png(256, 256) });
  assert.equal(up.status, 200);
  const url = new URL(up.data.profile.avatarUrl);
  const got = await env.mf.dispatchFetch('https://api.example' + url.pathname);
  assert.equal(got.status, 200);
  assert.equal(got.headers.get('Content-Type'), 'image/png');
  assert.equal(got.headers.get('X-Content-Type-Options'), 'nosniff');
  await got.arrayBuffer();
  const banner = await env.call('PUT', '/v1/me/banner', { token: s.accessToken, raw: jpeg(1500, 500) });
  assert.equal(banner.status, 200); assert.match(banner.data.profile.bannerUrl, /\.jpg$/);
  // trocar a foto apaga a anterior
  const up2 = await env.call('PUT', '/v1/me/avatar', { token: s.accessToken, raw: png(128, 128) });
  assert.notEqual(up2.data.profile.avatarUrl, up.data.profile.avatarUrl);
  assert.equal((await env.mf.dispatchFetch('https://api.example' + url.pathname)).status, 404);
  assert.equal((await env.mf.dispatchFetch('https://api.example/v1/media/..%2Fsegredo')).status, 404);
});

test('exclusão de conta apaga perfil, imagens e sessões e libera o nome de usuário', async () => {
  const s = await login(env.call, { sub: '100000000004' });
  const other = await login(env.call, { sub: '100000000004' }, { platform: 'android', name: 'Cel' });
  await env.call('PUT', '/v1/me/profile', { token: s.accessToken, body: { username: 'vou_sair', displayName: 'Saindo' } });
  const up = await env.call('PUT', '/v1/me/avatar', { token: s.accessToken, raw: png(64, 64) });
  assert.equal((await env.call('DELETE', '/v1/me', { token: s.accessToken })).status, 200);
  assert.equal((await env.call('GET', '/v1/me', { token: other.accessToken })).status, 401, 'todos os aparelhos saem');
  assert.equal((await env.call('GET', '/v1/profiles/vou_sair')).status, 404);
  assert.equal((await env.call('GET', '/v1/usernames/vou_sair')).data.available, true);
  assert.equal((await env.mf.dispatchFetch('https://api.example' + new URL(up.data.profile.avatarUrl).pathname)).status, 404);
  const row = await env.db.prepare("SELECT email, status FROM accounts WHERE google_sub = '100000000004'").first();
  assert.deepEqual(row, { email: null, status: 'deleted' });
  const back = await env.call('POST', '/v1/auth/google', { body: { idToken: (await import('./helpers.mjs')).googleToken({ sub: '100000000004' }), device: { platform: 'web' } } });
  assert.equal(back.status, 403); assert.equal(back.data.error, 'account_deleted');
});
