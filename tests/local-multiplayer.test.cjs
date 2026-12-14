'use strict';
// Fase 05: multiplayer local (hot seat). Rodadas completas com 1 a 10 treinadores, intervenções individuais,
// confrontos diretos, salvar e retomar no meio da partida e resultados persistidos sem duplicação.

const assert = require('node:assert/strict');
const test = require('node:test');
require('../src/engine.js');
require('../src/saves.js');

const catalog = V2.defaultCatalog();
const COUNTRIES = ['BRA', 'ARG', 'ENG', 'ESP', 'FRA', 'ITA', 'GER', 'POR', 'NED', 'MEX'];
const firstClub = code => Object.keys(catalog.clubs).find(id => catalog.clubs[id].country === code && catalog.clubs[id].division === 1);
const roundTrip = state => V2.prepareState(V2Saves.validate(JSON.parse(JSON.stringify(state))));

// Mesmo laço da tela ao vivo: o relógio avança em passos e cada partida humana para no intervalo.
function stepAll(round, until, stopAtBreak, breaks) {
  for (const [index, entry] of round.entries.entries()) {
    if (!entry.match) continue;
    const wait = () => stopAtBreak && entry.match.phase === 'half_time' && (breaks[index] || 0) < entry.match.period;
    while (!entry.match.finished && entry.match.tick < until && !wait()) entry.match.step();
  }
}
const sideOf = (entry, clubId) => entry.fixture.home === clubId ? 'home' : entry.fixture.away === clubId ? 'away' : null;

// Joga uma rodada ao vivo com intervenções: no intervalo, cada treinador (na ordem de criação) troca um jogador
// do próprio time. Se `crashAt` vier, o "jogo fecha" nesse tick e a rodada é refeita a partir do save.
function playLiveRound(state, { crashAt = null } = {}) {
  let outcome = null;
  for (let i = 0; i < state.coaches.length; i++) {
    assert.equal(state.activeCoach, i, 'a vez segue a ordem de criação');
    const week = state.week;
    outcome = V2.submitTurn(state, { live: true });
    if (i < state.coaches.length - 1) {
      assert.equal(outcome, null);
      assert.equal(state.week, week, 'nenhuma rodada antes da última confirmação');
      assert.throws(() => { state.activeCoach--; V2.submitTurn(state, { live: true }); }, /já apresentou/);
      state.activeCoach++;
      state = roundTrip(state);
    }
  }
  let round = outcome.round;
  const log = { year: round.year, week: round.week, engine: round.engine, tick: 0, decisions: [] };
  state.liveLog = log;
  assert.throws(() => V2.submitTurn(state, { live: true }), /andamento/);
  const breaks = {};
  let tick = 0;
  while (round.entries.some(entry => entry.match && !entry.match.finished) && tick < 200 * 60) {
    tick += 60;
    stepAll(round, tick, true, breaks);
    // Intervalos simultâneos: todos os jogos humanos param e cada treinador decide na sua vez.
    const queue = [];
    round.entries.forEach((entry, index) => {
      if (!entry.match || entry.match.phase !== 'half_time' || (breaks[index] || 0) >= entry.match.period) return;
      for (const [coachIndex, coach] of state.coaches.entries()) {
        const side = sideOf(entry, coach.clubId) || sideOf(entry, coach.nation && 'sel:' + coach.nation);
        if (side) queue.push({ coachIndex, index, side });
      }
    });
    queue.sort((a, b) => a.coachIndex - b.coachIndex);
    for (const { index, side } of queue) {
      const entry = round.entries[index];
      const other = side === 'home' ? 'away' : 'home';
      const rival = JSON.stringify(V2.liveSquad(entry.match, other).onPitch.map(item => item.id));
      const squad = V2.liveSquad(entry.match, side);
      const out = squad.onPitch.find(item => item.slotPos !== 'GOL'), sub = squad.bench.find(item => item.player.position !== 'GOL');
      if (out && sub && squad.subsLeft > 0) {
        V2.liveDecide(entry.match, side, { sub: { out: out.id, in: sub.id } });
        log.decisions.push({ entry: index, side, change: { sub: { out: out.id, in: sub.id } }, tick: entry.match.tick });
      }
      V2.liveDecide(entry.match, side, { mentality: 'ofensiva' });
      log.decisions.push({ entry: index, side, change: { mentality: 'ofensiva' }, tick: entry.match.tick });
      // A decisão de um treinador não mexe no time do outro.
      assert.equal(JSON.stringify(V2.liveSquad(entry.match, other).onPitch.map(item => item.id)), rival);
    }
    for (const { index } of queue) breaks[index] = round.entries[index].match.period;
    log.tick = tick;
    log.progress = round.entries.map((entry, index) => ({ tick: entry.match?.tick || 0, breakPeriod: breaks[index] || 0, checkedEvents: entry.match?.events.length || 0 }));
    if (crashAt !== null && tick === crashAt) {
      // Fechamento inesperado: só o que estava no save sobrevive; o motor refaz a rodada com as mesmas decisões.
      state = roundTrip(state);
      round = V2.resumeRound(state, state.liveLog);
      crashAt = null;
    }
  }
  return { state, round, log };
}

