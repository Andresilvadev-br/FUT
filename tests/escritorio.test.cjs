'use strict';
// Relações e pressão: diretoria, torcida, imprensa, elenco, metas, entrevistas, reuniões e promessas.
const test = require('node:test');
const assert = require('node:assert/strict');
require('../src/engine.js');
require('../src/saves.js');

const base = V2.defaultCatalog();
const career = (coaches, seed = 'escritorio') => V2.createCareer(base, ['BRA'], coaches, seed);
const play = state => { for (let i = 0; i < state.coaches.length; i++) V2.submitTurn(state); };

test('início de trabalho: meta da diretoria e reunião com opções; prometer mais registra a promessa', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-3' }]);
  const view = V2.officeView(state, 0);
  assert.ok(view.goal && view.goal.rank >= 1 && view.goal.text);
  assert.equal(view.pending?.type, 'board');
  assert.equal(view.pending.kind, 'inicio');
  const before = view.board, rank = view.goal.rank;
  V2.answerBoard(state, 0, 'ambicao');
  const after = V2.officeView(state, 0);
  assert.ok(after.board > before);
  assert.equal(after.goal.rank, Math.max(1, rank - 1));
  assert.equal(after.promises.length, 1);
  assert.equal(after.pending, null);
});

test('entrevista: cada postura mexe em relações diferentes e no moral do elenco', () => {
  const effects = {};
  for (const stance of ['diplomatico', 'confiante', 'humilde', 'defensivo', 'critico', 'provocador']) {
    const state = career([{ name: 'A', clubId: 'bra-1-3' }], 'press-' + stance);
    V2.answerBoard(state, 0, 'aceitar');
    const office = state.coaches[0].office;
    office.pending = { type: 'press', id: 'x', week: state.week, topic: 'derrota', question: 'q', options: [{ id: stance, label: stance, text: 't' }] };
    const before = { ...V2.officeView(state, 0) }, conf = state.clubs['bra-1-3'].players.map(p => p.confidence || 0);
    V2.answerPress(state, 0, stance);
    const after = V2.officeView(state, 0);
    effects[stance] = ['board', 'fans', 'press', 'squad'].map(key => Math.sign(after[key] - before[key])).join(',');
    const moved = state.clubs['bra-1-3'].players.some((p, i) => (p.confidence || 0) !== conf[i]);
    assert.equal(moved, ['confiante', 'humilde', 'defensivo', 'critico', 'provocador'].includes(stance), stance + ' moral');
    assert.ok(state.news[0].text.includes('coletiva'));
  }
  assert.ok(new Set(Object.values(effects)).size >= 5, 'posturas com efeitos distintos: ' + JSON.stringify(effects));
  // Contexto muda o peso: provocação rende mais torcida no clássico do que depois de uma derrota.
  assert.ok(V2.stanceEffect('classico', 'provocador').fans > V2.stanceEffect('derrota', 'provocador').fans);
  assert.ok(V2.stanceEffect('derrota', 'humilde').board > V2.stanceEffect('goleada', 'humilde').board);
});

test('crise: reunião de emergência, promessa de pontos avaliada depois e sem reagir a um jogo isolado', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-3' }]);
  V2.answerBoard(state, 0, 'aceitar');
  for (let i = 0; i < 4; i++) { play(state); const p = state.coaches[0].office.pending; if (p) state.coaches[0].office.pending = null; }
  const office = state.coaches[0].office;
  // Um único resultado não derruba a diretoria: a confiança anda no máximo uma fração por rodada.
  const steps = [];
  for (let i = 0; i < 3; i++) { const b = office.board; play(state); steps.push(Math.abs(office.board - b)); if (office.pending?.type === 'press') office.pending = null; }
  assert.ok(steps.every(step => step < 20), 'mudança suave: ' + steps);
  // Isola a reunião de crise da revisão trimestral (que tem prioridade se coincidir).
  office.goal.promised = true;
  office.board = 10; office.boardWeek = -20; office.pending = null; office.promises = [];
  play(state);
  assert.equal(office.pending?.kind, 'crise');
  V2.answerBoard(state, 0, 'pontos');
  const promise = office.promises.find(p => p.kind === 'pontos');
  assert.ok(promise && promise.done == null);
  for (let i = 0; i < 16 && promise.done == null && !state.complete; i++) { play(state); if (office.pending) office.pending = null; }
  assert.equal(typeof promise.done, 'boolean', 'promessa avaliada');
  assert.ok(office.log.some(entry => /Promessa (cumprida|quebrada)/.test(entry.text)));
});

test('tolerância por clube e save antigo sem escritório continua válido', () => {
  const values = Object.values(base.clubs).filter(c => c.country === 'BRA').map(c => V2.patienceOf(c));
  assert.ok(Math.min(...values) < Math.max(...values), 'clubes com paciências diferentes');
  const state = career([{ name: 'A', clubId: 'bra-1-3' }]);
  play(state);
  const old = JSON.parse(JSON.stringify(state));
  delete old.coaches[0].office;
  const loaded = V2Saves.validate(old);
  assert.ok(V2.officeView(loaded, 0).goal, 'escritório criado na hora para save antigo');
  play(loaded);
  const again = V2Saves.validate(JSON.parse(JSON.stringify(loaded)));
  assert.equal(again.coaches[0].office.clubId, 'bra-1-3');
});

test('temporada inteira com dois treinadores: relações dentro de 0–100 e reunião de início na temporada seguinte', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }, { name: 'B', clubId: 'bra-1-6' }], 'temporada');
  let presses = 0, guard = 0;
  while (!state.complete && guard++ < 200) {
    for (const [i] of state.coaches.entries()) {
      const pending = V2.officeView(state, i)?.pending;
      if (pending?.type === 'press') { presses++; V2.answerPress(state, i, ['diplomatico', 'confiante', 'humilde'][presses % 3]); }
      else if (pending?.type === 'board') V2.answerBoard(state, i, pending.options[0].id);
    }
    play(state);
    for (const [i, coach] of state.coaches.entries()) {
      const view = coach.clubId && V2.officeView(state, i);
      if (view) for (const key of ['board', 'fans', 'press', 'squad']) assert.ok(view[key] >= 0 && view[key] <= 100, key + ' ' + view[key]);
    }
  }
  assert.ok(state.complete);
  assert.ok(presses >= 1 && presses <= state.lastWeek, 'coletivas em alguns jogos, não em todos: ' + presses + '/' + state.lastWeek);
  V2.nextSeason(state);
  for (const [i, coach] of state.coaches.entries()) if (coach.clubId) assert.equal(V2.officeView(state, i).pending?.kind, 'inicio');
});
