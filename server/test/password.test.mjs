import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start } from './helpers.mjs';

let env;
before(async () => { env = await start({ GOOGLE_CLIENT_IDS: '', GOOGLE_CLIENT_ID_WEB: '' }); });
after(async () => { await env.mf.dispose(); });
const dev = { platform: 'windows', name: 'PC' };
const register = (username, password, ip) => env.call('POST', '/v1/auth/register', { ip, body: { username, displayName: 'Treinador ' + username, password, device: dev } });

test('regras da senha: 8 caracteres, maiúscula, número e caractere especial', async () => {
  for (const [pw, piece] of [['Ab1!', '8 caracteres'], ['abcdefg1!', 'maiúscula'], ['Abcdefgh!', 'número'], ['Abcdefgh1', 'caractere especial']]) {
    const r = await register('regras_' + piece.length, pw, '10.1.0.' + piece.length);
    assert.equal(r.status, 400, pw); assert.equal(r.data.error, 'weak_password'); assert.ok(r.data.message.includes(piece), r.data.message);
  }
  const r = await register('joao_tec', 'Joao_tec1!', '10.1.0.99');
  assert.equal(r.data.error, 'weak_password', 'senha não pode conter o nome de usuário');
});

test('criar conta, entrar em outro aparelho e nome de usuário único', async () => {
  const r = await register('Mister_Ze', 'Futebol#2026', '10.2.0.1');
  assert.equal(r.status, 201);
  assert.match(r.data.recoveryCode, /^[A-Z2-9]{4}(-[A-Z2-9]{4}){3}$/);
  assert.equal(r.data.needsProfile, false);
  const me = await env.call('GET', '/v1/me', { token: r.data.accessToken });
  assert.equal(me.data.profile.username, 'mister_ze');
  assert.equal(me.data.profile.displayName, 'Treinador Mister_Ze');
  assert.equal((await register('MISTER_ZE', 'Outra#Senha9', '10.2.0.2')).data.error, 'username_taken');
  const login = await env.call('POST', '/v1/auth/login', { body: { username: 'MISTER_ZE', password: 'Futebol#2026', device: { platform: 'android', name: 'Cel' } } });
  assert.equal(login.status, 200);
  assert.equal(login.data.accountId, r.data.accountId);
  assert.equal(login.data.recoveryCode, undefined, 'o código só aparece na criação');
  // a senha não fica guardada em lugar nenhum
  const dump = JSON.stringify((await env.db.prepare('SELECT * FROM accounts').all()).results);
  assert.equal(dump.includes('Futebol#2026'), false);
  assert.equal(dump.includes(r.data.recoveryCode), false);
});

test('senha errada e usuário inexistente dão a mesma resposta; limite de tentativas por usuário', async () => {
  await register('alvo_1', 'Segura!123', '10.3.0.1');
  const wrong = await env.call('POST', '/v1/auth/login', { ip: '10.3.1.1', body: { username: 'alvo_1', password: 'Errada!123', device: dev } });
  const none = await env.call('POST', '/v1/auth/login', { ip: '10.3.1.2', body: { username: 'ninguem_aqui', password: 'Errada!123', device: dev } });
  assert.equal(wrong.status, 401); assert.deepEqual(wrong.data, none.data);
  let last;
  for (let i = 0; i < 10; i++) last = await env.call('POST', '/v1/auth/login', { ip: '10.3.2.' + i, body: { username: 'alvo_1', password: 'Chute!' + i + 'A', device: dev } });
  assert.equal(last.status, 429, 'trocar de IP não ajuda a adivinhar a senha de um usuário');
});