function checkPersisted(state, round, weekBefore) {
  const results = state.results.filter(result => result.week === weekBefore);
  assert.equal(results.length, round.entries.length, 'um resultado por partida');
  assert.equal(new Set(results.map(result => result.id)).size, results.length, 'nenhum resultado duplicado');
  for (const league of Object.values(state.leagues)) {
    const games = Object.values(league.table).map(row => row.games);
    assert.ok(Math.max(...games) - Math.min(...games) <= 1, 'tabela sem jogo contado duas vezes: ' + league.id);
  }
  assert.deepEqual(state.ready, []);
  assert.equal(state.activeCoach, 0);
}

test('carreira nova aceita até 5 treinadores; saves antigos com até 10 continuam jogando', () => {
  const people = n => COUNTRIES.slice(0, n).map((code, i) => ({ name: 'Técnico ' + (i + 1), clubId: firstClub(code) }));
  assert.equal(V2.MAX_COACHES, 5);
  assert.ok(V2.createCareer(catalog, COUNTRIES, people(5), 'f05-cinco').coaches.length === 5);
  assert.throws(() => V2.createCareer(catalog, COUNTRIES, people(6), 'f05-seis'), /cinco treinadores/);
});

test('rodadas completas com 1 a 10 treinadores em dez países, com intervalos e intervenções (6 a 10: saves antigos)', () => {
  for (let count = 1; count <= 10; count++) {
    let state = V2.createCareer(catalog, COUNTRIES, COUNTRIES.slice(0, count).map((code, i) => ({ name: 'Técnico ' + (i + 1), clubId: firstClub(code) })), 'f05-' + count, count > 5 ? { maxCoaches: 10 } : {});
    for (let r = 0; r < 2; r++) {
      const week = state.week;
      const played = playLiveRound(state);
      state = played.state;
      const humans = V2.humanTeams(state);
      assert.ok(played.round.entries.filter(entry => entry.match).every(entry => humans.has(entry.fixture.home) || humans.has(entry.fixture.away)));
      V2.finishRound(state, played.round);
      delete state.liveLog;
      state = roundTrip(state);
      checkPersisted(state, played.round, week);
      assert.throws(() => V2.finishRound(state, played.round), /encerrada/);
    }
  }
});

test('fechamento no meio da partida retoma relógios, placares e decisões sem duplicar resultados', () => {
  const coaches = ['BRA', 'ENG', 'ESP', 'ITA'].map((code, i) => ({ name: 'T' + i, clubId: firstClub(code) }));
  const straight = V2.createCareer(catalog, COUNTRIES, coaches, 'f05-crash');
  const a = playLiveRound(straight);
  const scoreA = a.round.entries.filter(e => e.match).map(e => { const v = V2.liveView(e.match); return [v.home.goals, v.away.goals, e.match.events.length]; });
  for (const crashAt of [30 * 60, 50 * 60, 80 * 60]) {
    const again = V2.createCareer(catalog, COUNTRIES, coaches, 'f05-crash');
    const b = playLiveRound(again, { crashAt });
    const scoreB = b.round.entries.filter(e => e.match).map(e => { const v = V2.liveView(e.match); return [v.home.goals, v.away.goals, e.match.events.length]; });
    assert.deepEqual(scoreB, scoreA, 'retomada no tick ' + crashAt);
    const week = b.state.week;
    V2.finishRound(b.state, b.round);
    checkPersisted(b.state, b.round, week);
  }
});

test('confronto direto entre dois treinadores é simulado uma única vez e cada um controla só o seu lado', () => {
  const state = V2.createCareer(catalog, ['BRA'], [{ name: 'A', clubId: 'bra-1-1' }, { name: 'B', clubId: 'bra-1-2' }], 'f05-direto');
  let guard = 0;
  while (!V2.beginRound(state).entries.some(e => e.match && [e.fixture.home, e.fixture.away].sort().join() === 'bra-1-1,bra-1-2') && guard++ < 60) { V2.submitTurn(state); V2.submitTurn(state); }
  const before = state.week;
  V2.submitTurn(state, { live: true });
  const { round } = V2.submitTurn(state, { live: true });
  const direct = round.entries.filter(e => e.match && [e.fixture.home, e.fixture.away].sort().join() === 'bra-1-1,bra-1-2');
  assert.equal(direct.length, 1);
  assert.equal(round.entries.filter(e => e.fixture.home === 'bra-1-1' || e.fixture.away === 'bra-1-1').length, 1);
  assert.equal(direct[0].edge, undefined, 'sem vantagem entre dois humanos');
  const entry = direct[0];
  while (entry.match.phase !== 'half_time' && !entry.match.finished) entry.match.step();
  const awayIds = V2.liveSquad(entry.match, 'away').onPitch.map(p => p.id).join(), awayShape = V2.liveSquad(entry.match, 'away').formation;
  V2.liveDecide(entry.match, 'home', { formation: '3-5-2' });
  assert.equal(V2.liveSquad(entry.match, 'away').onPitch.map(p => p.id).join(), awayIds);
  assert.equal(V2.liveSquad(entry.match, 'away').formation, awayShape);
  V2.finishRound(state, round);
  assert.equal(state.results.filter(r => r.week === before && (r.home === 'bra-1-1' || r.away === 'bra-1-1')).length, 1);
});

