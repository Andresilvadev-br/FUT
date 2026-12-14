'use strict';

const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const test = require('node:test');
require('../src/engine.js');
require('../src/saves.js');

const V = globalThis.V2, M = V.motor;
const catalog = V.defaultCatalog();
const makeCareer = (coaches = [{ name: 'A', clubId: 'bra-1-1' }]) => V.createCareer(catalog, ['BRA', 'ARG'], coaches, 'phase2-test');

function duel(homeLevel = 68, awayLevel = 68) {
  const state = makeCareer();
  const home = state.clubs['bra-1-1'], away = state.clubs['bra-1-2'];
  for (const [club, level] of [[home, homeLevel], [away, awayLevel]]) {
    club.players.forEach((p, i) => {
      p.skill = level + i % 7 - 3;
      p.fitness = 100;
    });
    Object.assign(club.tactic, { formation: '4-2-3-1', starters: [], style: 'posse', mentality: 'equilibrada' });
  }
  return { state, home, away };
}
function matchOptions(context = {}) {
  const { home, away } = duel();
  return { home: V.teamSetup(home), away: V.teamSetup(away), seed: 71,
    rules: V.matchEngineRules({ homeAdvantage: false, ...context }) };
}

test('a CPU usa relatórios públicos e preserva a escalação do humano sem ler a tática do rival', () => {
  const state = makeCareer();
  const first = V.beginRound(state);
  const match = first.entries.find(entry => entry.match && [entry.fixture.home, entry.fixture.away].includes('bra-1-1'));
  const side = match.fixture.home === 'bra-1-1' ? 'home' : 'away';
  const rival = side === 'home' ? 'away' : 'home';
  const club = state.clubs['bra-1-1'];
  club.tactic.mentality = 'muito-ofensiva';
  club.tactic.style = 'pressao';
  const second = V.beginRound(state).entries.find(entry => entry.fixture.id === match.fixture.id);
  assert.deepEqual(second.tactical[rival], match.tactical[rival]);
  assert.deepEqual(second.setups[rival].tactic.lineup, match.setups[rival].tactic.lineup);
  assert.equal(second.setups[side].tactic.style, 'pressao');

  V.liveDecide(second.match, side, { instructions: { linha: 5, compactacao: 1 } });
  second.match.step();
  assert.equal(second.match.teams[side].instructions.linha, 5);
  assert.deepEqual(second.match.teams[rival].instructions, second.setups[rival].tactic.instructions);
  assert.throws(() => V.liveDecide(second.match, side, { role: { playerId: second.setups[rival].tactic.lineup[0], role: 'gk-libero' } }), /Função inválida/);
});

test('a pré-escalação usa vários desenhos e poupa atletas sob carga ou em recuperação', () => {
  const state = makeCareer();
  const shapes = new Map();
  for (const club of Object.values(state.clubs).filter(club => !club.guest)) {
    const fixture = { id: club.id, comp: club.country + '-' + club.division };
    const context = { homeAdvantage: true, aggregate: [0, 0], mustWin: {} };
    const option = { human: false, shortRest: false, context, side: 'home', seed: 11, reports: [] };
    const { setup, lineup } = V.prepareSide(club, fixture, option);
    const shape = setup.tactic.formation;
    shapes.set(shape, (shapes.get(shape) || 0) + 1);
    assert.equal(new Set(lineup.map(p => p.id)).size, 11);
    const midfielder = club.players.find(p => p.position === 'MEI');
    const initial = setup.players.find(p => p.id === midfielder.id).condition;
    midfielder.matchLoad = 80;
    midfielder.rehab = 2;
    const primed = V.prepareSide(club, fixture, { ...option, shortRest: true });
    assert.ok(primed.setup.players.find(p => p.id === midfielder.id).condition < initial - 12);
  }
  assert.ok(shapes.size >= 5, JSON.stringify([...shapes]));
  assert.ok(Math.max(...shapes.values()) < 32 * .47, JSON.stringify([...shapes]));
});

