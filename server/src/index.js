// BRASFC World Online · API (Cloudflare Worker). Fase 01: contas Google, sessões por aparelho e perfis.
import { ApiError, cors, json, body, fail } from './http.js';
import * as auth from './auth.js';
import * as profiles from './profiles.js';
import { loginPage } from './login-page.js';
import * as password from './password.js';
import * as cloud from './cloudsaves.js';

const routes = [
  ['GET', /^\/v1\/health$/, async (req, env) => json({ ok: true, service: 'brasfc-world', time: Date.now() })],
  ['POST', /^\/v1\/auth\/register$/, async (req, env) => json(await password.register(req, env, await body(req, 8 * 1024)), 201)],
  ['POST', /^\/v1\/auth\/login$/, async (req, env) => json(await password.login(req, env, await body(req, 8 * 1024)))],
  ['POST', /^\/v1\/auth\/recover$/, async (req, env) => json(await password.recover(req, env, await body(req, 8 * 1024)))],
  ['PUT', /^\/v1\/me\/password$/, async (req, env) => json(await password.changePassword(env, await auth.authenticate(req, env), await body(req, 8 * 1024)))],
  ['POST', /^\/v1\/me\/recovery-code$/, async (req, env) => json(await password.newRecoveryCode(env, await auth.authenticate(req, env), await body(req, 8 * 1024)))],
  ['GET', /^\/v1\/auth\/methods$/, async (req, env) => json({ password: true, google: !!(env.GOOGLE_CLIENT_IDS || '').trim() })],
  ['POST', /^\/v1\/auth\/google$/, async (req, env) => json(await auth.loginWithGoogle(req, env, await body(req)))],
  ['POST', /^\/v1\/auth\/link$/, async (req, env) => json(await auth.createTicket(req, env, await body(req)), 201)],
  ['POST', /^\/v1\/auth\/link\/complete$/, async (req, env) => json(await auth.completeTicket(req, env, await body(req)))],
  ['POST', /^\/v1\/auth\/link\/claim$/, async (req, env) => json(await auth.claimTicket(req, env, await body(req)))],
  ['POST', /^\/v1\/auth\/refresh$/, async (req, env) => json(await auth.refresh(req, env, await body(req)))],
  ['POST', /^\/v1\/auth\/logout$/, async (req, env) => json(await auth.logout(env, await auth.authenticate(req, env)))],
  ['GET', /^\/v1\/auth\/devices$/, async (req, env) => json(await auth.devices(env, await auth.authenticate(req, env)))],
  ['DELETE', /^\/v1\/auth\/devices\/(ses_[A-Za-z0-9_-]+)$/, async (req, env, m) => json(await auth.revokeDevice(env, await auth.authenticate(req, env), m[1]))],
  ['GET', /^\/v1\/me$/, async (req, env) => json(await profiles.me(env, await auth.authenticate(req, env)))],
  ['PUT', /^\/v1\/me\/profile$/, async (req, env) => json(await profiles.saveProfile(env, await auth.authenticate(req, env), await body(req, 8 * 1024)))],
  ['PUT', /^\/v1\/me\/(avatar|banner)$/, async (req, env, m) => json(await profiles.uploadMedia(req, env, await auth.authenticate(req, env), m[1]))],
  ['DELETE', /^\/v1\/me$/, async (req, env) => json(await profiles.deleteAccount(env, await auth.authenticate(req, env)))],
  ['GET', /^\/v1\/usernames\/([^/]+)$/, async (req, env, m) => json(await profiles.usernameAvailable(env, decodeURIComponent(m[1])))],
  ['GET', /^\/v1\/profiles\/([a-z0-9_]{1,20})$/, async (req, env, m) => json(await profiles.profileByUsername(env, m[1]))],
  ['GET', /^\/v1\/media\/(.+)$/, async (req, env, m) => profiles.serveMedia(env, decodeURIComponent(m[1]))],
  ['GET', /^\/v1\/saves$/, async (req, env) => json(await cloud.listSaves(env, await auth.authenticate(req, env)))],
  ['PUT', /^\/v1\/saves\/([^/]+)$/, async (req, env, m) => { const r = await cloud.uploadSave(req, env, await auth.authenticate(req, env), m[1]); return r.conflict ? json({ error: 'save_conflict', message: 'Este save foi atualizado em outro aparelho.', server: r.server }, 409) : json(r); }],
  ['GET', /^\/v1\/saves\/([^/]+)$/, async (req, env, m) => cloud.downloadSave(env, await auth.authenticate(req, env), m[1])],
  ['DELETE', /^\/v1\/saves\/([^/]+)$/, async (req, env, m) => json(await cloud.deleteSave(req, env, await auth.authenticate(req, env), m[1]))],
  ['GET', /^\/entrar$/, async (req, env) => loginPage(req, env)],
];

export async function handle(req, env) {
  const url = new URL(req.url), headers = cors(req, env);
  if (req.method === 'OPTIONS') return new Response(null, { status: headers['Access-Control-Allow-Origin'] ? 204 : 403, headers });
  let res;
  try {
    let matchedPath = false;
    for (const [method, pattern, fn] of routes) {
      const m = url.pathname.match(pattern);
      if (!m) continue;
      matchedPath = true;
      if (method === req.method || (method === 'GET' && req.method === 'HEAD')) { res = await fn(req, env, m); break; }
    }
    if (!res) fail(matchedPath ? 405 : 404, matchedPath ? 'method_not_allowed' : 'not_found', 'Não encontrado.');
  } catch (error) {
    if (error instanceof ApiError) res = json({ error: error.code, message: error.message }, error.status);
    else { console.error(error?.stack || error); res = json({ error: 'internal', message: 'Erro no servidor. Tente de novo.' }, 500); }
  }
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(headers)) out.headers.set(k, v);
  out.headers.set('X-Content-Type-Options', 'nosniff');
  if (!out.headers.has('Referrer-Policy')) out.headers.set('Referrer-Policy', 'no-referrer');
  return out;
}

export default {
  fetch: handle,
  // Limpeza diária: tickets e limites vencidos, sessões encerradas há mais de 30 dias.
  async scheduled(event, env) {
    const t = Date.now();
    await env.DB.batch([
      env.DB.prepare('DELETE FROM rate_limits WHERE expires < ?').bind(t),
      env.DB.prepare('DELETE FROM login_tickets WHERE expires_at < ?').bind(t - 86_400_000),
      env.DB.prepare('DELETE FROM sessions WHERE (revoked_at IS NOT NULL AND revoked_at < ?) OR refresh_expires < ?').bind(t - 30 * 86_400_000, t - 30 * 86_400_000),
    ]);
  },
};
