// Conta com nome de usuário e senha. A senha nunca é guardada: só o PBKDF2-SHA256 dela (100 mil iterações, o máximo
// que o runtime dos Workers aceita) com sal aleatório por conta. Sem e-mail, quem esquece a senha usa o código de
// recuperação mostrado uma única vez na criação da conta.
import { fail, newId, now, audit, rateLimit, clientIp, sha256 } from './http.js';
import { normalizeUsername, cleanDisplayName } from './profiles.js';
import { openSession, sessionPayload, device } from './auth.js';

const ITER = 100_000;
const hex = bytes => [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
const unhex = s => Uint8Array.from(s.match(/../g), h => parseInt(h, 16));

export function checkPassword(password, username = '') {
  if (typeof password !== 'string') fail(400, 'weak_password', 'Informe uma senha.');
  const rules = [];
  if (password.length < 8) rules.push('8 caracteres');
  if (!/[A-Z]/.test(password)) rules.push('uma letra maiúscula');
  if (!/[0-9]/.test(password)) rules.push('um número');
  if (!/[^A-Za-z0-9]/.test(password)) rules.push('um caractere especial');
  if (rules.length) fail(400, 'weak_password', 'A senha precisa ter pelo menos ' + rules.join(', ') + '.');
  if (password.length > 128) fail(400, 'weak_password', 'A senha pode ter no máximo 128 caracteres.');
  if (username && password.toLowerCase().includes(username.toLowerCase())) fail(400, 'weak_password', 'A senha não pode conter o nome de usuário.');
}

async function derive(password, saltHex, iter) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unhex(saltHex), iterations: iter }, key, 256));
}
async function hashPassword(password) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  return { hash: await derive(password, salt, ITER), salt, iter: ITER };
}
function same(a, b) { // comparação em tempo constante
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// Código de recuperação: 16 caracteres sem letras ambíguas (0/O, 1/I/L), em 4 grupos. ~80 bits de acaso.
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function recoveryCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const chars = [...bytes].map(b => ALPHA[b % ALPHA.length]).join('');
  return chars.match(/.{4}/g).join('-');
}
const normCode = code => String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

