// Perfil do treinador: nome de usuário único, nome de exibição, bio, clube favorito, nacionalidade, foto e banner.
import { fail, now, audit, sha256 } from './http.js';
import { purgeSaves } from './cloudsaves.js';

const USERNAME = /^[a-z0-9_]{3,20}$/;
const RESERVED = new Set(['admin', 'administrador', 'brasfc', 'brasfc_oficial', 'suporte', 'moderador', 'moderacao', 'sistema', 'system', 'root', 'cpu', 'servidor', 'oficial', 'staff', 'anonimo', 'null', 'undefined']);
const clean = (text, max) => String(text ?? '').normalize('NFC').replace(/[\u0000-\u001f\u007f​-‏‪-‮⁦-⁩]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);

export function normalizeUsername(raw) {
  const u = String(raw || '').trim().toLowerCase();
  if (!USERNAME.test(u)) fail(400, 'bad_username', 'Use de 3 a 20 letras minúsculas, números ou _.');
  if (RESERVED.has(u) || /^(admin|mod|brasfc)_/.test(u)) fail(400, 'reserved_username', 'Este nome de usuário é reservado.');
  return u;
}

export function cleanDisplayName(raw) {
  const name = clean(raw, 32);
  if (name.length < 2) fail(400, 'bad_display_name', 'O nome de exibição precisa de pelo menos 2 letras.');
  return name;
}

function profileFields(input, current) {
  const out = {};
  if (input.username !== undefined) out.username = normalizeUsername(input.username);
  if (input.displayName !== undefined) out.display_name = cleanDisplayName(input.displayName);
  if (input.bio !== undefined) out.bio = clean(input.bio, 280);
  if (input.favoriteClub !== undefined) {
    const v = input.favoriteClub === null ? null : String(input.favoriteClub);
    if (v !== null && !/^[a-z0-9-]{2,64}$/.test(v)) fail(400, 'bad_club', 'Clube favorito inválido.');
    out.favorite_club = v;
  }
  if (input.nationality !== undefined) {
    const v = input.nationality === null ? null : String(input.nationality).toUpperCase();
    if (v !== null && !/^[A-Z]{3}$/.test(v)) fail(400, 'bad_nationality', 'Nacionalidade inválida.');
    out.nationality = v;
  }
  if (!current && (!out.username || !out.display_name)) fail(400, 'profile_incomplete', 'Escolha o nome de usuário e o nome de exibição.');
  return out;
}

export function publicProfile(row, env) {
  if (!row) return null;
  const media = key => key ? new URL('/v1/media/' + key, env.PUBLIC_URL || 'http://localhost').toString() : null;
  return { username: row.username, displayName: row.display_name, bio: row.bio, favoriteClub: row.favorite_club, nationality: row.nationality, avatarUrl: media(row.avatar_key), bannerUrl: media(row.banner_key), since: row.created_at };
}

export async function me(env, auth) {
  const row = await env.DB.prepare('SELECT * FROM profiles WHERE account_id = ?').bind(auth.accountId).first();
  return { accountId: auth.accountId, profile: publicProfile(row, env), needsProfile: !row };
}

