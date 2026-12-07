'use strict';
// Integração do motor do BRASFC original com a carreira do BRASFC V2.
const assert = require('node:assert/strict');
const test = require('node:test');
require('../src/engine.js');

const base = V2.defaultCatalog();
const career = (coaches, seed = 'integra') => V2.createCareer(base, ['BRA', 'ARG'], coaches, seed);
const round = (state) => { let latest = null; for (let i = 0; i < state.coaches.length; i++) latest = V2.submitTurn(state) || latest; return latest; };

test('jogos com treinador humano usam o motor completo; os demais, o modelo rápido do BRASFC', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }]);
  round(state);
  const week = state.results.filter((r) => r.week === 1);
  const mine = week.find((r) => r.home === 'bra-1-1' || r.away === 'bra-1-1');
  assert.equal(mine.engine, 'completo');
  assert.ok(mine.stats.home.passes > 100 && mine.stats.home.possession + mine.stats.away.possession === 100);
  assert.equal(mine.events.length, mine.hg + mine.ag);
  assert.ok(week.filter((r) => r !== mine).every((r) => r.engine === 'rapido'));
  assert.equal(state.engine, V2.engineVersion);
});

test('a mesma carreira com a mesma semente produz os mesmos resultados', () => {
  const a = career([{ name: 'A', clubId: 'bra-1-1' }], 'det'), b = career([{ name: 'A', clubId: 'bra-1-1' }], 'det');
  for (let i = 0; i < 3; i++) { round(a); round(b); }
  assert.deepEqual(a.results.map((r) => [r.hg, r.ag, r.events.length]), b.results.map((r) => [r.hg, r.ag, r.events.length]));
});

test('escalação sai em ordem de slot da formação, com 11 disponíveis e goleiro no gol', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }]);
  const club = state.clubs['bra-1-1'];
  for (const formation of Object.keys(V2.formations)) {
    club.tactic.formation = formation;
    const lineup = V2.lineUp(club);
    assert.equal(lineup.length, 11, formation);
    assert.equal(new Set(lineup.map((p) => p.id)).size, 11);
    assert.equal(lineup[0].pos, 'GOL', formation);
  }
});

test('lesionados e suspensos ficam fora; a suspensão é cumprida e a lesão se recupera', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }]);
  const club = state.clubs['bra-1-1'];
  const [first, second] = V2.lineUp(club);
  first.ban = 1; second.injury = 2;
  club.tactic.starters = club.players.slice(0, 11).map((p) => p.id);
  const lineup = V2.lineUp(club);
  assert.ok(!lineup.includes(first) && !lineup.includes(second));
  assert.equal(lineup.length, 11);
  round(state);
  assert.equal(first.ban, 0, 'cumpriu um jogo');
  assert.equal(second.injury, 1, 'uma rodada a menos');
  const fresh = state.clubs['bra-1-1'].players.find((p) => p.injury > 0 && p !== second);
  if (fresh) assert.ok(fresh.injury >= 1, 'lesão nova não é descontada na mesma rodada');
});

test('cartões, lesões e notas do motor chegam aos atletas', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }, { name: 'B', clubId: 'arg-1-1' }], 'disciplina');
  for (let i = 0; i < 8; i++) round(state);
  const players = ['bra-1-1', 'arg-1-1'].flatMap((id) => state.clubs[id].players);
  assert.ok(players.some((p) => p.apps > 0 && p.ratingSum / p.apps >= 3 && p.ratingSum / p.apps <= 10));
  assert.ok(players.some((p) => p.assists > 0));
  const full = state.results.filter((r) => r.engine === 'completo');
  const goals = full.reduce((s, r) => s + r.hg + r.ag, 0);
  const tracked = players.reduce((s, p) => s + p.goals, 0);
  assert.ok(tracked <= state.results.reduce((s, r) => s + r.hg + r.ag, 0) && goals > 0);
  assert.ok(full.some((r) => r.moments.some((m) => m.type === 'yellow')));
});

test('saves antigos (tática de estilo único, sem posição detalhada) são convertidos', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }]);
  const old = JSON.parse(JSON.stringify(state));
  for (const club of Object.values(old.clubs)) {
    club.tactic = { formation: '4-4-2', mentality: 'Ofensiva', intensity: 'Alta', starters: [] };
    for (const p of club.players) { delete p.pos; delete p.injury; delete p.ban; delete p.assists; }
  }
  delete old.engine;
  V2.prepareState(old);
  const club = old.clubs['bra-1-1'];
  assert.equal(club.tactic.mentality, 'ofensiva');
  assert.equal(club.tactic.style, 'vertical');
  assert.ok(club.players.every((p) => V2.coarseOf[p.pos] === p.position));
  assert.ok(round(old));
});

test('clubes da IA têm perfis de treinador diferentes', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }]);
  const ai = Object.values(state.clubs).filter((c) => c.id !== 'bra-1-1');
  assert.ok(new Set(ai.map((c) => c.tactic.coach)).size >= 5);
  assert.ok(new Set(ai.map((c) => c.tactic.formation)).size >= 4);
  assert.equal(state.clubs['bra-1-1'].tactic.coach, undefined);
});

test('atributos do motor acompanham a força do atleta', () => {
  const p = { id: 'x:1', name: 'Teste', position: 'ATA', pos: 'ATA', skill: 60 };
  const low = V2.engineProfile(p).overall;
  const high = V2.engineProfile({ ...p, skill: 80 }).overall;
  assert.equal(low, 60);
  assert.equal(high, 80);
  assert.equal(Object.keys(V2.attributes(p).all).length, 27);
});

test('temporada completa com quatro treinadores e virada de ano', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }, { name: 'B', clubId: 'bra-2-1' }, { name: 'C', clubId: 'arg-1-1' }, { name: 'D', clubId: 'arg-2-2' }], 'quatro');
  while (!state.complete) round(state);
  V2.nextSeason(state);
  assert.equal(state.year, V2.YEAR + 1);
  assert.ok(Object.values(state.clubs).every((c) => c.players.every((p) => p.goals === 0 && p.apps === 0)));
  round(state);
  assert.equal(state.week, 2);
});
