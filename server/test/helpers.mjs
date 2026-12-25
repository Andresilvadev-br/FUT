// Ambiente de teste: o Worker real roda no workerd (Miniflare), com D1 e R2 locais em memória. O Google é simulado só na
// borda: as chaves públicas (JWKS) são de um par RSA gerado aqui, e os ID tokens são assinados com ele, exatamente no
// formato do Google. Nada do servidor é trocado por dublê.
import { Miniflare } from 'miniflare';
import { readFileSync, readdirSync } from 'node:fs';
import { generateKeyPairSync, createSign } from 'node:crypto';
import { execFileSync } from 'node:child_process';

const here = new URL('..', import.meta.url).pathname;
export const CLIENT_ID = 'teste-web.apps.googleusercontent.com';
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const KID = 'kid-teste-1';
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: KID, alg: 'RS256', use: 'sig' };
export const counters = { jwks: 0 };

const b64 = v => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url');
export function googleToken(claims = {}, { kid = KID, key = privateKey } = {}) {
  const t = Math.floor(Date.now() / 1000);
  const payload = { iss: 'https://accounts.google.com', aud: CLIENT_ID, sub: '100000000000000000001', email: 'jogador@example.com', email_verified: true, iat: t, exp: t + 3600, ...claims };
  const head = b64({ alg: 'RS256', kid, typ: 'JWT' }) + '.' + b64(payload);
  return head + '.' + createSign('RSA-SHA256').update(head).sign(key).toString('base64url');
}
export const otherKey = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;

execFileSync(process.execPath, [here + 'scripts/bundle-engine.mjs']);
import { createRequire } from 'node:module';
const requireCjs = createRequire(import.meta.url);
requireCjs('../../src/motor-brasfc.js'); requireCjs('../../src/engine.js');
export const V2test = globalThis.V2;

export async function start(extra = {}, { migrate = true, ...options } = {}) {
  const mf = new Miniflare({
    ...options,
    modules: true, modulesRules: [{ type: 'ESModule', include: ['**/*.js'] }], modulesRoot: here, scriptPath: here + 'src/index.js', compatibilityDate: '2025-09-01',
    d1Databases: ['DB'], r2Buckets: ['MEDIA', 'SAVES'], durableObjects: { CAREERS: 'CareerRoom' },
    bindings: { GOOGLE_CLIENT_IDS: CLIENT_ID + ',outro-android.apps.googleusercontent.com', GOOGLE_CLIENT_ID_WEB: CLIENT_ID, ALLOWED_ORIGINS: 'https://jogo.example', PUBLIC_URL: 'https://api.example', ...extra },
    outboundService: req => {
      if (new URL(req.url).href === 'https://www.googleapis.com/oauth2/v3/certs') { counters.jwks++; return new Response(JSON.stringify({ keys: [jwk] }), { headers: { 'Cache-Control': 'public, max-age=3600', 'Content-Type': 'application/json' } }); }
      return new Response('bloqueado no teste', { status: 599 });
    },
  });
  const db = await mf.getD1Database('DB');
  if (migrate) for (const f of readdirSync(here + 'migrations').sort()) {
    const sql = readFileSync(here + 'migrations/' + f, 'utf8').replace(/--[^\n]*/g, '');
    for (const stmt of sql.split(';').map(s => s.trim()).filter(Boolean)) await db.prepare(stmt).run();
  }
  const call = async (method, path, { body, token, headers = {}, ip = '10.0.0.1', raw, binary } = {}) => {
    const h = { 'CF-Connecting-IP': ip, ...headers };
    if (token) h.Authorization = 'Bearer ' + token;
    if (body !== undefined && !raw) h['Content-Type'] = 'application/json';
    const res = await mf.dispatchFetch('https://api.example' + path, { method, headers: h, body: raw ?? (body === undefined ? undefined : JSON.stringify(body)) });
    const type = res.headers.get('Content-Type') || '';
    return { status: res.status, headers: res.headers, data: type.includes('json') ? await res.json() : binary ? Buffer.from(await res.arrayBuffer()) : await res.text() };
  };
  // Banco online de teste: as partes geradas do banco fictício que vem no jogo (mesmo formato do banco publicado).
  const seedCatalog = async () => {
    const { buildParts, gz } = await import('../scripts/build-catalog.mjs');
    const { base, perCountry, manifest } = buildParts(V2test.defaultCatalog());
    const bucket = await mf.getR2Bucket('SAVES');
    await bucket.put(`catalogo/${manifest.version}/base.json.gz`, gz(base));
    for (const [code, clubs] of Object.entries(perCountry)) await bucket.put(`catalogo/${manifest.version}/pais-${code}.json.gz`, gz(clubs));
    await bucket.put('catalogo/manifest-atual.json', JSON.stringify(manifest));
    return manifest;
  };
  return { mf, db, call, seedCatalog };
}

export async function login(call, claims = {}, device = { platform: 'web', name: 'Teste' }) {
  const r = await call('POST', '/v1/auth/google', { body: { idToken: googleToken(claims), device } });
  if (r.status !== 200) throw Error(JSON.stringify(r.data));
  return r.data;
}
