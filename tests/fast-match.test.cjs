'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
require('../src/engine.js');
require('../src/saves.js');

const V = V2, M = V.motor;
const teams = ['bra-1-1', 'bra-1-2'];

function career() {
  return V.createCareer(V.defaultCatalog(), ['BRA'], teams.map((clubId, i) => ({ clubId, name: 'Treinador ' + i })), 'motor-unico');
}

function setups(state) {
  const [h, a] = teams.map(id => V.teamSetup(state.clubs[id]));
  return { home: h, away: a };
}

test('rodada atual usa o rápido e os quatro ritmos reproduzem os mesmos lances e números do resultado imediato', () => {
  const state = career();
  const round = V.beginRound(state);
  assert.ok(round.entries.some(entry => entry.match instanceof M.FastMatch));
  assert.ok(round.entries.some(entry => !entry.match && entry.quick.engine === 'rapido'));
  V.finishRound(state, round);
  assert.ok(state.results.every(result => result.engine === 'rapido' && result.simulation === V.engineVersion));
  const options = { ...setups(state), seed: 9459, context: { positionAware: true, aggregate: [0, 0], decider: true, extraTime: true } };
  const immediate = new M.FastMatch(options).runToEnd();
  assert.ok(immediate.events.some(event => event.type === 'shot'));
  assert.equal(immediate.stats.home.goals, immediate.homeGoals);
  assert.equal(immediate.stats.away.goals, immediate.awayGoals);
  for (const speed of [1, 2, 4, 8]) {
    const match = new M.FastMatch(options);
    for (let frame = 1; !match.finished; frame++) match.advanceTo(frame * speed * 9);
    assert.deepEqual(match.result(), immediate);
  }
});

test('uma mudança altera a execução futura, e save recupera troca e ajuste exatamente no mesmo tick', () => {
  const state = career();
  const entryIndex = V.beginRound(state).entries.findIndex(entry => entry.match);
  const original = V.beginRound(state).entries[entryIndex].match;
  assert.ok(original instanceof M.FastMatch);
  const side = 'home';
  original.advanceTo(1202);
  const previous = structuredClone(original.events);
  const player = original.onPitch(side).find(candidate => candidate.slot !== 0);
  const reserve = original.bench(side).find(candidate => candidate.position !== 'GOL');
  const plans = [
    { assistant: false },
    { sub: { out: player.id, in: reserve.id } },
    { instructions: { ...M.presetInstructions('equilibrada', 'posse'), pressao: 5 } }
  ];
  const decisions = plans.map(change => ({ entry: entryIndex, tick: original.tick, side, change }));
  for (const { change } of decisions) V.liveDecide(original, side, change);
  original.advanceTo(1899);
  assert.deepEqual(original.events.slice(0, previous.length), previous);
  assert.ok(original.onPitch(side).some(candidate => candidate.id === reserve.id));
  assert.equal(original.teams[side].instructions.pressao, 5);
  const log = { engine: V.engineVersion, year: state.year, week: state.week, tick: original.tick, decisions };
  state.liveLog = log;
  const recovered = V2Saves.validate(JSON.parse(JSON.stringify(state)));
  const resumed = V.resumeRound(recovered, recovered.liveLog).entries[entryIndex].match;
  assert.deepEqual(resumed.result(), original.result());
  const changed = original.runToEnd();
  assert.deepEqual(resumed.runToEnd(), changed);
  const withoutChanges = V.beginRound(state).entries[entryIndex].match.runToEnd();
  assert.notDeepEqual(withoutChanges.stats, changed.stats);
  assert.ok(!withoutChanges.events.some(event => event.type === 'sub' && event.player === reserve.id && event.tick < 1900));
});

test('a afinidade altera os atributos usados na simulação apenas para os clubes humanos', () => {
  const state = career();
  const [coach] = state.coaches;
  const club = state.clubs[coach.clubId];
  coach.know = { f: { [V.tacticShape(club.tactic.formation)]: 100 }, s: { [club.tactic.style]: 100 } };
  club.cohesion = 48;
  for (const player of club.players) player.matchFit = { [club.tactic.formation]: 14 };
  const followed = V.beginRound(state).entries.find(entry => entry.match && [entry.fixture.home, entry.fixture.away].includes(club.id));
  const side = followed.fixture.home === club.id ? 'home' : 'away';
  const base = followed.setups[side];
  const boosted = followed.match.options.prepare(side, base);
  assert.equal(V.tacticAffinity(state, club).points, 3.25);
  assert.ok(boosted.familiarity.execution > base.familiarity.execution);
  assert.ok(boosted.familiarity.setPieces > base.familiarity.setPieces);
  assert.ok(boosted.players[0].attributes.passe >= base.players[0].attributes.passe);
  const cpu = Object.values(state.clubs).find(team => !teams.includes(team.id) && !team.guest);
  cpu.cohesion = 48;
  assert.equal(V.tacticAffinity(state, cpu).points, 0);
});

test('o núcleo rápido só entra na prorrogação prevista pelo regulamento de um confronto empatado', () => {
  const options = { ...setups(career()), context: { positionAware: true, aggregate: [0, 0], decider: true } };
  let seed = 1, regulation;
  for (; seed <= 32; seed++) {
    regulation = new M.FastMatch({ ...options, seed }).runToEnd();
    if (regulation.homeGoals === regulation.awayGoals) break;
  }
  assert.ok(seed <= 32, 'encontrou um empate determinístico');
  const regEvents = regulation.events.filter(event => event.type === 'goal');
  const extended = new M.FastMatch({ ...options, seed, context: { ...options.context, extraTime: true } }).runToEnd();
  assert.ok(extended.events.some(event => event.type === 'extra_time'));
  assert.ok(extended.events.some(event => event.type === 'extra_second'));
  assert.ok(extended.durationTicks > regulation.durationTicks);
  assert.deepEqual(extended.events.filter(event => event.type === 'goal' && event.tick < regulation.durationTicks), regEvents);
});

test('goleiro não finaliza em jogada e só bate pênalti se for batedor de verdade', () => {
  const state = career();
  const { home, away } = setups(state);
  const keepers = new Set([home, away].flatMap(s => s.players.filter(p => p.position === 'GOL').map(p => p.id)));
  let penalties = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const result = new M.FastMatch({ home, away, seed, context: { positionAware: true } }).runToEnd();
    for (const event of result.events) if (event.type === 'shot') {
      if (event.data?.penalty) penalties++;
      assert.ok(!keepers.has(event.player), 'goleiro finalizou no seed ' + seed);
    }
  }
  assert.ok(penalties > 20, 'houve pênaltis: ' + penalties);
});
