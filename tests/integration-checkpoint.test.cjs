'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
require('../src/engine.js');
require('../src/saves.js');

function career() {
  return V2.createCareer(V2.defaultCatalog(), ['BRA', 'ARG'], [{ name: 'Treinadora', clubId: 'bra-1-1' }], 'economia-integrada');
}

function endOfSeason(state, extraWeeks = 0) {
  state.lastWeek += extraWeeks;
  state.week = state.lastWeek;
  V2.finishRound(state, { year: state.year, week: state.week, entries: [] });
  return Object.fromEntries(Object.values(state.clubs).filter(club => !club.guest).map(club => [club.id, club.book.premios]));
}

test('premiação doméstica independe de datas alheias à liga e distribui parte comum aos clubes', () => {
  const state = career();
  const baseline = structuredClone(state);
  const prizes = endOfSeason(state);
  const extended = endOfSeason(baseline, 20);
  assert.deepEqual(extended, prizes);
  const amounts = Object.entries(prizes).filter(([id]) => state.clubs[id].country === 'BRA' && state.clubs[id].division === 1).map(([, amount]) => amount);
  assert.ok(Math.min(...amounts) > 0);
  assert.ok(Math.max(...amounts) / Math.min(...amounts) <= 1.51);
});

test('save anterior conserva as regras já em vigor e começa a temporada seguinte sem novos créditos fixos', () => {
  const state = career();
  delete state.financeEdition;
  const legacy = V2.prepareState(V2Saves.validate(JSON.parse(JSON.stringify(state))));
  const prizes = endOfSeason(legacy);
  assert.equal(prizes['bra-1-1'], Math.round(legacy.lastWeek * legacy.leagues['BRA-1'].tv * .5 / 1000) * 1000);
  const budgets = Object.fromEntries(Object.entries(legacy.clubs).map(([id, club]) => [id, club.budget]));
  V2.nextSeason(legacy);
  assert.equal(legacy.financeEdition, 1);
  assert.deepEqual(Object.fromEntries(Object.entries(legacy.clubs).map(([id, club]) => [id, club.budget])), budgets);
  V2Saves.validate(legacy);
});