export async function register(req, env, input) {
  const username = normalizeUsername(input.username);
  const displayName = cleanDisplayName(input.displayName ?? input.username);
  checkPassword(input.password, username);
  const dev = device(input.device);
  const taken = await env.DB.prepare('SELECT 1 FROM profiles WHERE username = ?').bind(username).first();
  if (taken) fail(409, 'username_taken', 'Este nome de usuário já está em uso.');
  // Só conta quem passou na validação: errar a senha ou escolher um nome já usado não bloqueia ninguém.
  await rateLimit(env, 'register:' + clientIp(req), 10, 60 * 60_000);
  const pw = await hashPassword(input.password), code = recoveryCode(), id = newId('acc_'), t = now();
  try {
    await env.DB.batch([
      env.DB.prepare('INSERT INTO accounts (id, password_hash, password_salt, password_iter, recovery_hash, created_at, last_login_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(id, pw.hash, pw.salt, pw.iter, await sha256(normCode(code)), t, t),
      env.DB.prepare("INSERT INTO profiles (account_id, username, display_name, bio, created_at, updated_at) VALUES (?, ?, ?, '', ?, ?)").bind(id, username, displayName, t, t),
    ]);
  } catch (error) {
    if (/UNIQUE/.test(String(error?.message))) fail(409, 'username_taken', 'Este nome de usuário já está em uso.');
    throw error;
  }
  await audit(env, id, 'register');
  return { ...(await sessionPayload(env, id, await openSession(env, id, dev))), recoveryCode: code };
}

// Mesma resposta e o mesmo tempo para usuário inexistente e senha errada: não dá para descobrir quem tem conta.
const DUMMY_SALT = '00112233445566778899aabbccddeeff';
export async function login(req, env, input) {
  await rateLimit(env, 'login:' + clientIp(req), 20, 60_000);
  const username = String(input.username || '').trim().toLowerCase().slice(0, 40);
  await rateLimit(env, 'login-user:' + username, 10, 15 * 60_000);
  const password = typeof input.password === 'string' ? input.password.slice(0, 256) : '';
  const dev = device(input.device);
  const row = await env.DB.prepare('SELECT a.id, a.status, a.password_hash, a.password_salt, a.password_iter FROM profiles p JOIN accounts a ON a.id = p.account_id WHERE p.username = ?').bind(username).first();
  const computed = await derive(password, row?.password_salt || DUMMY_SALT, row?.password_iter || ITER);
  if (!row || !row.password_hash || !same(computed, row.password_hash)) {
    if (row) await audit(env, row.id, 'login_failed');
    fail(401, 'bad_credentials', 'Usuário ou senha incorretos.');
  }
  if (row.status !== 'active') fail(403, 'account_' + row.status, 'Esta conta está suspensa.');
  await env.DB.prepare('UPDATE accounts SET last_login_at = ? WHERE id = ?').bind(now(), row.id).run();
  return sessionPayload(env, row.id, await openSession(env, row.id, dev));
}

// Esqueci a senha: o código de recuperação troca a senha, derruba todos os aparelhos e gera um código novo.
export async function recover(req, env, input) {
  await rateLimit(env, 'recover:' + clientIp(req), 5, 15 * 60_000);
  const username = String(input.username || '').trim().toLowerCase().slice(0, 40);
  await rateLimit(env, 'recover-user:' + username, 5, 60 * 60_000);
  const row = await env.DB.prepare("SELECT a.id, a.recovery_hash FROM profiles p JOIN accounts a ON a.id = p.account_id WHERE p.username = ? AND a.status = 'active'").bind(username).first();
  const given = await sha256(normCode(input.recoveryCode));
  if (!row?.recovery_hash || !same(given, row.recovery_hash)) fail(401, 'bad_recovery', 'Usuário ou código de recuperação incorretos.');
  checkPassword(input.newPassword, username);
  const pw = await hashPassword(input.newPassword), code = recoveryCode(), t = now();
  await env.DB.batch([
    env.DB.prepare('UPDATE accounts SET password_hash = ?, password_salt = ?, password_iter = ?, recovery_hash = ? WHERE id = ?').bind(pw.hash, pw.salt, pw.iter, await sha256(normCode(code)), row.id),
    env.DB.prepare("UPDATE sessions SET revoked_at = ?, revoke_reason = 'recovered' WHERE account_id = ? AND revoked_at IS NULL").bind(t, row.id),
  ]);
  await audit(env, row.id, 'password_recovered');
  return { ...(await sessionPayload(env, row.id, await openSession(env, row.id, device(input.device)))), recoveryCode: code };
}

// Trocar a senha logado: exige a senha atual e desconecta os outros aparelhos.
export async function changePassword(env, auth, input) {
  await rateLimit(env, 'chpw:' + auth.accountId, 10, 15 * 60_000);
  const row = await env.DB.prepare('SELECT a.password_hash, a.password_salt, a.password_iter, p.username FROM accounts a LEFT JOIN profiles p ON p.account_id = a.id WHERE a.id = ?').bind(auth.accountId).first();
  if (!row?.password_hash) fail(409, 'no_password', 'Esta conta não usa senha.');
  if (!same(await derive(String(input.currentPassword || '').slice(0, 256), row.password_salt, row.password_iter), row.password_hash)) fail(401, 'bad_credentials', 'Senha atual incorreta.');
  checkPassword(input.newPassword, row.username || '');
  const pw = await hashPassword(input.newPassword), t = now();
  await env.DB.batch([
    env.DB.prepare('UPDATE accounts SET password_hash = ?, password_salt = ?, password_iter = ? WHERE id = ?').bind(pw.hash, pw.salt, pw.iter, auth.accountId),
    env.DB.prepare("UPDATE sessions SET revoked_at = ?, revoke_reason = 'password_changed' WHERE account_id = ? AND id != ? AND revoked_at IS NULL").bind(t, auth.accountId, auth.sessionId),
  ]);
  await audit(env, auth.accountId, 'password_changed');
  return { ok: true };
}

// Novo código de recuperação (o antigo deixa de valer). Pede a senha para que um aparelho esquecido aberto não baste.
export async function newRecoveryCode(env, auth, input) {
  await rateLimit(env, 'recode:' + auth.accountId, 5, 60 * 60_000);
  const row = await env.DB.prepare('SELECT password_hash, password_salt, password_iter FROM accounts WHERE id = ?').bind(auth.accountId).first();
  if (!row?.password_hash) fail(409, 'no_password', 'Esta conta não usa senha.');
  if (!same(await derive(String(input.password || '').slice(0, 256), row.password_salt, row.password_iter), row.password_hash)) fail(401, 'bad_credentials', 'Senha incorreta.');
  const code = recoveryCode();
  await env.DB.prepare('UPDATE accounts SET recovery_hash = ? WHERE id = ?').bind(await sha256(normCode(code)), auth.accountId).run();
  await audit(env, auth.accountId, 'recovery_code_renewed');
  return { recoveryCode: code };
}
