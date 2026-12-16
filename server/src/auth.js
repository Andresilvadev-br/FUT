// Contas e sessões. Um aparelho = uma sessão, com token de acesso curto (1 h) e token de renovação (60 dias) que troca
// a cada uso. Reutilizar um token de renovação já trocado indica roubo: a sessão inteira é revogada.
import { fail, randomToken, newId, sha256, now, audit, rateLimit, clientIp } from './http.js';
import { verifyGoogleIdToken } from './google.js';

const ACCESS_MS = 60 * 60 * 1000, REFRESH_MS = 60 * 24 * 60 * 60 * 1000, TICKET_MS = 10 * 60 * 1000;
const PLATFORMS = new Set(['windows', 'android', 'web']);

export function device(input) {
  const platform = PLATFORMS.has(input?.platform) ? input.platform : fail(400, 'bad_platform', 'Plataforma desconhecida.');
  const name = String(input?.name || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 60) || ({ windows: 'Computador', android: 'Celular', web: 'Navegador' })[platform];
  return { platform, name };
}

// Conta ligada ao `sub` do Google: cria no primeiro acesso, reaproveita depois (nunca duplica).
async function accountFor(env, google) {
  const t = now();
  const row = await env.DB.prepare(`INSERT INTO accounts (id, google_sub, email, created_at, last_login_at) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(google_sub) DO UPDATE SET last_login_at = excluded.last_login_at, email = COALESCE(excluded.email, accounts.email)
    RETURNING id, status, created_at`).bind(newId('acc_'), google.sub, google.email, t, t).first();
  if (row.status !== 'active') fail(403, 'account_' + row.status, row.status === 'deleted' ? 'Esta conta foi excluída.' : 'Esta conta está suspensa.');
  return row.id;
}

