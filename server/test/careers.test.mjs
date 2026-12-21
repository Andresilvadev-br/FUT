// Carreira online de ponta a ponta no workerd real: lobby, convite, escolha de clube, início, comandos autorizados,
// recusa do que não é seu, rodada só quando todos confirmam, estado anterior para o replay e aviso por WebSocket.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { start, V2test as V2 } from './helpers.mjs';

let env, a, b, c, careerId, invite;
const reg = async (u, ip) => (await env.call('POST', '/v1/auth/register', { ip, body: { username: u, displayName: 'Téc ' + u, password: 'Carreira#2026', device: { platform: 'web', name: 'PC' } } })).data;
const state = async (token, which = '') => {
  const r = await env.call('GET', `/v1/careers/${careerId}/state${which}`, { token, binary: true });
  assert.equal(r.status, 200, String(r.data));
  return { game: JSON.parse(gunzipSync(r.data)), version: Number(r.headers.get('X-Career-Version')), index: Number(r.headers.get('X-Coach-Index')) };
};
// Refaz a rodada como o aparelho: mesmo motor, decisões ao vivo aplicadas no tick delas (ordem: tick, chegada).
const replayRound = (prevGame, decisions = []) => {
  const g = V2.prepareState(prevGame);
  let out = null;
  for (let i = 0; i <= g.coaches.length && !out?.round; i++) out = V2.submitTurn(g, { live: true });
  out.round.entries.forEach((e, i) => {
    if (!e.match) return;
    for (const d of decisions.filter(x => x.entry === i).sort((x, y) => x.tick - y.tick || x.seq - y.seq)) {
      while (!e.match.finished && e.match.tick < d.tick) e.match.step();
      if (!e.match.finished && e.match.tick === d.tick) try { V2.liveDecide(e.match, d.side, structuredClone(d.change)); } catch { /* recusada igual no servidor */ }
    }
  });
  const human = out.round.entries.some(e => e.match);
  V2.finishRound(g, out.round);
  if (!human && g.coaches.every(x => x.clubId || x.nation)) V2.skipQuietWeeks(g);
  return g;
};
const waitFor = async (check, ms = 20000) => { const end = Date.now() + ms; while (Date.now() < end) { const v = await check(); if (v) return v; await new Promise(r => setTimeout(r, 50)); } throw Error('tempo esgotado'); };
const cmd = (token, commands, baseVersion) => env.call('POST', `/v1/careers/${careerId}/commands`, { token, body: { commands, baseVersion } });

before(async () => {
  env = await start({ GOOGLE_CLIENT_IDS: '', LIVE_CLOCK: '10' });
  await env.seedCatalog();
  a = await reg('dono_car', '10.9.0.1'); b = await reg('amigo_car', '10.9.0.2'); c = await reg('intruso_car', '10.9.0.3');
});
after(async () => { await env.mf.dispose(); });