test('o modelo rápido limita discrepâncias e mantém resultados inesperados possíveis', () => {
  const { home, away } = duel(77, 63);
  const a = V.teamSetup(home), b = V.teamSetup(away);
  const context = { homeAdvantage: false, country: 'BRA' };
  let wins = 0, losses = 0, draws = 0, total = 0;
  for (let seed = 0; seed < 1800; seed++) {
    const r = M.simulateFastModel(a, b, seed, context);
    assert.equal(r.events.filter(e => e.type === 'goal').length, r.homeGoals + r.awayGoals);
    assert.ok(r.stats.home.shots >= r.stats.home.onTarget && r.stats.home.onTarget >= r.homeGoals);
    assert.ok(r.stats.away.shots >= r.stats.away.onTarget && r.stats.away.onTarget >= r.awayGoals);
    assert.equal(r.stats.home.possession + r.stats.away.possession, 100);
    total += r.homeGoals + r.awayGoals;
    if (r.homeGoals > r.awayGoals) wins++;
    else if (r.homeGoals < r.awayGoals) losses++;
    else draws++;
  }
  assert.ok(wins > losses * 2 && losses > 36 && draws > 180, JSON.stringify({ wins, losses, draws }));
  assert.ok(total / 1800 > 1.8 && total / 1800 < 3.7);
  assert.deepEqual(M.simulateFastModel(a, b, 42, context), M.simulateFastModel(a, b, 42, context));
});

test('estilos e formações usuais têm contramedidas em confrontos equilibrados', () => {
  const { home, away } = duel();
  const plans = Object.values(M.COACH_PROFILES);
  let highest = 0;
  for (const [index, coach] of plans.entries()) {
    Object.assign(home.tactic, { ...coach, formation: coach.formations[0] });
    const a = V.teamSetup(home);
    let wins = 0, defeats = 0;
    for (const [other, opponent] of plans.entries()) {
      if (other === index) continue;
      Object.assign(away.tactic, { ...opponent, formation: opponent.formations[0] });
      const b = V.teamSetup(away);
      for (let seed = 0; seed < 100; seed++) {
        const context = { homeAdvantage: false, country: 'ENG' };
        const reversed = seed % 2;
        const r = M.simulateFastModel(reversed ? b : a, reversed ? a : b, 1000 * other + seed, context);
        const diff = (r.homeGoals - r.awayGoals) * (reversed ? -1 : 1);
        wins += Number(diff > 0);
        defeats += Number(diff < 0);
      }
    }
    assert.ok(defeats > 90, coach.id + ': derrotas ' + defeats);
    highest = Math.max(highest, wins / 600);
  }
  assert.ok(highest < .61, 'vencedor em ' + highest);
});

test('regulamento habilita prorrogação por confronto e o motor preserva jogadores e decisões', () => {
  const ordinary = new M.Match(matchOptions());
  ordinary.runToEnd();
  assert.equal(ordinary.period, 2);
  assert.ok(!ordinary.events.some(e => e.type === 'extra_time'));

  const opts = matchOptions({ decider: true, extraTime: true });
  const match = new M.Match(opts);
  while (match.tick < 5300) match.step();
  while (match.tick + 1 < match.periodStarts[1] + 2700 + Math.max(2, match.added[1]) * 60) match.step();
  // Exercita a entrada no tempo extra com diferença agregada fixada na fronteira do período.
  while (match.tick < match.periodStarts[1] + 2700 + match.added[1] * 60 - 1) match.step();
  match.rules.football.aggregate[0] = Math.max(0, match.score.away - match.score.home);
  match.rules.football.aggregate[1] = Math.max(0, match.score.home - match.score.away);
  match.step();
  assert.equal(match.phase, 'half_time');
  assert.ok(match.events.some(e => e.type === 'extra_time'));
  const active = match.onPitch('home')[0];
  match.prepareInterval('home', { type: 'role', playerId: active.id, role: 'gk-libero' });
  match.step();
  assert.equal(match.period, 3);
  assert.equal(match.teams.home.roles[0], 'gk-libero');
  match.runToEnd();
  assert.equal(match.period, 4);
  assert.equal(match.periodStarts.length, 4);
  assert.ok(match.tick > 7200 && match.finished);
  assert.equal(match.events.filter(e => e.type === 'full_time').length, 1);
});