export async function saveProfile(env, auth, input) {
  const current = await env.DB.prepare('SELECT * FROM profiles WHERE account_id = ?').bind(auth.accountId).first();
  const f = profileFields(input, current), t = now();
  try {
    if (!current) {
      await env.DB.prepare('INSERT INTO profiles (account_id, username, display_name, bio, favorite_club, nationality, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .bind(auth.accountId, f.username, f.display_name, f.bio ?? '', f.favorite_club ?? null, f.nationality ?? null, t, t).run();
    } else if (Object.keys(f).length) {
      const keys = Object.keys(f);
      await env.DB.prepare('UPDATE profiles SET ' + keys.map(k => k + ' = ?').join(', ') + ', updated_at = ? WHERE account_id = ?').bind(...keys.map(k => f[k]), t, auth.accountId).run();
    }
  } catch (error) {
    if (/UNIQUE/.test(String(error?.message))) fail(409, 'username_taken', 'Este nome de usuário já está em uso.');
    throw error;
  }
  await audit(env, auth.accountId, current ? 'profile_update' : 'profile_create', { fields: Object.keys(f) });
  return me(env, auth);
}

export async function usernameAvailable(env, raw) {
  const u = normalizeUsername(raw);
  const row = await env.DB.prepare('SELECT 1 FROM profiles WHERE username = ?').bind(u).first();
  return { username: u, available: !row };
}

export async function profileByUsername(env, raw) {
  const row = await env.DB.prepare("SELECT p.* FROM profiles p JOIN accounts a ON a.id = p.account_id WHERE p.username = ? AND a.status = 'active'").bind(String(raw).toLowerCase()).first();
  if (!row) fail(404, 'profile_not_found', 'Treinador não encontrado.');
  return { profile: publicProfile(row, env) };
}

// ---------- foto e banner ----------
// Só PNG, JPEG ou WebP, conferidos pelos bytes (não pelo nome nem pelo tipo informado), com tamanho e dimensões limitados.
const MEDIA = { avatar: { bytes: 512 * 1024, maxSide: 1024 }, banner: { bytes: 1536 * 1024, maxSide: 2400 } };
function imageInfo(bytes) {
  const u = bytes, be16 = i => (u[i] << 8) | u[i + 1], be32 = i => ((u[i] << 24) | (u[i + 1] << 16) | (u[i + 2] << 8) | u[i + 3]) >>> 0, le16 = i => u[i] | (u[i + 1] << 8), le24 = i => u[i] | (u[i + 1] << 8) | (u[i + 2] << 16);
  if (u.length > 24 && u[0] === 0x89 && u[1] === 0x50 && u[2] === 0x4e && u[3] === 0x47) return { type: 'image/png', ext: 'png', w: be32(16), h: be32(20) };
  if (u.length > 4 && u[0] === 0xff && u[1] === 0xd8) {
    for (let i = 2; i + 9 < u.length;) {
      if (u[i] !== 0xff) return null;
      const marker = u[i + 1], len = be16(i + 2);
      if ((marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7) || (marker >= 0xc9 && marker <= 0xcb) || (marker >= 0xcd && marker <= 0xcf)) return { type: 'image/jpeg', ext: 'jpg', w: be16(i + 7), h: be16(i + 5) };
      i += 2 + len;
    }
    return null;
  }
  if (u.length > 30 && String.fromCharCode(...u.slice(0, 4)) === 'RIFF' && String.fromCharCode(...u.slice(8, 12)) === 'WEBP') {
    const kind = String.fromCharCode(...u.slice(12, 16));
    if (kind === 'VP8X') return { type: 'image/webp', ext: 'webp', w: le24(24) + 1, h: le24(27) + 1 };
    if (kind === 'VP8 ') return { type: 'image/webp', ext: 'webp', w: le16(26) & 0x3fff, h: le16(28) & 0x3fff };
    if (kind === 'VP8L') { const b = u[21] | (u[22] << 8) | (u[23] << 16) | (u[24] << 24); return { type: 'image/webp', ext: 'webp', w: (b & 0x3fff) + 1, h: ((b >> 14) & 0x3fff) + 1 }; }
  }
  return null;
}

export async function uploadMedia(req, env, auth, kind) {
  const rule = MEDIA[kind] || fail(404, 'not_found', 'Não encontrado.');
  const profile = await env.DB.prepare('SELECT avatar_key, banner_key FROM profiles WHERE account_id = ?').bind(auth.accountId).first();
  if (!profile) fail(409, 'profile_required', 'Crie o perfil primeiro.');
  const declared = Number(req.headers.get('Content-Length') || 0);
  if (declared > rule.bytes) fail(413, 'too_large', 'Imagem grande demais.');
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.length > rule.bytes) fail(413, 'too_large', 'Imagem grande demais.');
  const info = imageInfo(bytes);
  if (!info) fail(415, 'bad_image', 'Envie uma imagem PNG, JPEG ou WebP.');
  if (!info.w || !info.h || info.w > rule.maxSide || info.h > rule.maxSide) fail(400, 'bad_dimensions', 'Dimensões da imagem fora do limite.');
  const key = 'perfis/' + auth.accountId + '/' + kind + '-' + (await sha256(bytes)).slice(0, 24) + '.' + info.ext;
  await env.MEDIA.put(key, bytes, { httpMetadata: { contentType: info.type, cacheControl: 'public, max-age=31536000, immutable' } });
  const column = kind === 'avatar' ? 'avatar_key' : 'banner_key', old = profile[column];
  await env.DB.prepare('UPDATE profiles SET ' + column + ' = ?, updated_at = ? WHERE account_id = ?').bind(key, now(), auth.accountId).run();
  if (old && old !== key) await env.MEDIA.delete(old);
  return me(env, auth);
}

export async function serveMedia(env, key) {
  if (!/^perfis\/acc_[A-Za-z0-9_-]+\/(avatar|banner)-[a-f0-9]{24}\.(png|jpg|webp)$/.test(key)) fail(404, 'not_found', 'Não encontrado.');
  const obj = await env.MEDIA.get(key);
  if (!obj) fail(404, 'not_found', 'Não encontrado.');
  return new Response(obj.body, { headers: { 'Content-Type': obj.httpMetadata?.contentType || 'application/octet-stream', 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'" } });
}

// Exclusão de conta (LGPD e política do Google): perfil, imagens e sessões somem; a conta fica marcada como excluída
// para o mesmo Google não recriar por engano um perfil com histórico de outra pessoa.
export async function deleteAccount(env, auth) {
  const profile = await env.DB.prepare('SELECT avatar_key, banner_key FROM profiles WHERE account_id = ?').bind(auth.accountId).first();
  for (const key of [profile?.avatar_key, profile?.banner_key]) if (key) await env.MEDIA.delete(key);
  await purgeSaves(env, auth.accountId);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM profiles WHERE account_id = ?').bind(auth.accountId),
    env.DB.prepare("UPDATE sessions SET revoked_at = ?, revoke_reason = 'account_deleted' WHERE account_id = ? AND revoked_at IS NULL").bind(now(), auth.accountId),
    env.DB.prepare("UPDATE accounts SET status = 'deleted', email = NULL, password_hash = NULL, password_salt = NULL, recovery_hash = NULL WHERE id = ?").bind(auth.accountId),
  ]);
  await audit(env, auth.accountId, 'account_deleted');
  return { ok: true };
}
