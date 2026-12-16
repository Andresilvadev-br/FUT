// Save na nuvem (Fase 02). O jogo envia a carreira em JSON comprimido (gzip); o servidor descomprime com limite,
// confere com o MESMO validador de saves do jogo e só então guarda. Cada envio informa a versão em que se baseou:
// se outro aparelho enviou antes, o servidor recusa (409) e o jogo pergunta ao jogador qual manter.
import { fail, now, audit, rateLimit, sha256 } from './http.js';
import { V2Saves } from './saves.generated.js';

export const LIMITS = { slots: 10, compressed: 40 * 1024 * 1024, raw: 200 * 1024 * 1024 };
const SLOT = /^[A-Za-z0-9_-]{6,64}$/;
const slotOf = raw => SLOT.test(raw) ? raw : fail(400, 'bad_slot', 'Identificador de save inválido.');
const keyOf = (accountId, slot, version) => `saves/${accountId}/${slot}/v${version}.json.gz`;
const meta = r => ({ slot: r.slot, label: r.label, year: r.year, week: r.week, coaches: r.coaches, version: r.version, size: r.size, rawSize: r.raw_size, sha256: r.sha256, device: r.device_name, platform: r.platform, updatedAt: r.updated_at });

async function readLimited(stream, limit, code, message) {
  const reader = stream.getReader(), chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) { await reader.cancel(); fail(413, code, message); }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) { out.set(c, at); at += c.byteLength; }
  return out;
}

// Resumo mostrado na lista: o clube do primeiro treinador e a data da carreira.
function summary(state) {
  const coach = state.coaches?.[0], club = coach && state.clubs?.[coach.clubId];
  const names = (state.coaches || []).map(c => state.clubs?.[c.clubId]?.name).filter(Boolean);
  const label = names.length > 1 ? names.slice(0, 3).join(' · ') + (names.length > 3 ? ' +' + (names.length - 3) : '') : (club?.name || 'Carreira');
  return { label: label.slice(0, 80), year: state.year, week: state.week, coaches: (state.coaches || []).length };
}

export async function listSaves(env, auth) {
  const { results } = await env.DB.prepare('SELECT * FROM cloud_saves WHERE account_id = ? ORDER BY updated_at DESC').bind(auth.accountId).all();
  return { saves: results.map(meta), limits: { slots: LIMITS.slots, bytes: LIMITS.compressed } };
}

