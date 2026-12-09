'use strict';
// Afinidade tática: o conhecimento do treinador cresce com o esquema que ele usa e vai junto para outro clube;
// o entrosamento é do elenco e fica no clube. O bônus é limitado.
const assert = require('node:assert/strict');
const test = require('node:test');
require('../src/engine.js');
require('../src/saves.js');

const catalog = V2.defaultCatalog();
const clubsOf = code => Object.keys(catalog.clubs).filter(id => catalog.clubs[id].country === code && catalog.clubs[id].division === 1);
const roundTrip = state => V2.prepareState(V2Saves.validate(JSON.parse(JSON.stringify(state))));

test('conhecimento cresce a cada jogo com a mesma formação e sobrevive ao save', () => {
  const [mine] = clubsOf('BRA');
  let state = V2.createCareer(catalog, ['BRA'], [{ name: 'Ana', clubId: mine }], 7);
  const shape = V2.tacticShape(state.clubs[mine].tactic.formation), style = state.clubs[mine].tactic.style;
  const seen = [];
  for (let week = 0; week < 6; week++) {
    V2.submitTurn(state);
    state = roundTrip(state);
    seen.push(state.coaches[0].know?.f?.[shape] || 0);
  }
  assert.ok(seen.at(-1) > 0, 'aprendeu a formação');
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i] >= seen[i - 1], 'nunca diminui');
  assert.ok(state.coaches[0].know.s[style] > 0, 'aprendeu o estilo');
  assert.ok(seen.at(-1) <= 100);
  const affinity = V2.tacticAffinity(state, state.clubs[mine]);
  assert.ok(affinity.know > 0 && affinity.sync > 0 && affinity.total > 0);
});

test('o conhecimento vai com o treinador; o entrosamento fica no clube', () => {
  const [first, second] = clubsOf('BRA');
  const state = V2.createCareer(catalog, ['BRA'], [{ name: 'Ana', clubId: first }], 11);
  for (let week = 0; week < 8; week++) V2.submitTurn(state);
  const before = V2.tacticAffinity(state, state.clubs[first]);
  // Muda de clube (como ao aceitar uma proposta) e usa o mesmo esquema no novo time.
  const fresh = state.clubs[second];
  fresh.tactic.formation = state.clubs[first].tactic.formation;
  fresh.tactic.style = state.clubs[first].tactic.style;
  delete fresh.tactic.grid;
  state.coaches[0].clubId = second;
  const after = V2.tacticAffinity(state, fresh);
  assert.equal(after.know, before.know, 'conhecimento igual no novo clube');
  assert.ok(after.sync < before.sync, 'entrosamento recomeça com o elenco novo');
  // O clube antigo, agora sem o treinador, mantém o entrosamento mas perde o conhecimento.
  const left = V2.tacticAffinity(state, state.clubs[first]);
  assert.equal(left.know, 0);
  assert.equal(left.sync, before.sync);
});

test('bônus limitado e save com conhecimento inválido é recusado', () => {
  const [mine] = clubsOf('BRA');
  const state = V2.createCareer(catalog, ['BRA'], [{ name: 'Ana', clubId: mine }], 3);
  state.coaches[0].know = { f: Object.fromEntries(Object.keys(V2.SHAPES).map(id => [id, 100])), s: Object.fromEntries(Object.keys(V2.playStyles).map(id => [id, 100])) };
  const max = V2.tacticAffinity(state, state.clubs[mine]);
  assert.ok(max.points > 0 && max.points <= 3.25, 'no máximo 3,25 pontos nos atributos');
  assert.ok(max.know === 100);
  const bad = JSON.parse(JSON.stringify(state));
  bad.coaches[0].know.f['4-4-2'] = 900;
  assert.throws(() => V2Saves.validate(bad), /inválidos/);
});
