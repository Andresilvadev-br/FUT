// Utilidades HTTP do servidor: respostas JSON, erros com código estável, CORS e identificadores aleatórios.

export class ApiError extends Error {
  constructor(status, code, message) { super(message || code); this.status = status; this.code = code; }
}
export const fail = (status, code, message) => { throw new ApiError(status, code, message); };

export function cors(req, env) {
  // A API usa token no cabeçalho Authorization (nunca cookie): sem credencial automática, outra origem não age em nome
  // do jogador. Mesmo assim só respondemos às origens do jogo (site, APK e o exe do Windows abrem a página local).
  const origin = req.headers.get('Origin');
  const allowed = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  const ok = origin && (allowed.includes('*') || allowed.includes(origin));
  return ok ? {
    'Access-Control-Allow-Origin': origin, 'Vary': 'Origin',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, Idempotency-Key, X-Save-Base-Version', 'Access-Control-Expose-Headers': 'X-Save-Version, X-Save-Sha256, X-Career-Version, X-Coach-Index, X-Engine',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS', 'Access-Control-Max-Age': '600',
  } : {};
}

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers } });
}

export async function body(req, limit = 64 * 1024) {
  const type = req.headers.get('Content-Type') || '';
  if (!type.startsWith('application/json')) fail(415, 'json_required', 'Envie JSON.');
  const text = await req.text();
  if (text.length > limit) fail(413, 'too_large', 'Requisição grande demais.');
  try { const value = JSON.parse(text); if (!value || typeof value !== 'object' || Array.isArray(value)) throw 0; return value; }
  catch { fail(400, 'bad_json', 'JSON inválido.'); }
}

const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const randomToken = (prefix, bytes = 32) => prefix + b64url(crypto.getRandomValues(new Uint8Array(bytes)));
export const newId = prefix => randomToken(prefix, 12);
export async function sha256(text) {
  const digest = await crypto.subtle.digest('SHA-256', typeof text === 'string' ? new TextEncoder().encode(text) : text);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}
export const now = () => Date.now();
export const clientIp = req => req.headers.get('CF-Connecting-IP') || 'local';

// Limite simples por janela fixa (D1). Protege login e criação de tickets contra força bruta e spam.
export async function rateLimit(env, key, max, windowMs) {
  const t = now(), win = Math.floor(t / windowMs), bucket = key + ':' + win;
  const row = await env.DB.prepare('INSERT INTO rate_limits (bucket, count, expires) VALUES (?, 1, ?) ON CONFLICT(bucket) DO UPDATE SET count = count + 1 RETURNING count')
    .bind(bucket, (win + 1) * windowMs).first();
  if (row.count > max) fail(429, 'rate_limited', 'Muitas tentativas. Espere um pouco.');
}
export async function audit(env, accountId, event, detail) {
  await env.DB.prepare('INSERT INTO audit_log (account_id, event, detail, at) VALUES (?, ?, ?, ?)').bind(accountId, event, detail ? JSON.stringify(detail) : null, now()).run();
}
