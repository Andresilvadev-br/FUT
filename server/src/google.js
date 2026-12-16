// Verificação do ID token do Google (OpenID Connect) sem bibliotecas: assinatura RS256 com as chaves públicas do Google,
// emissor, público (os client IDs do BRASFC), validade. A identidade usada é o `sub`, que nunca muda para a conta.
import { fail } from './http.js';

const JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com']);
let cache = { keys: null, until: 0 };

const decode = part => JSON.parse(new TextDecoder().decode(b64(part)));
function b64(part) {
  const s = part.replace(/-/g, '+').replace(/_/g, '/'), pad = s + '='.repeat((4 - s.length % 4) % 4);
  return Uint8Array.from(atob(pad), c => c.charCodeAt(0));
}

async function keys(force = false) {
  if (!force && cache.keys && Date.now() < cache.until) return cache.keys;
  const res = await fetch(JWKS_URL);
  if (!res.ok) fail(503, 'google_unavailable', 'Não foi possível falar com o Google agora.');
  const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get('Cache-Control') || '')?.[1] || 3600);
  const { keys: list } = await res.json();
  cache = { keys: new Map(list.map(k => [k.kid, k])), until: Date.now() + Math.min(maxAge, 86400) * 1000 };
  return cache.keys;
}

export async function verifyGoogleIdToken(token, env) {
  if (typeof token !== 'string' || token.length > 4096) fail(400, 'bad_token', 'Token do Google inválido.');
  const parts = token.split('.');
  if (parts.length !== 3) fail(401, 'bad_token', 'Token do Google inválido.');
  let header, claims;
  try { header = decode(parts[0]); claims = decode(parts[1]); } catch { fail(401, 'bad_token', 'Token do Google inválido.'); }
  if (header.alg !== 'RS256' || !header.kid) fail(401, 'bad_token', 'Token do Google inválido.');
  let jwk = (await keys()).get(header.kid);
  if (!jwk) jwk = (await keys(true)).get(header.kid); // o Google troca as chaves de tempos em tempos
  if (!jwk) fail(401, 'bad_token', 'Token do Google inválido.');
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64(parts[2]), new TextEncoder().encode(parts[0] + '.' + parts[1]));
  if (!ok) fail(401, 'bad_token', 'Token do Google inválido.');
  const audiences = (env.GOOGLE_CLIENT_IDS || '').split(',').map(s => s.trim()).filter(Boolean);
  const t = Date.now() / 1000;
  if (!ISSUERS.has(claims.iss)) fail(401, 'bad_token', 'Token do Google inválido.');
  if (!audiences.includes(claims.aud)) fail(401, 'bad_audience', 'Este login não é do BRASFC.');
  if (typeof claims.exp !== 'number' || claims.exp < t - 60) fail(401, 'expired_token', 'O login expirou. Tente de novo.');
  if (typeof claims.iat === 'number' && claims.iat > t + 300) fail(401, 'bad_token', 'Token do Google inválido.');
  if (typeof claims.sub !== 'string' || !/^\d{5,64}$/.test(claims.sub)) fail(401, 'bad_token', 'Token do Google inválido.');
  return { sub: claims.sub, email: claims.email_verified ? claims.email || null : null, name: claims.name || '', picture: claims.picture || '' };
}

export const _resetGoogleKeys = () => { cache = { keys: null, until: 0 }; };