export async function openSession(env, accountId, dev) {
  const t = now(), id = newId('ses_'), access = randomToken('bat_'), refresh = randomToken('brt_');
  await env.DB.prepare(`INSERT INTO sessions (id, account_id, access_hash, access_expires, refresh_hash, refresh_expires, device_name, platform, created_at, last_seen_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(id, accountId, await sha256(access), t + ACCESS_MS, await sha256(refresh), t + REFRESH_MS, dev.name, dev.platform, t, t).run();
  await audit(env, accountId, 'login', { session: id, platform: dev.platform });
  return { sessionId: id, accessToken: access, refreshToken: refresh, expiresIn: ACCESS_MS / 1000 };
}

export async function sessionPayload(env, accountId, tokens) {
  const profile = await env.DB.prepare('SELECT username FROM profiles WHERE account_id = ?').bind(accountId).first();
  return { ...tokens, accountId, needsProfile: !profile };
}

// Web (site/PWA): o botão do Google roda na própria página e entrega o ID token direto.
const googleOn = env => !!(env.GOOGLE_CLIENT_IDS || '').trim();
const requireGoogle = env => googleOn(env) || fail(404, 'google_disabled', 'O login com Google não está ativo.');

export async function loginWithGoogle(req, env, input) {
  requireGoogle(env);
  await rateLimit(env, 'login:' + clientIp(req), 20, 60_000);
  const google = await verifyGoogleIdToken(input.idToken, env);
  const accountId = await accountFor(env, google);
  return sessionPayload(env, accountId, await openSession(env, accountId, device(input.device)));
}

// Windows e Android: o Google não permite login dentro do WebView. O app cria um ticket guardando um segredo só dele
// (verifier), abre o navegador do sistema na página de login e depois resgata o ticket provando que conhece o segredo.
export async function createTicket(req, env, input) {
  requireGoogle(env);
  await rateLimit(env, 'ticket:' + clientIp(req), 20, 60_000);
  if (typeof input.challenge !== 'string' || !/^[a-f0-9]{64}$/.test(input.challenge)) fail(400, 'bad_challenge', 'Desafio inválido.');
  const dev = device(input.device), id = randomToken('lnk_', 24), t = now();
  await env.DB.prepare('INSERT INTO login_tickets (id, challenge, device_name, platform, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(id, input.challenge, dev.name, dev.platform, t, t + TICKET_MS).run();
  return { ticket: id, loginUrl: new URL('/entrar?ticket=' + encodeURIComponent(id), env.PUBLIC_URL || req.url).toString(), expiresIn: TICKET_MS / 1000 };
}

// A página de login (navegador do sistema) confirma o ticket com o ID token do Google.
export async function completeTicket(req, env, input) {
  requireGoogle(env);
  await rateLimit(env, 'complete:' + clientIp(req), 20, 60_000);
  const google = await verifyGoogleIdToken(input.idToken, env);
  const ticket = await env.DB.prepare('SELECT * FROM login_tickets WHERE id = ?').bind(String(input.ticket || '')).first();
  if (!ticket || ticket.expires_at < now() || ticket.claimed_at) fail(410, 'ticket_expired', 'Este link de login expirou. Volte ao jogo e tente de novo.');
  if (ticket.account_id) fail(409, 'ticket_used', 'Este link de login já foi usado.');
  const accountId = await accountFor(env, google);
  const done = await env.DB.prepare('UPDATE login_tickets SET account_id = ? WHERE id = ? AND account_id IS NULL').bind(accountId, ticket.id).run();
  if (!done.meta.changes) fail(409, 'ticket_used', 'Este link de login já foi usado.');
  return { ok: true, device: ticket.device_name };
}

// O app consulta até o Google confirmar; o ticket só vira sessão uma vez e só para quem tem o segredo.
export async function claimTicket(req, env, input) {
  requireGoogle(env);
  await rateLimit(env, 'claim:' + clientIp(req), 120, 60_000);
  const ticket = await env.DB.prepare('SELECT * FROM login_tickets WHERE id = ?').bind(String(input.ticket || '')).first();
  if (!ticket || ticket.expires_at < now()) fail(410, 'ticket_expired', 'O login expirou. Tente de novo.');
  if (typeof input.verifier !== 'string' || input.verifier.length < 32 || input.verifier.length > 128 || await sha256(input.verifier) !== ticket.challenge) fail(403, 'bad_verifier', 'Este login não pertence a este aparelho.');
  if (ticket.claimed_at) fail(410, 'ticket_used', 'Este login já foi concluído.');
  if (!ticket.account_id) return { pending: true };
  const claimed = await env.DB.prepare('UPDATE login_tickets SET claimed_at = ? WHERE id = ? AND claimed_at IS NULL').bind(now(), ticket.id).run();
  if (!claimed.meta.changes) fail(410, 'ticket_used', 'Este login já foi concluído.');
  return sessionPayload(env, ticket.account_id, await openSession(env, ticket.account_id, { name: ticket.device_name, platform: ticket.platform }));
}

export async function refresh(req, env, input) {
  await rateLimit(env, 'refresh:' + clientIp(req), 60, 60_000);
  const hash = await sha256(String(input.refreshToken || ''));
  const t = now();
  const s = await env.DB.prepare('SELECT * FROM sessions WHERE refresh_hash = ?').bind(hash).first();
  if (!s) {
    // Token antigo reapresentado: alguém copiou o token. Derruba a sessão (o aparelho legítimo entra de novo).
    const stolen = await env.DB.prepare('SELECT id, account_id FROM sessions WHERE prev_refresh_hash = ? AND revoked_at IS NULL').bind(hash).first();
    if (stolen) {
      await env.DB.prepare("UPDATE sessions SET revoked_at = ?, revoke_reason = 'reuse' WHERE id = ?").bind(t, stolen.id).run();
      await audit(env, stolen.account_id, 'refresh_reuse', { session: stolen.id });
    }
    fail(401, 'session_invalid', 'Sua sessão terminou. Entre de novo.');
  }
  if (s.revoked_at || s.refresh_expires < t) fail(401, 'session_invalid', 'Sua sessão terminou. Entre de novo.');
  const account = await env.DB.prepare('SELECT status FROM accounts WHERE id = ?').bind(s.account_id).first();
  if (account?.status !== 'active') fail(403, 'account_' + (account?.status || 'deleted'), 'Conta indisponível.');
  const access = randomToken('bat_'), next = randomToken('brt_');
  const done = await env.DB.prepare(`UPDATE sessions SET access_hash = ?, access_expires = ?, prev_refresh_hash = refresh_hash, refresh_hash = ?, refresh_expires = ?, last_seen_at = ?
    WHERE id = ? AND refresh_hash = ? AND revoked_at IS NULL`).bind(await sha256(access), t + ACCESS_MS, await sha256(next), t + REFRESH_MS, t, s.id, hash).run();
  if (!done.meta.changes) fail(401, 'session_invalid', 'Sua sessão terminou. Entre de novo.'); // duas renovações ao mesmo tempo
  return sessionPayload(env, s.account_id, { sessionId: s.id, accessToken: access, refreshToken: next, expiresIn: ACCESS_MS / 1000 });
}

// Autenticação de cada requisição: token de acesso válido, sessão viva, conta ativa.
export async function authenticate(req, env) {
  const header = req.headers.get('Authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token.startsWith('bat_')) fail(401, 'unauthenticated', 'Entre com sua conta para usar o modo online.');
  const s = await env.DB.prepare(`SELECT s.id, s.account_id, s.access_expires, s.revoked_at, s.last_seen_at, a.status FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.access_hash = ?`)
    .bind(await sha256(token)).first();
  if (!s || s.revoked_at) fail(401, 'unauthenticated', 'Sua sessão terminou. Entre de novo.');
  if (s.access_expires < now()) fail(401, 'token_expired', 'Renove a sessão.');
  if (s.status !== 'active') fail(403, 'account_' + s.status, 'Conta indisponível.');
  if (now() - s.last_seen_at > 5 * 60_000) await env.DB.prepare('UPDATE sessions SET last_seen_at = ? WHERE id = ?').bind(now(), s.id).run();
  return { accountId: s.account_id, sessionId: s.id };
}

export async function logout(env, auth) {
  await env.DB.prepare("UPDATE sessions SET revoked_at = ?, revoke_reason = 'logout' WHERE id = ? AND revoked_at IS NULL").bind(now(), auth.sessionId).run();
  await audit(env, auth.accountId, 'logout', { session: auth.sessionId });
  return { ok: true };
}

export async function devices(env, auth) {
  const { results } = await env.DB.prepare('SELECT id, device_name, platform, created_at, last_seen_at FROM sessions WHERE account_id = ? AND revoked_at IS NULL AND refresh_expires > ? ORDER BY last_seen_at DESC')
    .bind(auth.accountId, now()).all();
  return { devices: results.map(r => ({ id: r.id, name: r.device_name, platform: r.platform, createdAt: r.created_at, lastSeenAt: r.last_seen_at, current: r.id === auth.sessionId })) };
}

export async function revokeDevice(env, auth, id) {
  const done = await env.DB.prepare("UPDATE sessions SET revoked_at = ?, revoke_reason = 'revoked' WHERE id = ? AND account_id = ? AND revoked_at IS NULL").bind(now(), id, auth.accountId).run();
  if (!done.meta.changes) fail(404, 'device_not_found', 'Aparelho não encontrado.');
  await audit(env, auth.accountId, 'revoke_device', { session: id });
  return { ok: true };
}