export async function uploadSave(req, env, auth, rawSlot) {
  const slot = slotOf(rawSlot);
  await rateLimit(env, 'save-up:' + auth.accountId, 30, 60 * 60_000);
  const base = Number(req.headers.get('X-Save-Base-Version') ?? NaN);
  if (!Number.isSafeInteger(base) || base < 0) fail(400, 'base_version_required', 'Informe a versão em que este envio se baseia.');
  const declared = Number(req.headers.get('Content-Length') || 0);
  if (declared > LIMITS.compressed) fail(413, 'save_too_large', 'Este save passa do limite da nuvem.');
  if (!req.body) fail(400, 'empty', 'Envie o save.');
  const packed = await readLimited(req.body, LIMITS.compressed, 'save_too_large', 'Este save passa do limite da nuvem.');
  if (packed[0] !== 0x1f || packed[1] !== 0x8b) fail(415, 'gzip_required', 'O save precisa ir comprimido (gzip).');
  let state, raw;
  try {
    raw = await readLimited(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip')), LIMITS.raw, 'save_too_large', 'Este save passa do limite da nuvem.');
    state = JSON.parse(new TextDecoder().decode(raw));
  } catch (error) {
    if (error?.status) throw error;
    fail(400, 'bad_save', 'O arquivo enviado não é um save do BRASFC.');
  }
  try { V2Saves.validate(state); } catch (error) { fail(422, 'invalid_save', String(error?.message || 'Save inválido.').slice(0, 200)); }

  const session = await env.DB.prepare('SELECT device_name, platform FROM sessions WHERE id = ?').bind(auth.sessionId).first();
  const current = await env.DB.prepare('SELECT * FROM cloud_saves WHERE account_id = ? AND slot = ?').bind(auth.accountId, slot).first();
  if ((current?.version || 0) !== base) return { conflict: true, status: 409, server: current ? meta(current) : null };
  if (!current) {
    const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM cloud_saves WHERE account_id = ?').bind(auth.accountId).first();
    if (count.n >= LIMITS.slots) fail(409, 'slots_full', 'Você já tem ' + LIMITS.slots + ' carreiras na nuvem. Apague uma para enviar outra.');
  }
  const version = base + 1, info = summary(state), hash = await sha256(packed), t = now();
  await env.SAVES.put(keyOf(auth.accountId, slot, version), packed, { httpMetadata: { contentType: 'application/gzip' }, customMetadata: { sha256: hash } });
  // Grava o índice só se ninguém passou na frente entre a leitura e agora (envio simultâneo de dois aparelhos).
  const write = current
    ? await env.DB.prepare(`UPDATE cloud_saves SET label = ?, year = ?, week = ?, coaches = ?, version = ?, size = ?, raw_size = ?, sha256 = ?, device_name = ?, platform = ?, updated_at = ?
        WHERE account_id = ? AND slot = ? AND version = ?`).bind(info.label, info.year, info.week, info.coaches, version, packed.byteLength, raw.byteLength, hash, session?.device_name || '', session?.platform || '', t, auth.accountId, slot, base).run()
    : await env.DB.prepare(`INSERT INTO cloud_saves (account_id, slot, label, year, week, coaches, version, size, raw_size, sha256, device_name, platform, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`).bind(auth.accountId, slot, info.label, info.year, info.week, info.coaches, version, packed.byteLength, raw.byteLength, hash, session?.device_name || '', session?.platform || '', t).run();
  if (!write.meta.changes) {
    await env.SAVES.delete(keyOf(auth.accountId, slot, version));
    const now2 = await env.DB.prepare('SELECT * FROM cloud_saves WHERE account_id = ? AND slot = ?').bind(auth.accountId, slot).first();
    return { conflict: true, status: 409, server: now2 ? meta(now2) : null };
  }
  // Mantém a versão anterior como cópia de segurança e apaga as mais antigas.
  if (version > 2) await env.SAVES.delete(keyOf(auth.accountId, slot, version - 2));
  await audit(env, auth.accountId, 'save_upload', { slot, version, size: packed.byteLength });
  const saved = await env.DB.prepare('SELECT * FROM cloud_saves WHERE account_id = ? AND slot = ?').bind(auth.accountId, slot).first();
  return { save: meta(saved) };
}

export async function downloadSave(env, auth, rawSlot) {
  const slot = slotOf(rawSlot);
  const row = await env.DB.prepare('SELECT * FROM cloud_saves WHERE account_id = ? AND slot = ?').bind(auth.accountId, slot).first();
  if (!row) fail(404, 'save_not_found', 'Save não encontrado na nuvem.');
  const obj = await env.SAVES.get(keyOf(auth.accountId, slot, row.version));
  if (!obj) fail(404, 'save_not_found', 'Save não encontrado na nuvem.');
  return new Response(obj.body, { headers: { 'Content-Type': 'application/gzip', 'Cache-Control': 'no-store', 'X-Save-Version': String(row.version), 'X-Save-Sha256': row.sha256, 'Access-Control-Expose-Headers': 'X-Save-Version, X-Save-Sha256' } });
}

export async function deleteSave(req, env, auth, rawSlot) {
  const slot = slotOf(rawSlot);
  const version = Number(new URL(req.url).searchParams.get('version'));
  const row = await env.DB.prepare('SELECT version FROM cloud_saves WHERE account_id = ? AND slot = ?').bind(auth.accountId, slot).first();
  if (!row) fail(404, 'save_not_found', 'Save não encontrado na nuvem.');
  if (row.version !== version) fail(409, 'save_changed', 'Este save mudou em outro aparelho. Atualize a lista antes de apagar.');
  const done = await env.DB.prepare('DELETE FROM cloud_saves WHERE account_id = ? AND slot = ? AND version = ?').bind(auth.accountId, slot, version).run();
  if (!done.meta.changes) fail(409, 'save_changed', 'Este save mudou em outro aparelho. Atualize a lista antes de apagar.');
  await env.SAVES.delete([keyOf(auth.accountId, slot, version), keyOf(auth.accountId, slot, version - 1)]);
  await audit(env, auth.accountId, 'save_delete', { slot });
  return { ok: true };
}

// Exclusão da conta: apaga todos os arquivos de save dela.
export async function purgeSaves(env, accountId) {
  let cursor;
  do {
    const page = await env.SAVES.list({ prefix: `saves/${accountId}/`, cursor });
    if (page.objects.length) await env.SAVES.delete(page.objects.map(o => o.key));
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  await env.DB.prepare('DELETE FROM cloud_saves WHERE account_id = ?').bind(accountId).run();
}