test('treinadores em divisões diferentes, sem clube e com seleção seguem a ordem e confirmam a rodada', () => {
  let state = V2.createCareer(catalog, ['BRA', 'ARG'], [
    { name: 'Serie A', clubId: 'bra-1-1' }, { name: 'Serie B', clubId: 'bra-2-1' }, { name: 'Argentina', clubId: 'arg-1-1' }], 'f05-mix');
  // Demitido: fica sem clube, mas mantém a vez e confirma normalmente.
  state.coaches[1].clubId = null;
  state.coaches[1].fired = { clubId: 'bra-2-1', year: state.year, week: state.week };
  state = roundTrip(state);
  assert.equal(V2.submitTurn(state, { live: true }), null);
  assert.equal(V2.submitTurn(state, { live: true }), null);
  assert.equal(state.activeCoach, 2);
  const { round } = V2.submitTurn(state, { live: true });
  assert.ok(!round.entries.some(e => e.match && (e.fixture.home === 'bra-2-1' || e.fixture.away === 'bra-2-1')), 'o ex-clube volta para a CPU');
  V2.finishRound(state, round);
  assert.equal(state.activeCoach, 0);
  // Treinador contratado entre turnos mantém a confirmação feita antes da troca.
  state.jobOffers.push({ id: 'oferta-teste', coach: 1, clubId: 'bra-2-3', deadline: 1e9 });
  V2.submitTurn(state, { live: true });
  V2.submitTurn(state, { live: true });
  assert.equal(state.activeCoach, 2);
  V2.acceptJob(state, 'oferta-teste');
  assert.ok(V2.turnDone(state, 1));
  const next = V2.submitTurn(state, { live: true });
  assert.ok(next.round.entries.some(e => e.match && (e.fixture.home === 'bra-2-3' || e.fixture.away === 'bra-2-3')));
});

test('virada de temporada com vários treinadores reinicia os turnos', () => {
  let state = V2.createCareer(catalog, ['BRA', 'ARG'], [{ name: 'A', clubId: 'bra-1-1' }, { name: 'B', clubId: 'arg-1-1' }, { name: 'C', clubId: 'bra-2-2' }], 'f05-virada');
  let guard = 0;
  while (!state.complete && guard++ < 400) {
    if (!V2.humanPlays(state)) { V2.skipQuietWeeks(state); continue; }
    V2.submitTurn(state); V2.submitTurn(state); V2.submitTurn(state);
  }
  assert.ok(state.complete);
  state = roundTrip(state);
  V2.nextSeason(state);
  assert.equal(state.activeCoach, 0);
  assert.deepEqual(state.ready, []);
  assert.equal(state.week, 1);
  state.coaches.forEach((coach, index) => assert.equal(coach.name, ['A', 'B', 'C'][index], 'ordem preservada'));
});

test('treinador de clube e de seleção joga a Copa ao vivo com outro treinador na mesma rodada', () => {
  const c = V2.defaultCatalog();
  for (const club of Object.values(c.clubs)) club.players.forEach((p, i) => { p.nat = i % 7 === 0 ? ['BRA', 'ARG', 'ESP', 'FRA'][i % 4] : club.country; });
  let state = V2.createCareer(c, ['BRA', 'ARG'], [{ name: 'Clube', clubId: 'bra-1-1' }, { name: 'Seleção', clubId: 'arg-1-1' }], 'f05-selecao');
  if (!state.cups.WC) return; // Copa do Mundo só em ano de Copa
  while (state.week < V2.nationOfferWeek(state)) { V2.submitTurn(state); V2.submitTurn(state); }
  const offer = state.jobOffers.find(o => o.nation && o.coach === 1) || state.jobOffers.find(o => o.nation);
  offer.coach = 1;
  V2.acceptJob(state, offer.id);
  const nation = 'sel:' + state.coaches[1].nation;
  let guard = 0, played = 0;
  while (!state.complete && guard++ < 200 && played < 2) {
    const plays = V2.cupFixtures(state).some(f => f.home === nation || f.away === nation);
    if (!plays) { V2.submitTurn(state); V2.submitTurn(state); continue; }
    const week = state.week;
    const live = playLiveRound(state);
    state = live.state;
    const mine = live.round.entries.filter(e => e.match && (e.fixture.home === nation || e.fixture.away === nation));
    assert.equal(mine.length, 1, 'a seleção joga uma vez na rodada, ao vivo');
    V2.finishRound(state, live.round);
    delete state.liveLog;
    state = roundTrip(state);
    checkPersisted(state, live.round, week);
    played++;
  }
  assert.ok(played > 0, 'a seleção entrou em campo');
});