test('disputa de pênaltis alterna cobranças e iguala o número de elegíveis', () => {
  const { home, away } = matchOptions();
  const takers = ({ players, tactic }) => tactic.lineup.map(id => players.find(p => p.id === id));
  const a = takers(home), b = takers(away).slice(0, 9);
  const h = { takers: a, keeper: a[0] }, v = { takers: b, keeper: b[0] };
  for (let seed = 0; seed < 190; seed++) {
    const r = M.shootoutFromPlayers(h, v, seed);
    assert.notEqual(r.home, r.away);
    assert.ok(r.kicks.every((k, i) => !i || k.side !== r.kicks[i - 1].side));
    for (const side of ['home', 'away']) {
      const ids = r.kicks.filter(k => k.side === side).slice(0, 9).map(k => k.player);
      assert.equal(ids.length, new Set(ids).size);
    }
    assert.deepEqual(r, M.shootoutFromPlayers(h, v, seed));
  }
});

test('um save da Fase 01 retoma a simulação original até o fim da rodada', () => {
  const state = makeCareer();
  state.engine = M.ENGINE_VERSION;
  const original = V.beginRound(state, M.ENGINE_VERSION);
  const round = V.beginRound(state, M.ENGINE_VERSION);
  state.engine = M.ENGINE_VERSION;
  const index = round.entries.findIndex(e => e.match);
  const log = { week: state.week, year: state.year, tick: 950, decisions: [] };
  round.entries[index].match.step();
  for (const { match } of round.entries) if (match) while (match.tick < log.tick) match.step();
  state.liveLog = log;
  const recovered = V.prepareState(V2Saves.validate(JSON.parse(JSON.stringify(state))));
  const resumed = V.resumeRound(recovered, recovered.liveLog);
  assert.equal(resumed.engine, M.ENGINE_VERSION);
  assert.equal(resumed.entries[index].match.rules.football, undefined);
  assert.deepEqual(resumed.entries[index].match.runToEnd(), original.entries[index].match.runToEnd());
});

test('um save interrompido da Fase 02 reproduz os eventos anteriores à calibração', () => {
  const baseline = V.createCareer(catalog, ['BRA', 'ARG'], [{ name: 'Legado', clubId: 'bra-1-1' }], 'equilibrium-old-replay');
  const engine = 'v2-football-1';
  const entry = V.beginRound(baseline, engine).entries.findIndex(item => item.match);
  baseline.liveLog = { engine, week: baseline.week, year: baseline.year, tick: 1100,
    decisions: [{ entry, side: 'home', tick: 425, change: { instructions: { linha: 5 } } }] };
  const recovered = V.prepareState(V2Saves.validate(JSON.parse(JSON.stringify(baseline))));
  const resumed = V.resumeRound(recovered, recovered.liveLog);
  assert.equal(resumed.entries[entry].match.rules.football.equilibrium, false);
  const results = resumed.entries.map(item => item.match ? item.match.runToEnd() : item.quick);
  assert.equal(createHash('sha256').update(JSON.stringify(results)).digest('hex'),
    '1f0f8eb70e79f6deb28d1bab2151c1718048352df30faefdb900d4379b1f5a4d');
});

test('mover um atleta para vaga livre no intervalo preserva nota, regras e lateralidade', () => {
  const match = new M.Match(matchOptions());
  while (match.phase !== 'half_time') match.step();
  const old = V.liveSquad(match, 'home');
  const rival = V.liveSquad(match, 'away');
  const chosen = old.onPitch.find(item => item.slotPos !== 'GOL');
  const vacancy = old.free[0];
  V.liveDecide(match, 'home', { place: { id: chosen.id, key: vacancy.key } });
  const updated = V.liveSquad(match, 'home');
  assert.equal(updated.onPitch.find(item => item.id === chosen.id).key, vacancy.key);
  assert.ok(updated.onPitch.every(item => Number.isFinite(item.rating)));
  assert.equal(V.liveSquad(match, 'away').formation, rival.formation);
  assert.throws(() => V.liveDecide(match, 'home', { place: { id: rival.onPitch[1].id, key: updated.free[0].key } }), /não está em campo/);
});