test('esqueci a senha: código de recuperação troca a senha, derruba aparelhos e gera código novo', async () => {
  const r = await register('esquecido', 'Lembrei#01', '10.4.0.1');
  const bad = await env.call('POST', '/v1/auth/recover', { body: { username: 'esquecido', recoveryCode: 'AAAA-BBBB-CCCC-DDDD', newPassword: 'Nova#Senha1', device: dev } });
  assert.equal(bad.status, 401);
  const ok = await env.call('POST', '/v1/auth/recover', { ip: '10.4.0.2', body: { username: 'esquecido', recoveryCode: r.data.recoveryCode.toLowerCase().replace(/-/g, ' '), newPassword: 'Nova#Senha1', device: dev } });
  assert.equal(ok.status, 200);
  assert.notEqual(ok.data.recoveryCode, r.data.recoveryCode);
  assert.equal((await env.call('GET', '/v1/me', { token: r.data.accessToken })).status, 401, 'aparelhos antigos saem');
  assert.equal((await env.call('POST', '/v1/auth/login', { ip: '10.4.0.3', body: { username: 'esquecido', password: 'Lembrei#01', device: dev } })).status, 401);
  assert.equal((await env.call('POST', '/v1/auth/login', { ip: '10.4.0.3', body: { username: 'esquecido', password: 'Nova#Senha1', device: dev } })).status, 200);
  const reuse = await env.call('POST', '/v1/auth/recover', { ip: '10.4.0.4', body: { username: 'esquecido', recoveryCode: r.data.recoveryCode, newPassword: 'Outra#Senha2', device: dev } });
  assert.equal(reuse.status, 401, 'código antigo não vale mais');
});

test('trocar senha exige a atual e desconecta os outros aparelhos; código novo exige senha', async () => {
  const a = await register('troca_pw', 'Primeira#1', '10.5.0.1');
  const b = await env.call('POST', '/v1/auth/login', { ip: '10.5.0.2', body: { username: 'troca_pw', password: 'Primeira#1', device: { platform: 'android' } } });
  assert.equal((await env.call('PUT', '/v1/me/password', { token: a.data.accessToken, body: { currentPassword: 'Errada#1', newPassword: 'Segunda#2' } })).status, 401);
  assert.equal((await env.call('PUT', '/v1/me/password', { token: a.data.accessToken, body: { currentPassword: 'Primeira#1', newPassword: 'fraca' } })).data.error, 'weak_password');
  assert.equal((await env.call('PUT', '/v1/me/password', { token: a.data.accessToken, body: { currentPassword: 'Primeira#1', newPassword: 'Segunda#2' } })).status, 200);
  assert.equal((await env.call('GET', '/v1/me', { token: a.data.accessToken })).status, 200, 'este aparelho continua');
  assert.equal((await env.call('GET', '/v1/me', { token: b.data.accessToken })).status, 401, 'o outro sai');
  assert.equal((await env.call('POST', '/v1/me/recovery-code', { token: a.data.accessToken, body: { password: 'Primeira#1' } })).status, 401);
  const code = await env.call('POST', '/v1/me/recovery-code', { token: a.data.accessToken, body: { password: 'Segunda#2' } });
  assert.match(code.data.recoveryCode, /^[A-Z2-9]{4}(-[A-Z2-9]{4}){3}$/);
});

test('excluir conta apaga a senha e libera o nome; Google desligado não aceita login', async () => {
  const a = await register('vai_embora', 'Tchau#2026', '10.6.0.1');
  assert.equal((await env.call('DELETE', '/v1/me', { token: a.data.accessToken })).status, 200);
  assert.equal((await env.call('POST', '/v1/auth/login', { ip: '10.6.0.2', body: { username: 'vai_embora', password: 'Tchau#2026', device: dev } })).status, 401);
  const row = await env.db.prepare('SELECT password_hash, recovery_hash, status FROM accounts WHERE id = ?').bind(a.data.accountId).first();
  assert.deepEqual(row, { password_hash: null, recovery_hash: null, status: 'deleted' });
  assert.equal((await register('vai_embora', 'Voltei#2026', '10.6.0.3')).status, 201, 'nome liberado');
  assert.deepEqual((await env.call('GET', '/v1/auth/methods')).data, { password: true, google: false });
  assert.equal((await env.call('POST', '/v1/auth/google', { body: { idToken: 'a.b.c', device: dev } })).data.error, 'google_disabled');
  assert.equal((await env.call('POST', '/v1/auth/link', { body: { challenge: 'a'.repeat(64), device: dev } })).data.error, 'google_disabled');
});

test('limite de contas novas por IP', async () => {
  let last;
  for (let i = 0; i < 11; i++) last = await register('spam_' + i, 'Spam#Conta' + i, '10.7.7.7');
  assert.equal(last.status, 429);
});

test('errar a senha ou o nome ao criar a conta não bloqueia', async () => {
  for (let i = 0; i < 15; i++) {
    const bad = await register('tenta_' + i, '123', '10.8.8.8');
    assert.notEqual(bad.status, 429);
  }
  const ok = await register('tenta_certo', 'Senha#Boa2026', '10.8.8.8');
  assert.equal(ok.status, 201);
});