test('lobby: criar, convidar, escolher clube (sem repetir) e só o dono começa', async () => {
  const bad = await env.call('POST', '/v1/careers', { token: a.accessToken, body: { name: 'X', countries: ['ZZZ'], mode: 'classico', maxCoaches: 2 } });
  assert.equal(bad.status, 400);
  const made = await env.call('POST', '/v1/careers', { token: a.accessToken, body: { name: 'Liga dos Amigos', countries: ['BRA'], mode: 'classico', maxCoaches: 2, coachName: 'André' } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  careerId = made.data.id; invite = made.data.inviteCode;
  assert.match(invite, /^[A-Z0-9]{8}$/);
  assert.equal((await env.call('GET', `/v1/careers/${careerId}`, { token: c.accessToken })).status, 403, 'quem não entrou não vê');
  const joined = await env.call('POST', '/v1/careers/join', { token: b.accessToken, body: { code: invite.toLowerCase(), coachName: 'Bia' } });
  assert.equal(joined.status, 200, JSON.stringify(joined.data));
  assert.equal(joined.data.coaches.length, 2);
  assert.equal((await env.call('POST', '/v1/careers/join', { token: c.accessToken, body: { code: invite } })).data.error, 'career_full');
  const clubs = await env.call('GET', `/v1/careers/${careerId}/clubs?country=BRA`, { token: a.accessToken });
  assert.ok(clubs.data.clubs.some(x => x.id === 'bra-1-1'));
  assert.equal((await env.call('PUT', `/v1/careers/${careerId}/club`, { token: a.accessToken, body: { clubId: 'eng-1-1' } })).data.error, 'bad_club');
  assert.equal((await env.call('PUT', `/v1/careers/${careerId}/club`, { token: a.accessToken, body: { clubId: 'bra-1-1' } })).status, 200);
  assert.equal((await env.call('PUT', `/v1/careers/${careerId}/club`, { token: b.accessToken, body: { clubId: 'bra-1-1' } })).data.error, 'club_taken');
  assert.equal((await env.call('POST', `/v1/careers/${careerId}/start`, { token: a.accessToken })).data.error, 'missing_clubs');
  assert.equal((await env.call('PUT', `/v1/careers/${careerId}/club`, { token: b.accessToken, body: { clubId: 'bra-1-2' } })).status, 200);
  assert.equal((await env.call('POST', `/v1/careers/${careerId}/start`, { token: b.accessToken })).data.error, 'not_owner');
  const go = await env.call('POST', `/v1/careers/${careerId}/start`, { token: a.accessToken });
  assert.equal(go.status, 200, JSON.stringify(go.data));
  assert.equal(go.data.status, 'running');
  assert.equal((await env.call('POST', `/v1/careers/${careerId}/start`, { token: a.accessToken })).data.error, 'already_started');
  assert.equal((await env.call('GET', '/v1/careers', { token: b.accessToken })).data.careers[0].id, careerId);
});

test('a carreira do servidor é a mesma que o motor cria com o banco completo', async () => {
  const { game, index } = await state(a.accessToken);
  assert.equal(index, 0);
  const row = await env.db.prepare('SELECT seed FROM online_careers WHERE id = ?').bind(careerId).first();
  const local = V2.createCareer(V2.defaultCatalog(), ['BRA'], [{ name: 'André', clubId: 'bra-1-1' }, { name: 'Bia', clubId: 'bra-1-2' }], row.seed, { maxCoaches: 5 });
  // Liga online nasce com as regras de verba ligadas (sem teto de contratações na 1ª temporada; tetos depois).
  assert.deepEqual(game.budgetRules, { from: local.year });
  local.budgetRules = { from: local.year };
  assert.equal(JSON.stringify(V2.prepareState(game)), JSON.stringify(V2.prepareState(JSON.parse(JSON.stringify(local)))));
  assert.equal((await env.call('GET', `/v1/careers/${careerId}/state`, { token: c.accessToken })).status, 403);
});

test('comandos: o treinador mexe só no próprio clube; preço de compra conferido no servidor', async () => {
  let { game, version } = await state(a.accessToken);
  const ok = await cmd(a.accessToken, [{ fn: 'setTicket', args: ['bra-1-1', 55] }, { fn: 'tactic', patch: { mentality: 'ofensiva', style: 'pressao', intensity: 'Alta', corridor: 3 } }], version);
  assert.equal(ok.status, 200, JSON.stringify(ok.data));
  assert.equal(ok.data.stale, false);
  assert.equal(ok.data.version, version + 1);
  assert.equal((await cmd(a.accessToken, [{ fn: 'setTicket', args: ['bra-1-2', 1] }])).data.error, 'not_your_club');
  assert.equal((await cmd(a.accessToken, [{ fn: 'finishRound', args: [] }])).data.error, 'command_not_allowed');
  assert.equal((await cmd(a.accessToken, [{ fn: 'tactic', patch: { mentality: 'kamikaze' } }])).data.error, 'bad_tactic');
  assert.equal((await cmd(a.accessToken, [{ fn: 'tactic', patch: { bench: ['jogador-de-outro-clube'] } }])).data.error, 'bad_tactic');
  // Compra de clube da IA: abaixo do pedido o servidor recusa; no pedido, o motor transfere.
  ({ game } = await state(a.accessToken));
  const sellerId = 'bra-1-3', target = game.clubs[sellerId].players.at(-1);
  const asking = V2.askingPrice(V2.prepareState(game), target, sellerId);
  assert.equal((await cmd(a.accessToken, [{ fn: 'transfer', args: [sellerId, 'bra-1-1', target.id, false, 1] }])).data.error, 'price_refused');
  assert.equal((await cmd(a.accessToken, [{ fn: 'transfer', args: ['bra-1-2', 'bra-1-1', game.clubs['bra-1-2'].players[0].id, false, 10 ** 9] }])).data.error, 'human_club');
  const bought = await cmd(a.accessToken, [{ fn: 'transfer', args: [sellerId, 'bra-1-1', target.id, false, asking] }]);
  assert.equal(bought.status, 200, JSON.stringify(bought.data));
  ({ game } = await state(b.accessToken));
  assert.ok(game.clubs['bra-1-1'].players.some(p => p.id === target.id));
  assert.equal(game.clubs['bra-1-1'].ticketPrice ?? game.clubs['bra-1-1'].ticket, 55);
  assert.equal(game.clubs['bra-1-1'].tactic.mentality, 'ofensiva');
});

test('rodada clássica: só roda quando todos confirmam; estado anterior serve o replay; WebSocket avisa', async () => {
  const ticket = await env.call('POST', `/v1/careers/${careerId}/ws-ticket`, { token: b.accessToken });
  assert.ok(ticket.data.ticket);
  const res = await env.mf.dispatchFetch(`https://api.example/v1/careers/${careerId}/ws?ticket=${ticket.data.ticket}`, { headers: { Upgrade: 'websocket' } });
  assert.equal(res.status, 101);
  const ws = res.webSocket; ws.accept();
  const events = [];
  ws.addEventListener('message', e => events.push(JSON.parse(e.data)));
  const reuse = await env.mf.dispatchFetch(`https://api.example/v1/careers/${careerId}/ws?ticket=${ticket.data.ticket}`, { headers: { Upgrade: 'websocket' } });
  assert.equal(reuse.status, 401, 'bilhete é de uso único');

  const before = await state(a.accessToken);
  const r1 = await env.call('POST', `/v1/careers/${careerId}/ready`, { token: a.accessToken, body: { ready: true } });
  assert.equal(r1.status, 200, JSON.stringify(r1.data));
  assert.equal((await state(a.accessToken)).game.week, before.game.week, 'um pronto não roda a rodada');
  assert.equal((await cmd(a.accessToken, [{ fn: 'setTicket', args: ['bra-1-1', 60] }])).data.error, 'already_ready');
  const r2 = await env.call('POST', `/v1/careers/${careerId}/ready`, { token: b.accessToken, body: { ready: true } });
  assert.equal(r2.status, 200, JSON.stringify(r2.data));
  // Com treinador conectado a rodada é ao vivo (relógio acelerado no teste): espera o fim.
  await waitFor(() => events.some(e => e.type === 'round')).catch(e => { console.log('EVENTOS', JSON.stringify(events.map(x => x.type === 'live-clock' ? 'c' + x.h + (x.b ? 'B' : '') : x.type)).slice(-600)); throw e; });
  const after1 = await state(a.accessToken);
  assert.ok(after1.game.week > before.game.week || after1.game.year > before.game.year, 'a rodada rodou');
  assert.ok(after1.version > before.version);
  // O cliente refaz a rodada localmente a partir do estado anterior (motor determinístico) e chega no mesmo estado.
  const prev = await state(a.accessToken, '?which=anterior');
  assert.equal(prev.game.week, before.game.week);
  const summary0 = await env.call('GET', `/v1/careers/${careerId}/summary`, { token: a.accessToken });
  const replay = replayRound(prev.game, summary0.data.lastRound.decisions);
  const { createHash } = await import('node:crypto');
  const summary = await env.call('GET', `/v1/careers/${careerId}/summary`, { token: a.accessToken });
  assert.equal(createHash('sha256').update(JSON.stringify(replay)).digest('hex'), summary.data.sha, 'o hash do replay confere com o do servidor');
  const diff = (x, y, path = '') => {
    if (JSON.stringify(x) === JSON.stringify(y)) return null;
    if (!x || !y || typeof x !== 'object' || typeof y !== 'object') return path + ': ' + JSON.stringify(x)?.slice(0, 80) + ' ≠ ' + JSON.stringify(y)?.slice(0, 80);
    for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) { const d = diff(x[k], y[k], path + '.' + k); if (d) return d; }
    return path;
  };
  assert.equal(diff(JSON.parse(JSON.stringify(replay)), after1.game), null);
  await new Promise(r => setTimeout(r, 100));
  assert.ok(events.some(e => e.type === 'hello'));
  assert.ok(events.some(e => e.type === 'ready'));
  assert.ok(events.some(e => e.type === 'round'), JSON.stringify(events.map(e => e.type)));
  ws.close();
});

test('rodada ao vivo: relógio fixo, só o próprio time e estado oficial no fim', async () => {
  const sock = async token => {
    const t = await env.call('POST', `/v1/careers/${careerId}/ws-ticket`, { token });
    const res = await env.mf.dispatchFetch(`https://api.example/v1/careers/${careerId}/ws?ticket=${t.data.ticket}`, { headers: { Upgrade: 'websocket' } });
    const ws = res.webSocket; ws.accept();
    const events = [];
    ws.addEventListener('message', e => { if (e.data !== 'pong') events.push(JSON.parse(e.data)); });
    let n = 0;
    const ask = async msg => { const id = ++n; ws.send(JSON.stringify({ ...msg, id })); return waitFor(() => events.find(e => e.type === 'ack' && e.id === id), 5000); };
    return { ws, events, ask };
  };
  const A = await sock(a.accessToken), B = await sock(b.accessToken);
  const putDuration = (token, halfSeconds) => env.call('PUT', `/v1/careers/${careerId}/settings`, {token,body:{halfSeconds}});
  assert.equal((await putDuration(b.accessToken,20)).status,403);
  assert.equal((await putDuration(a.accessToken,60)).status,400);
  assert.equal((await putDuration(a.accessToken,30)).data.halfSeconds,30);
  // Limite de treinadores com a liga em andamento: só o dono, nunca abaixo de quem tem clube.
  const putMax = (token, maxCoaches) => env.call('PUT', `/v1/careers/${careerId}/settings`, {token,body:{maxCoaches}});
  assert.equal((await putMax(b.accessToken,8)).status,403);
  assert.equal((await putMax(a.accessToken,1)).status,400);
  assert.equal((await putMax(a.accessToken,8)).data.maxCoaches,8);
  assert.equal((await putMax(a.accessToken,2)).data.maxCoaches,2);
  assert.equal((await A.ask({t:'watch',active:true})).ok,true);
  assert.equal((await B.ask({t:'watch',active:true})).ok,true);
  const pre = await state(a.accessToken);
  // O lado de cada treinador na rodada que vai começar (mesmo motor, mesmo estado).
  const probe = V2.prepareState(pre.game);
  let out = null;
  for (let i = 0; i <= probe.coaches.length && !out?.round; i++) out = V2.submitTurn(probe, { live: true });
  const entry = out.round.entries.findIndex(e => e.match && [e.fixture.home, e.fixture.away].includes('bra-1-1'));
  assert.ok(entry >= 0, 'o treinador A joga esta rodada');
  const side = out.round.entries[entry].fixture.home === 'bra-1-1' ? 'home' : 'away';
  const squad = V2.liveSquad(out.round.entries[entry].match, side);
  const sub = { out: squad.onPitch.find(p => p.slotPos !== 'GOL').id, in: squad.bench[0].id };

  assert.equal((await A.ask({ t: 'pause' })).ok, false, 'sem rodada ao vivo, nada para pausar');
  await env.call('POST', `/v1/careers/${careerId}/ready`, { token: a.accessToken, body: { ready: true } });
  await env.call('POST', `/v1/careers/${careerId}/ready`, { token: b.accessToken, body: { ready: true } });
  const started = await waitFor(() => A.events.find(e => e.type === 'live-start'));
  assert.deepEqual(started.live.participants.sort(), [0, 1].filter(i => started.live.participants.includes(i)));
  const paused = await A.ask({ t: 'pause' });
  assert.equal(paused.ok, true, JSON.stringify(paused));
  assert.equal((await B.ask({ t: 'decide', entry, side, change: { sub } })).ok, false, 'B não mexe no time de A');
  assert.equal((await B.ask({ t: 'resume' })).ok, false, 'só quem pausou retoma');
  const mine = await A.ask({ t: 'decide', entry, side, change: { sub } });
  assert.equal(mine.ok, true, JSON.stringify(mine));
  assert.equal((await A.ask({ t: 'speed', v: 8 })).ok, false, 'não há votação de velocidade no relógio fixo');
  assert.equal((await A.ask({ t: 'decide', entry, side, change: { hack: true } })).ok, false);
  await waitFor(() => B.events.some(e => e.type === 'live-decision' && e.d.seq === mine.d.seq));
  assert.ok(B.events.some(e => e.type === 'live-clock' && e.p?.by === 0), 'B vê a pausa de A');
  await A.ask({ t: 'resume' });
  const done = await waitFor(() => B.events.find(e => e.type === 'round'));
  const sum = (await env.call('GET', `/v1/careers/${careerId}/summary`, { token: b.accessToken })).data;
  assert.equal(sum.live, null);
  assert.ok(sum.lastRound.decisions.some(d => d.seq === mine.d.seq), 'a decisão entrou no registro');
  const { createHash } = await import('node:crypto');
  const prev = await state(b.accessToken, '?which=anterior');
  assert.equal(prev.version, pre.version + 1);
  const g = replayRound(prev.game, sum.lastRound.decisions);
  assert.equal(createHash('sha256').update(JSON.stringify(g)).digest('hex'), done.sha, 'o aparelho chega ao estado oficial');
  const without = replayRound(prev.game, sum.lastRound.decisions.filter(d => d.seq !== mine.d.seq));
  assert.notEqual(createHash('sha256').update(JSON.stringify(without)).digest('hex'), done.sha, 'a substituição mudou o jogo');
  A.ws.close(); B.ws.close();
});

test('modo agendado: horários legados e antecipação somente por unanimidade', async () => {
  assert.equal((await env.call('POST', '/v1/careers', { token: a.accessToken, body: { countries: ['BRA'], mode: 'agendado', roundsPerDay: 4, maxCoaches: 2 } })).data.error, 'bad_schedule');
  const made = await env.call('POST', '/v1/careers', { token: a.accessToken, body: { countries: ['BRA', 'ARG'], mode: 'agendado', roundsPerDay: 3, maxCoaches: 2 } });
  assert.equal(made.status, 201);
  assert.deepEqual(made.data.schedule.times, ['12:00', '18:00', '22:00']);
  const id = made.data.id;
  await env.call('POST', '/v1/careers/join', { token: b.accessToken, body: { code: made.data.inviteCode } });
  await env.call('PUT', `/v1/careers/${id}/club`, { token: a.accessToken, body: { clubId: 'arg-1-1' } });
  await env.call('PUT', `/v1/careers/${id}/club`, { token: b.accessToken, body: { clubId: 'bra-1-4' } });
  const go = await env.call('POST', `/v1/careers/${id}/start`, { token: a.accessToken });
  assert.equal(go.status, 200, JSON.stringify(go.data));
  assert.ok(go.data.room.nextRoundAt > Date.now(), 'próxima rodada marcada');
  const sum = await env.call('GET', `/v1/careers/${id}/summary`, { token: b.accessToken });
  assert.equal(sum.data.mode, 'agendado');
  // No agendado, confirmar não roda: a rodada é no horário, com ou sem gente online.
  await env.call('POST', `/v1/careers/${id}/ready`, { token: a.accessToken, body: { ready: true } });
  await env.call('POST', `/v1/careers/${id}/ready`, { token: b.accessToken, body: { ready: true } });
  assert.equal((await env.call('GET', `/v1/careers/${id}/summary`, { token: b.accessToken })).data.week, sum.data.week);
  const targetAt = sum.data.nextRoundAt;
  const vote = (token, accept = true, target = targetAt) => env.call('POST', `/v1/careers/${id}/play-now`, { token, body: { accept, targetAt: target } });
  assert.equal((await vote(a.accessToken, true, targetAt - 1000)).data.error, 'schedule_changed');
  const first = await vote(b.accessToken);
  assert.equal(first.status, 200);
  assert.equal(first.data.week, sum.data.week, 'um treinador não pode antecipar sozinho');
  assert.deepEqual(first.data.playNowVote.accepted, [1]);
  assert.equal((await vote(b.accessToken)).data.playNowVote.count, 1, 'voto duplicado não conta duas vezes');
  assert.equal((await vote(b.accessToken, false)).data.playNowVote.count, 0);
  assert.equal((await vote(a.accessToken)).data.playNowVote.count, 1, 'dono também não pode adiantar sozinho');
  const now = await vote(b.accessToken);
  assert.equal(now.status, 200, JSON.stringify(now.data));
  assert.ok(now.data.live?.active || now.data.week > sum.data.week);
  const final = await waitFor(async () => {
    const data = (await env.call('GET', `/v1/careers/${id}/summary`, {token:a.accessToken})).data;
    return !data.live && data.week > sum.data.week ? data : null;
  });
  assert.equal(final.coaches.every(x => !x.ready), true, 'rodada termina sem ninguém assistir');
  assert.ok(final.lastRound.at);
  assert.ok(final.nextRoundAt);
  // Administrador muda o calendário com a liga em andamento: quantidade de rodadas e horários.
  const put = (token, body) => env.call('PUT', `/v1/careers/${id}/settings`, { token, body: { halfSeconds: 20, ...body } });
  assert.equal((await put(b.accessToken, { scheduleType: 'daily', roundsPerDay: 2, times: ['10:00', '21:30'], intervalMinutes: 5 })).status, 403, 'só o dono');
  assert.equal((await put(a.accessToken, { scheduleType: 'daily', roundsPerDay: 2, times: ['10:00', '10:00'], intervalMinutes: 5 })).data.error, 'bad_schedule');
  const changed = await put(a.accessToken, { scheduleType: 'daily', roundsPerDay: 2, times: ['21:30', '10:00'], intervalMinutes: 5 });
  assert.equal(changed.status, 200, JSON.stringify(changed.data));
  assert.deepEqual(changed.data.schedule.times, ['10:00', '21:30']);
  assert.equal(changed.data.schedule.halfSeconds, 20);
  const room = (await env.call('GET', `/v1/careers/${id}/summary`, { token: b.accessToken })).data;
  assert.deepEqual(room.schedule.times, ['10:00', '21:30']);
  const at = new Date(room.nextRoundAt + -3 * 3600_000);
  assert.ok(['10:00', '21:30'].includes(String(at.getUTCHours()).padStart(2, '0') + ':' + String(at.getUTCMinutes()).padStart(2, '0')), 'próxima rodada remarcada para um horário novo');
  const seq = await put(a.accessToken, { scheduleType: 'sequence', roundsPerDay: 6, times: ['19:00'], intervalMinutes: 10 });
  assert.equal(seq.status, 200, JSON.stringify(seq.data));
  assert.equal(seq.data.schedule.times.length, 6);
});
test('calendário: liga clássica não tem horários', async () => {
  const r = await env.call('PUT', `/v1/careers/${careerId}/settings`, { token: a.accessToken, body: { halfSeconds: 30, scheduleType: 'daily', roundsPerDay: 1, times: ['20:00'], intervalMinutes: 5 } });
  assert.equal(r.data.error, 'bad_mode');
});

test('excluir liga: só o dono, com o nome digitado; apaga sala, saves e avisa quem está conectado', async () => {
  const lob = await env.call('POST', '/v1/careers', { token: a.accessToken, body: { name: 'Sala Vazia', countries: ['BRA'], mode: 'classico', maxCoaches: 2 } });
  assert.equal(lob.status, 201);
  assert.equal((await env.call('POST', `/v1/careers/${lob.data.id}/delete`, { token: a.accessToken, body: { confirm: 'sala vazia' } })).status, 200);
  assert.equal((await env.call('GET', `/v1/careers/${lob.data.id}`, { token: a.accessToken })).status, 404);

  assert.equal((await env.call('POST', `/v1/careers/${careerId}/delete`, { token: c.accessToken, body: { confirm: 'Liga dos Amigos' } })).status, 403, 'quem não é da liga');
  assert.equal((await env.call('POST', `/v1/careers/${careerId}/delete`, { token: b.accessToken, body: { confirm: 'Liga dos Amigos' } })).data.error, 'not_owner');
  assert.equal((await env.call('POST', `/v1/careers/${careerId}/delete`, { token: a.accessToken, body: { confirm: 'Outra' } })).data.error, 'confirm_name');

  const ticket = await env.call('POST', `/v1/careers/${careerId}/ws-ticket`, { token: b.accessToken });
  const res = await env.mf.dispatchFetch(`https://api.example/v1/careers/${careerId}/ws?ticket=${ticket.data.ticket}`, { headers: { Upgrade: 'websocket' } });
  const ws = res.webSocket; ws.accept();
  const events = []; ws.addEventListener('message', e => events.push(JSON.parse(e.data)));
  await waitFor(() => events.some(e => e.type === 'hello'));

  const del = await env.call('POST', `/v1/careers/${careerId}/delete`, { token: a.accessToken, body: { confirm: ' liga dos amigos ' } });
  assert.equal(del.status, 200, JSON.stringify(del.data));
  await waitFor(() => events.some(e => e.type === 'deleted'));
  assert.equal((await env.call('GET', `/v1/careers/${careerId}`, { token: b.accessToken })).status, 404);
  assert.equal((await env.call('GET', `/v1/careers/${careerId}/state`, { token: a.accessToken, binary: true })).status, 404);
  assert.ok(!(await env.call('GET', '/v1/careers', { token: b.accessToken })).data.careers.some(x => x.id === careerId));
  const bucket = await env.mf.getR2Bucket('SAVES');
  assert.equal((await bucket.list({ prefix: `carreiras/${careerId}/` })).objects.length, 0, 'saves da liga apagados');
  assert.equal((await env.call('GET', '/v1/careers', { token: a.accessToken })).status, 200, 'a conta continua');
});
