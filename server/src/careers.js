// Lobby das carreiras online (Fase 03): criar, convidar, entrar, escolher clube e começar. Depois do início, cada
// carreira é um Durable Object (CareerRoom) que guarda o jogo e roda as rodadas; aqui o Worker só confere quem pode.
import { fail, newId, now, rateLimit, clientIp, audit } from './http.js';
import { readGz, catalogKey } from './catalog.js';

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const inviteCode = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
const MODES = ['classico', 'agendado'];
import { makeSchedule, halfSeconds } from './schedule.js';
export { ROUNDS_PER_DAY } from './schedule.js';

let manifestCache = null, manifestAt = 0;
export async function manifest(env) {
  if (manifestCache && now() - manifestAt < 300_000) return manifestCache;
  const obj = await env.SAVES.get('catalogo/manifest-atual.json');
  if (!obj) fail(503, 'catalog_missing', 'O banco de times online ainda não foi publicado.');
  manifestCache = await obj.json(); manifestAt = now();
  return manifestCache;
}
const clubCache = new Map();
async function countryClubs(env, version, code) {
  const key = version + ':' + code;
  if (!clubCache.has(key)) {
    const list = await readGz(env.SAVES, catalogKey(version, 'pais-' + code));
    if (!list) fail(400, 'bad_country', 'País fora do banco online.');
    const clubs = Object.values(list).filter(c => !c.guest).map(c => {
      const ratings = {};
      for (const [sector, count] of [['ATA', 2], ['MEI', 4], ['DEF', 4]]) {
        const values = (c.players || []).filter(p => p.position === sector && Number.isFinite(p.skill)).map(p => p.skill).sort((a,b) => b-a).slice(0,count);
        if (values.length) ratings[sector] = Math.round(values.reduce((sum,value) => sum + value,0) / values.length);
      }
      return { id: c.id, name: c.name, division: c.division, strength: c.strength, ratings, state: c.state || null, color: /^#[0-9a-f]{6}$/i.test(c.color || '') ? c.color : null };
    });
    if (clubCache.size > 12) clubCache.delete(clubCache.keys().next().value);
    clubCache.set(key, clubs);
  }
  return clubCache.get(key);
}
const cleanName = (value, fallback) => {
  const text = String(value ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 32);
  return text || fallback;
};
async function usernameOf(env, accountId) {
  const row = await env.DB.prepare('SELECT username, display_name FROM profiles WHERE account_id = ?').bind(accountId).first();
  return row || { username: '', display_name: 'Treinador' };
}
async function careerRow(env, id) {
  const row = await env.DB.prepare('SELECT * FROM online_careers WHERE id = ?').bind(id).first();
  if (!row) fail(404, 'career_not_found', 'Carreira não encontrada.');
  return row;
}
async function members(env, id) {
  const { results } = await env.DB.prepare('SELECT m.account_id, m.coach_name, m.club_id, m.joined_at, p.username FROM career_members m LEFT JOIN profiles p ON p.account_id = m.account_id WHERE m.career_id = ? ORDER BY m.joined_at').bind(id).all();
  return results;
}
function view(row, list, accountId) {
  return {
    id: row.id, name: row.name, status: row.status, mode: row.mode, schedule: row.schedule ? JSON.parse(row.schedule) : null,
    countries: JSON.parse(row.countries), maxCoaches: row.max_coaches, catalogVersion: row.catalog_version,
    halfSeconds: JSON.parse(row.schedule || '{}')?.halfSeconds || 30, owner: row.owner_id === accountId, inviteCode: list.some(m => m.account_id === accountId) ? row.invite_code : undefined,
    createdAt: row.created_at, startedAt: row.started_at,
    coaches: list.map(m => ({ name: m.coach_name, username: m.username || '', clubId: m.club_id, owner: m.account_id === row.owner_id, me: m.account_id === accountId })),
  };
}
export async function requireMember(env, id, accountId) {
  const row = await env.DB.prepare('SELECT c.*, EXISTS (SELECT 1 FROM career_members m WHERE m.career_id = c.id AND m.account_id = ?) AS is_member FROM online_careers c WHERE c.id = ?').bind(accountId,id).first();
  if (!row) fail(404, 'career_not_found', 'Carreira não encontrada.');
  if (!row.is_member) fail(403, 'not_member', 'Você não está nesta carreira.');
  return row;
}

export async function catalogInfo(env) { return manifest(env); }
export async function clubs(env, auth, id, code) {
  const row = await requireMember(env, id, auth.accountId);
  if (!JSON.parse(row.countries).includes(code)) fail(400, 'bad_country', 'Este país não está na carreira.');
  return { country: code, clubs: await countryClubs(env, row.catalog_version, code) };
}

// Só os escudos de um país (≈7 KB cada): a sala de espera, a lista de ligas e a entrada na liga mostram os escudos
// sem esperar o pacote completo de imagens da carreira (escudos + uniformes, vários MB).
const crestCache = new Map();
export async function crests(env, auth, id, code) {
  const row = await requireMember(env, id, auth.accountId);
  if (!JSON.parse(row.countries).includes(code)) fail(400, 'bad_country', 'Este país não está na carreira.');
  const key = row.catalog_version + ':' + code;
  if (!crestCache.has(key)) {
    const list = await readGz(env.SAVES, catalogKey(row.catalog_version, 'pais-' + code));
    if (!list) fail(400, 'bad_country', 'País fora do banco online.');
    const map = {};
    for (const club of Object.values(list)) if (typeof club.crest === 'string' && club.crest.startsWith('data:image/')) map[club.id] = club.crest;
    const packed = await new Response(new Blob([JSON.stringify(map)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
    if (crestCache.size > 8) crestCache.delete(crestCache.keys().next().value);
    crestCache.set(key, packed);
  }
  return new Response(crestCache.get(key), { headers: { 'Content-Type': 'application/gzip', 'Cache-Control': 'private, max-age=86400' } });
}

export async function create(req, env, auth, input) {
  await rateLimit(env, 'career-create:' + auth.accountId, 10, 86_400_000);
  const info = await manifest(env);
  const codes = new Set(info.countries.map(c => c.code));
  const countries = [...new Set(Array.isArray(input.countries) ? input.countries : [])];
  if (!countries.length || countries.length > 8 || !countries.every(c => codes.has(c))) fail(400, 'bad_countries', 'Escolha de 1 a 8 países do banco.');
  const mode = MODES.includes(input.mode) ? input.mode : fail(400, 'bad_mode', 'Modo inválido.');
  let schedule;
  try { schedule = mode === 'agendado' ? makeSchedule(input) : { halfSeconds: halfSeconds(input.halfSeconds) }; }
  catch (error) { fail(400, 'bad_schedule', error.message); }
  const max = Number(input.maxCoaches);
  if (!Number.isInteger(max) || max < 2 || max > 20) fail(400, 'bad_max', 'De 2 a 20 treinadores.');
  const { results } = await env.DB.prepare("SELECT COUNT(*) AS n FROM online_careers WHERE owner_id = ? AND status != 'ended'").bind(auth.accountId).all();
  if (results[0].n >= 5) fail(409, 'too_many_careers', 'Você já tem 5 carreiras online abertas.');
  const id = newId('car_'), t = now(), profile = await usernameOf(env, auth.accountId);
  const seed = crypto.getRandomValues(new Uint32Array(1))[0] % 2_000_000_000;
  const name = cleanName(input.name, 'Carreira de ' + profile.display_name);
  const coachName = cleanName(input.coachName, profile.display_name);
  for (let attempt = 0; ; attempt++) {
    try {
      await env.DB.batch([
        env.DB.prepare('INSERT INTO online_careers (id, name, owner_id, status, mode, schedule, countries, max_coaches, invite_code, catalog_version, seed, created_at, updated_at) VALUES (?, ?, ?, \'lobby\', ?, ?, ?, ?, ?, ?, ?, ?, ?)')
          .bind(id, name, auth.accountId, mode, schedule && JSON.stringify(schedule), JSON.stringify(countries), max, inviteCode(), info.version, seed, t, t),
        env.DB.prepare('INSERT INTO career_members (career_id, account_id, coach_name, joined_at) VALUES (?, ?, ?, ?)').bind(id, auth.accountId, coachName, t),
      ]);
      break;
    } catch (error) { if (attempt > 3 || !/UNIQUE/.test(String(error))) throw error; }
  }
  await audit(env, auth.accountId, 'career.create', { id, mode, countries });
  return get(env, auth, id);
}
export async function list(env, auth, withCards = false) {
  const { results } = await env.DB.prepare('SELECT c.* FROM online_careers c JOIN career_members m ON m.career_id = c.id WHERE m.account_id = ? ORDER BY c.updated_at DESC LIMIT 50').bind(auth.accountId).all();
  if (!results.length) return { careers: [], serverTime: Date.now() };
  const ids = results.map(row => row.id);
  const { results: all } = await env.DB.prepare('SELECT m.career_id, m.account_id, m.coach_name, m.club_id, m.joined_at, p.username FROM career_members m LEFT JOIN profiles p ON p.account_id = m.account_id WHERE m.career_id IN (' + ids.map(() => '?').join(',') + ') ORDER BY m.joined_at').bind(...ids).all();
  const careers = results.map(row => view(row, all.filter(m => m.career_id === row.id), auth.accountId));
  if (withCards) {
    // Central Online: o cartão de cada carreira em andamento vem junto (em paralelo; uma sala lenta não trava a lista).
    const timeout = ms => new Promise(resolve => setTimeout(() => resolve(null), ms));
    await Promise.all(careers.filter(c => c.status === 'running').slice(0, 12).map(async c => {
      const stub = env.CAREERS.get(env.CAREERS.idFromName(c.id));
      const res = await Promise.race([stub.fetch('https://sala/card', { headers: { 'X-Account': auth.accountId } }).catch(() => null), timeout(4000)]);
      if (res?.ok) c.live = await res.json().catch(() => null);
    }));
  }
  return { careers, serverTime: Date.now() };
}
export async function get(env, auth, id) {
  const row = await requireMember(env, id, auth.accountId);
  const list = await members(env, id);
  const out = view(row, list, auth.accountId);
  // Quem pediu para entrar numa liga em andamento vê se o pedido ainda espera o dono.
  if (row.status === 'running' && !list.find(m => m.account_id === auth.accountId)?.club_id) {
    const stub = env.CAREERS.get(env.CAREERS.idFromName(id));
    const res = await stub.fetch('https://sala/join-status', { headers: { 'X-Account': auth.accountId } }).catch(() => null);
    out.joinRequest = res?.ok ? await res.json().catch(() => null) : null;
  }
  return out;
}
export async function join(req, env, auth, input) {
  await rateLimit(env, 'career-join:' + clientIp(req), 30, 3_600_000);
  const code = String(input.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const row = await env.DB.prepare('SELECT * FROM online_careers WHERE invite_code = ?').bind(code).first();
  if (!row) fail(404, 'bad_invite', 'Convite não encontrado. Confira o código.');
  const list = await members(env, row.id);
  if (list.some(m => m.account_id === auth.accountId)) return view(row, list, auth.accountId);
  // Carreira em andamento também recebe treinadores enquanto houver vaga: quem entra escolhe um clube livre e o assume.
  if (row.status !== 'lobby' && row.status !== 'running') fail(409, 'already_started', 'Esta carreira já terminou.');
  // Liga em andamento: quem só pediu um clube (ainda sem clube) não ocupa vaga; o dono decide ao aceitar.
  const taken = row.status === 'running' ? list.filter(m => m.club_id).length : list.length;
  if (taken >= row.max_coaches) fail(409, 'career_full', 'A carreira está cheia (' + row.max_coaches + ' treinadores).');
  const profile = await usernameOf(env, auth.accountId);
  await env.DB.batch([
    env.DB.prepare('INSERT INTO career_members (career_id, account_id, coach_name, joined_at) VALUES (?, ?, ?, ?)').bind(row.id, auth.accountId, cleanName(input.coachName, profile.display_name), now()),
    env.DB.prepare('UPDATE online_careers SET updated_at = ? WHERE id = ?').bind(now(), row.id),
  ]);
  return get(env, auth, row.id);
}
export async function pickClub(env, auth, id, input) {
  const row = await requireMember(env, id, auth.accountId);
  if (row.status === 'running') return joinRunning(env, auth, row, input);
  if (row.status !== 'lobby') fail(409, 'already_started', 'A carreira já começou: o clube muda pelo mercado de técnicos.');
  const clubId = input.clubId === null ? null : String(input.clubId || '');
  if (clubId !== null) {
    const countries = JSON.parse(row.countries);
    let found = false;
    for (const code of countries) if ((await countryClubs(env, row.catalog_version, code)).some(c => c.id === clubId)) { found = true; break; }
    if (!found) fail(400, 'bad_club', 'Clube fora dos países da carreira.');
  }
  try {
    await env.DB.prepare('UPDATE career_members SET club_id = ?, coach_name = COALESCE(?, coach_name) WHERE career_id = ? AND account_id = ?')
      .bind(clubId, input.coachName ? cleanName(input.coachName, 'Treinador') : null, id, auth.accountId).run();
  } catch (error) {
    if (/UNIQUE/.test(String(error))) fail(409, 'club_taken', 'Outro treinador já escolheu este clube.');
    throw error;
  }
  return get(env, auth, id);
}
// Quem entrou numa carreira em andamento pede um clube livre: o pedido fica na sala até o dono aceitar ou recusar
// (janela ao abrir a liga). Só depois de aceito o clube fica gravado no D1.
async function joinRunning(env, auth, row, input) {
  const list = await members(env, row.id);
  const me = list.find(m => m.account_id === auth.accountId);
  if (me?.club_id) fail(409, 'already_started', 'A carreira já começou: o clube muda pelo mercado de técnicos.');
  const clubId = String(input.clubId || '');
  let found = false;
  for (const code of JSON.parse(row.countries)) if ((await countryClubs(env, row.catalog_version, code)).some(c => c.id === clubId)) { found = true; break; }
  if (!found) fail(400, 'bad_club', 'Clube fora dos países da carreira.');
  const name = input.coachName ? cleanName(input.coachName, 'Treinador') : me.coach_name;
  const stub = env.CAREERS.get(env.CAREERS.idFromName(row.id));
  const res = await stub.fetch('https://sala/join-request', { method: 'POST', body: JSON.stringify({ accountId: auth.accountId, name, username: me.username || '', clubId }) });
  if (!res.ok) { const err = await res.json().catch(() => ({})); fail(res.status, err.error || 'join_failed', err.message || 'Não foi possível pedir o clube.'); }
  if (name !== me.coach_name) await env.DB.prepare('UPDATE career_members SET coach_name = ? WHERE career_id = ? AND account_id = ?').bind(name, row.id, auth.accountId).run();
  await audit(env, auth.accountId, 'career.join_request', { id: row.id, clubId });
  return get(env, auth, row.id);
}
// O dono aceita ou recusa o pedido. Aceito: a sala põe o treinador no clube e o D1 grava o clube. Recusado: a pessoa
// sai da lista de membros da liga (pode pedir de novo pelo convite).
export async function decideJoin(env, auth, id, input) {
  const row = await requireMember(env, id, auth.accountId);
  if (row.owner_id !== auth.accountId) fail(403, 'not_owner', 'Só o dono da liga aceita treinadores.');
  if (row.status !== 'running') fail(409, 'not_running', 'A carreira não está em andamento.');
  const target = String(input.accountId || '');
  const member = (await members(env, id)).find(m => m.account_id === target);
  if (!member || member.club_id) fail(404, 'no_request', 'Esse pedido não está mais aberto.');
  if (input.accept && (await members(env, id)).filter(m => m.club_id).length >= row.max_coaches) fail(409, 'career_full', 'A liga já tem ' + row.max_coaches + ' treinadores: recuse o pedido ou aumente o limite.');
  const stub = env.CAREERS.get(env.CAREERS.idFromName(id));
  const res = await stub.fetch('https://sala/join-decide', { method: 'POST', headers: { 'X-Account': auth.accountId }, body: JSON.stringify({ accountId: target, accept: !!input.accept }) });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) fail(res.status, out.error || 'join_failed', out.message || 'Não foi possível responder ao pedido.');
  if (out.accepted) {
    try {
      await env.DB.prepare('UPDATE career_members SET club_id = ? WHERE career_id = ? AND account_id = ?').bind(out.clubId, id, target).run();
    } catch (error) {
      // Clube que outro treinador escolheu no lobby e depois trocou pelo mercado: o D1 ainda o guarda. A sala é quem manda.
      if (!/UNIQUE/.test(String(error))) throw error;
    }
  } else await env.DB.prepare('DELETE FROM career_members WHERE career_id = ? AND account_id = ? AND club_id IS NULL').bind(id, target).run();
  await env.DB.prepare('UPDATE online_careers SET updated_at = ? WHERE id = ?').bind(now(), id).run();
  await audit(env, auth.accountId, out.accepted ? 'career.join_accept' : 'career.join_refuse', { id, accountId: target });
  return out;
}
export async function leave(env, auth, id, target) {
  const row = await requireMember(env, id, auth.accountId);
  // Entrou numa carreira em andamento e ainda não assumiu clube: pode desistir (não está na sala).
  if (row.status === 'running' && !target) {
    const mine = (await members(env, id)).find(m => m.account_id === auth.accountId);
    if (mine && !mine.club_id) {
      const stub = env.CAREERS.get(env.CAREERS.idFromName(id));
      await stub.fetch('https://sala/join-cancel', { method: 'POST', headers: { 'X-Account': auth.accountId } }).catch(() => null);
      await env.DB.prepare('DELETE FROM career_members WHERE career_id = ? AND account_id = ?').bind(id, auth.accountId).run();
      return { left: true };
    }
  }
  if (row.status !== 'lobby') fail(409, 'already_started', 'Depois do início, a saída é pelo pedido de demissão no jogo.');
  const who = target || auth.accountId;
  if (who !== auth.accountId && row.owner_id !== auth.accountId) fail(403, 'not_owner', 'Só o dono remove treinadores.');
  if (who === row.owner_id) {
    // O dono saindo apaga o lobby inteiro.
    await env.DB.prepare('DELETE FROM online_careers WHERE id = ?').bind(id).run();
    return { deleted: true };
  }
  await env.DB.prepare('DELETE FROM career_members WHERE career_id = ? AND account_id = ?').bind(id, who).run();
  return { left: true };
}
// Excluir a liga: só o dono, em qualquer fase. Some da lista de todos, com o save e o estado da sala.
export async function remove(env, auth, id, input) {
  const row = await requireMember(env, id, auth.accountId);
  if (row.owner_id !== auth.accountId) fail(403, 'not_owner', 'Só quem criou a liga pode excluí-la.');
  if (String(input?.confirm || '').trim().toLowerCase() !== String(row.name || '').trim().toLowerCase()) fail(400, 'confirm_name', 'Digite o nome da liga para confirmar.');
  if (row.status !== 'lobby') {
    const stub = env.CAREERS.get(env.CAREERS.idFromName(id));
    const res = await stub.fetch('https://sala/purge?id=' + encodeURIComponent(id), { method: 'POST', headers: { 'X-Account': auth.accountId } });
    if (!res.ok) fail(502, 'purge_failed', 'Não foi possível apagar a sala agora. Tente de novo.');
  }
  await env.DB.batch([
    env.DB.prepare('DELETE FROM career_members WHERE career_id = ?').bind(id),
    env.DB.prepare('DELETE FROM online_careers WHERE id = ?').bind(id),
  ]);
  return { deleted: true, id };
}
export async function start(env, auth, id) {
  const row = await requireMember(env, id, auth.accountId);
  if (row.owner_id !== auth.accountId) fail(403, 'not_owner', 'Só quem criou a carreira pode começar.');
  if (row.status !== 'lobby') fail(409, 'already_started', 'Esta carreira já começou.');
  const list = await members(env, id);
  if (list.some(m => !m.club_id)) fail(409, 'missing_clubs', 'Todos os treinadores precisam escolher um clube.');
  // Marca como iniciando antes de criar a sala: dois cliques não criam duas carreiras.
  const claimed = await env.DB.prepare("UPDATE online_careers SET status = 'running', started_at = ?, updated_at = ? WHERE id = ? AND status = 'lobby'").bind(now(), now(), id).run();
  if (!claimed.meta.changes) fail(409, 'already_started', 'Esta carreira já começou.');
  const stub = env.CAREERS.get(env.CAREERS.idFromName(id));
  const res = await stub.fetch('https://sala/start', { method: 'POST', body: JSON.stringify({
    id, ownerId: row.owner_id, countries: JSON.parse(row.countries), seed: row.seed, catalogVersion: row.catalog_version, mode: row.mode, schedule: row.schedule ? JSON.parse(row.schedule) : null,
    coaches: list.map(m => ({ accountId: m.account_id, name: m.coach_name, username: m.username || '', clubId: m.club_id })),
  }) });
  if (!res.ok) {
    await env.DB.prepare("UPDATE online_careers SET status = 'lobby', started_at = NULL WHERE id = ?").bind(id).run();
    const err = await res.json().catch(() => ({}));
    fail(res.status === 409 ? 409 : 500, err.error || 'start_failed', err.message || 'Não foi possível começar a carreira.');
  }
  await audit(env, auth.accountId, 'career.start', { id });
  return { ...(await get(env, auth, id)), room: await res.json() };
}
// Só o administrador altera a duração e o limite de treinadores (também com a liga em andamento);
// a sala preserva a configuração da rodada já aberta.
export async function settings(env, auth, id, input) {
  const row = await requireMember(env, id, auth.accountId);
  if (row.owner_id !== auth.accountId) fail(403, 'not_owner', 'Somente o administrador altera as configurações da liga.');
  if (input.maxCoaches != null) {
    const max = Number(input.maxCoaches);
    if (!Number.isInteger(max) || max < 2 || max > 20) fail(400, 'bad_max', 'De 2 a 20 treinadores.');
    const list = await members(env, id);
    const seated = row.status === 'lobby' ? list.length : list.filter(m => m.club_id).length;
    if (max < seated) fail(409, 'max_below_members', 'A liga já tem ' + seated + ' treinadores: o limite não pode ficar abaixo disso.');
    await env.DB.prepare('UPDATE online_careers SET max_coaches = ?, updated_at = ? WHERE id = ?').bind(max, now(), id).run();
    await audit(env, auth.accountId, 'career.max', { id, max });
    if (input.halfSeconds == null) return get(env, auth, id);
  }
  let duration;
  try { duration = halfSeconds(input.halfSeconds); } catch (error) { fail(400, 'bad_duration', error.message); }
  const old = JSON.parse(row.schedule || '{}');
  let schedule = { ...old, halfSeconds: duration }, calendar = null;
  // Calendário (quantidade de rodadas e horários): só no modo agendado. Vale a partir da próxima rodada marcada.
  if (input.scheduleType != null) {
    if (row.mode !== 'agendado') fail(400, 'bad_mode', 'O calendário só existe no modo agendado; no clássico a rodada roda quando todos confirmam.');
    try { calendar = makeSchedule({ ...input, halfSeconds: duration }); } catch (error) { fail(400, 'bad_schedule', error.message); }
    // A ficha de cansaço da liga é decidida na criação: não muda com o calendário.
    calendar.relaxedFitness = !!old.relaxedFitness;
    schedule = calendar;
  }
  if (row.status !== 'lobby') {
    const stub = env.CAREERS.get(env.CAREERS.idFromName(id));
    const res = await stub.fetch('https://sala/settings', { method: 'PUT', headers: { 'X-Account': auth.accountId }, body: JSON.stringify({ halfSeconds: duration, ...(calendar ? { schedule: calendar } : {}) }) });
    if (!res.ok) { const err = await res.json(); fail(res.status, err.error, err.message); }
  }
  if (calendar) await audit(env, auth.accountId, 'career.schedule', { id, kind: calendar.kind, rounds: calendar.roundsPerDay, times: calendar.times });
  await env.DB.prepare('UPDATE online_careers SET schedule = ?, updated_at = ? WHERE id = ?').bind(JSON.stringify(schedule), now(), id).run();
  return get(env, auth, id);
}
// Repassa para a sala (Durable Object) depois de conferir que a conta participa da carreira.
export async function room(req, env, auth, id, path) {
  const row = await requireMember(env, id, auth.accountId);
  if (row.status === 'lobby') fail(409, 'not_started', 'A carreira ainda não começou.');
  if (path === '/play-now' && row.mode !== 'agendado') fail(403, 'bad_mode', 'A antecipação por votação é exclusiva do modo agendado.');
  const stub = env.CAREERS.get(env.CAREERS.idFromName(id));
  const url = new URL(req.url);
  const init = { method: req.method, headers: { 'X-Account': auth.accountId } };
  if (req.method === 'POST') init.body = await req.text();
  if (init.body && init.body.length > 64 * 1024) fail(413, 'too_large', 'Pedido grande demais.');
  const res = await stub.fetch('https://sala' + path + url.search, init);
  // Leitura e envio de comandos frequentes não precisam regravar o índice do lobby.
  return res;
}
// WebSocket: o navegador não manda cabeçalho Authorization no WebSocket, então o cliente pede antes um bilhete de uso
// único (30 s) com o token normal, e abre o socket com ele.
export async function wsTicket(env, auth, id) {
  const row = await requireMember(env, id, auth.accountId);
  if (row.status === 'lobby') fail(409, 'not_started', 'A carreira ainda não começou.');
  const stub = env.CAREERS.get(env.CAREERS.idFromName(id));
  return (await stub.fetch('https://sala/ticket', { method: 'POST', headers: { 'X-Account': auth.accountId } })).json();
}
export async function socket(req, env, id) {
  if (req.headers.get('Upgrade') !== 'websocket') fail(426, 'upgrade_required', 'Use WebSocket.');
  const stub = env.CAREERS.get(env.CAREERS.idFromName(id));
  return stub.fetch('https://sala/ws' + new URL(req.url).search, { headers: { Upgrade: 'websocket' } });
}