test('vaga do expulso fica livre: outro titular pode ir para a posição dele', () => {
  const match = new M.Match(matchOptions());
  while (match.phase !== 'half_time') match.step();
  const before = V.liveSquad(match, 'home');
  const expelled = before.onPitch.find(item => item.slotPos !== 'GOL');
  match.card(match.states.get(expelled.id), 'red');
  const after = V.liveSquad(match, 'home');
  const vacancy = after.free.find(spot => spot.key === expelled.key);
  assert.ok(vacancy && vacancy.vacant, 'a vaga do expulso aparece livre');
  const mover = after.onPitch.find(item => item.slotPos !== 'GOL' && item.key !== expelled.key);
  V.liveDecide(match, 'home', { place: { id: mover.id, key: expelled.key } });
  const moved = V.liveSquad(match, 'home');
  assert.equal(moved.onPitch.length, 10);
  assert.equal(moved.onPitch.find(item => item.id === mover.id).key, expelled.key);
  assert.ok(moved.free.some(spot => spot.key === mover.key && spot.vacant), 'a vaga antiga fica vazia');
  assert.throws(() => V.liveDecide(match, 'home', { place: { id: moved.onPitch.find(i => i.slotPos !== 'GOL' && i.id !== mover.id).id, key: expelled.key } }), /ocupada/);
});

test('expulso não puxa para o lado quem sobrou: o zagueiro vai de verdade para o centro', () => {
  const match = new M.Match(matchOptions());
  while (match.phase !== 'half_time') match.step();
  const before = V.liveSquad(match, 'home');
  const left = before.onPitch.find(item => item.key === 'zag-e'), right = before.onPitch.find(item => item.key === 'zag-d');
  assert.ok(left && right, 'time com dois zagueiros');
  match.card(match.states.get(left.id), 'red');
  V.liveDecide(match, 'home', { place: { id: right.id, key: 'zag-c' } });
  const after = V.liveSquad(match, 'home');
  const moved = after.onPitch.find(item => item.id === right.id);
  assert.equal(moved.key, 'zag-c');
  assert.equal(moved.x, 50);
  assert.equal(M.FORMATIONS[after.formation][moved.slot].x, 50, 'o motor também joga com ele no centro');
  assert.ok(after.free.some(spot => spot.key === 'zag-e' && spot.vacant));
});

test('rodada da projeção da Fase 02.1 preserva os eventos após o núcleo territorial', () => {
  const state = V.createCareer(catalog, ['BRA', 'ARG'], [{ name: 'Legado', clubId: 'bra-1-1' }], 'equilibrium-old-replay');
  const engine = 'v2-football-3';
  const entry = V.beginRound(state, engine).entries.findIndex(item => item.match);
  state.liveLog = { engine, week: state.week, year: state.year, tick: 1100,
    decisions: [{ entry, side: 'home', tick: 425, change: { instructions: { linha: 5 } } }] };
  const resumed = V.resumeRound(state, V2Saves.validate(state).liveLog);
  const results = resumed.entries.map(item => item.match ? item.match.runToEnd() : item.quick);
  assert.equal(createHash('sha256').update(JSON.stringify(results)).digest('hex'),
    'fc42c4ea8eecbc52c8477853140d6365fefb5d597dc80e84eb0b1fc4925e0149');
});

test('novas rodadas dispensam bônus de atributos e a revisão 5 retoma uma partida salva', () => {
  const state = V.createCareer(catalog, ['BRA'], [{ name: 'Atual', clubId: 'bra-1-1' }], 'vantagem-treinador');
  const round = V.beginRound(state);
  const index = round.entries.findIndex(item => item.match);
  assert.equal(round.engine, V.engineVersion);
  assert.ok(round.entries.every(item => !item.edge));
  const old = V.beginRound(state, 'v2-football-5');
  assert.ok(old.entries[index].edge.points >= .5);
  assert.equal(old.entries.filter(item => item.edge).length, 1);
  for (const engine of ['v2-football-5', V.engineVersion]) {
    state.liveLog = { engine, week: state.week, year: state.year, tick: 600, decisions: [] };
    const recovered = V.prepareState(V2Saves.validate(JSON.parse(JSON.stringify(state))));
    const resumed = V.resumeRound(recovered, recovered.liveLog);
    const results = resumed.entries.map(item => item.match ? item.match.runToEnd() : item.quick);
    if (engine === 'v2-football-5') {
      assert.equal(createHash('sha256').update(JSON.stringify(results)).digest('hex'),
        '932ba51ba2395f8cfaa011292adae5402e1229da7ba28a0519ecad5b2e4600b0');
    } else {
      assert.deepEqual(results[index], round.entries[index].match.runToEnd());
    }
  }
});
