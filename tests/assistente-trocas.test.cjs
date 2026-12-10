'use strict';
// Opção "Assistente faz as trocas": ligada por padrão; desligada, toda partida ao vivo do treinador começa
// com as trocas na mão dele, e a decisão fica no registro para a retomada refazer o mesmo jogo.

const test = require('node:test');
const assert = require('node:assert/strict');
require('../src/engine.js');
require('../src/saves.js');

const V = V2;
const teams = ['bra-1-1', 'bra-1-2'];
const career = () => V.createCareer(V.defaultCatalog(), ['BRA'], teams.map((clubId, i) => ({ clubId, name: 'Treinador ' + i })), 'motor-unico');
const humanSides = (state, entry) => ['home', 'away'].filter(side => teams.includes(entry.fixture[side]));

test('assistente ligado por padrão não muda nada', () => {
  const state = career();
  assert.equal(V.assistantSubsOn(state.coaches[0]), true);
  const round = V.beginRound(state);
  assert.deepEqual(V.assistantOff(state, round), []);
  for (const entry of round.entries.filter(item => item.match)) for (const side of humanSides(state, entry)) assert.equal(entry.match.teams[side].ai, true);
});

test('desligado nas Opções vale para todas as partidas do treinador e sobrevive à retomada', () => {
  let state = career();
  assert.equal(V.setAssistantSubs(state, 0, false), false);
  state = V.prepareState(V2Saves.validate(JSON.parse(JSON.stringify(state))));
  assert.equal(V.assistantSubsOn(state.coaches[0]), false);
  assert.equal(V.assistantSubsOn(state.coaches[1]), true);
  const round = V.beginRound(state);
  const decisions = V.assistantOff(state, round);
  assert.ok(decisions.length >= 1);
  for (const entry of round.entries.filter(item => item.match)) {
    for (const side of humanSides(state, entry)) assert.equal(entry.match.teams[side].ai, entry.fixture[side] !== teams[0]);
  }
  const log = { year: state.year, week: state.week, engine: round.engine, tick: 0, decisions };
  const resumed = V.resumeRound(state, log);
  const index = decisions[0].entry;
  assert.equal(resumed.entries[index].match.teams[decisions[0].side].ai, false);
});
