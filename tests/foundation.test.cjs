'use strict';

const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const test = require('node:test');
require('../src/engine.js');
require('../src/packs.js');
require('../src/saves.js');

function serialLocks() {
  let tail = Promise.resolve();
  return { request(_key, action) {
    const current = tail.then(action);
    tail = current.catch(() => {});
    return current;
  } };
}

const catalog = V2.defaultCatalog();
const career = (coaches = [{ name: 'A', clubId: 'bra-1-1' }]) => V2.createCareer(catalog, ['BRA', 'ARG'], coaches, 'foundation', { maxCoaches: 10 }); // até 10: saves antigos

test('gravação atômica preserva o índice e a revisão anterior sob falta de espaço', async () => {
  const values = new Map();
  let fail = false;
  const storage = {
    getItem: key => values.get(key),
    setItem(key, value) {
      if (fail) throw new DOMException('disco cheio', 'QuotaExceededError');
      values.set(key, value);
    }
  };
  const locks = serialLocks();
  const store = V2Saves.local(storage, 'test:', locks);
  const state = career();
  const summary = { id: 'save' };
  await store.save('save', state, summary, null);
  const value = values.get('test:careers-v2');
  fail = true;
  state.clubs['bra-1-1'].budget -= 2500;
  await assert.rejects(store.save('save', state, summary, 1), { name: 'QuotaExceededError' });
  assert.equal(values.get('test:careers-v2'), value);
  assert.equal((await store.load('save')).revision, 1);

  fail = false;
  await store.save('save', state, summary, 1);
  const broken = JSON.parse(values.get('test:careers-v2'));
  broken['save:save'].state.clubs['bra-1-1'].players = null;
  values.set('test:careers-v2', JSON.stringify(broken));
  const recovered = await store.load('save');
  assert.ok(recovered.recovered);
  assert.equal(recovered.state.clubs['bra-1-1'].budget, state.clubs['bra-1-1'].budget + 2500);
  await store.save('save', recovered.state, summary, recovered.revision);
  assert.equal((await store.load('save')).recovered, false);
  assert.equal(JSON.parse(values.get('test:careers-v2'))['save-backup:save'].revision, 1);
});

test('escritas concorrentes detectam revisões antigas e a exclusão impede recriar o save', async () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
  const locks = serialLocks();
  const store = V2Saves.local(storage, 'test:', locks);
  const second = V2Saves.local(storage, 'test:', locks);
  const state = career();
  await store.save('a', state, { id: 'a' }, null);
  const results = await Promise.allSettled([store.save('a', state, { id: 'a' }, 1), second.save('a', state, { id: 'a' }, 1)]);
  assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
  assert.equal(results.filter(result => result.status === 'rejected').length, 1);
  await second.save('b', state, { id: 'b' }, null);
  assert.deepEqual((await store.list()).map(item => item.id), ['b', 'a']);
  await assert.rejects(second.remove('a', 1), /outra janela/);
  await second.remove('a', 2);
  await assert.rejects(store.save('a', state, { id: 'a' }, 2), /outra janela/);
  assert.deepEqual((await store.list()).map(item => item.id), ['b']);
});

test('fuzz de saves recusa referências quebradas, contas inválidas e revisões futuras', () => {
  const state = career();
  const mutations = [
    s => { s.coaches[0].clubId = 'ausente'; },
    s => { s.fixtures[0].away = s.fixtures[0].home; },
    s => { s.fixtures[0].comp = 'ausente'; },
    s => { s.clubs['bra-1-1'].budget = Number.POSITIVE_INFINITY; },
    s => { s.clubs['bra-1-1'].players[0].fitness = NaN; },
    s => { s.clubs['bra-1-1'].players[0].id = s.clubs['bra-1-1'].players[1].id; },
    s => { s.clubs['bra-1-1'].players[0].loan = { from: 'ausente' }; },
    s => { s.results = [null]; },
    s => { s.ready = ['bra-2-2']; },
    s => { s.liveLog = { year: s.year, week: s.week, tick: 1, decisions: [null] }; },
    s => { s.leagues['BRA-1'].table['bra-1-1'].points = 'três'; },
    s => { s.schema++; }
  ];
  for (const mutate of mutations) {
    const malformed = structuredClone(state);
    mutate(malformed);
    assert.throws(() => V2Saves.validate(malformed), /carreira/i);
  }
});

test('elenco reduzido chama juniores ou livres e não perde por W.O.', () => {
  const state = career();
  const club = state.clubs['bra-1-1'];
  club.players.slice(8).forEach(player => { player.injury = 2; });
  const before = club.players.length;
  const round = V2.beginRound(state);
  const entry = round.entries.find(({ fixture }) => fixture.home === club.id || fixture.away === club.id);
  assert.equal(entry.forfeit, undefined);
  assert.equal(entry.lineups[entry.fixture.home === club.id ? 'home' : 'away'].length, 11);
  assert.equal(club.players.filter(player => V2.available(player, entry.fixture)).length, 11);
  assert.equal(club.players.length, before + 3);
  assert.match(state.news[0].text, /W\.O\./);
});

test('liga e copa usam escalações e energia específicas da partida', () => {
  const state = career();
  const club = state.clubs['bra-1-1'];
  const fixture = state.fixtures.find(match => match.home === club.id || match.away === club.id);
  const player = V2.lineUp(club)[0];
  player.cupBans = { BRA: 1 };
  const cup = state.cups.BRA;
  cup.phases = [{ kind: 'ko', started: true, legs: 2, name: 'Teste', dates: [1, 2],
    ties: [{ a: fixture.home, b: fixture.away, ga: 0, gb: 0, legs: 0 }] }];
  const round = V2.beginRound(state);
  const [league, national] = round.entries.filter(({ fixture }) => fixture.home === club.id || fixture.away === club.id);
  const side = league.fixture.home === club.id ? 'home' : 'away';
  assert.ok(league.lineups[side].includes(player));
  assert.ok(!national.lineups[side].includes(player));
  assert.ok(national.match.teams[side].setup.players.every(item => item.condition === 88));
  assert.ok(V2.cupFixtures(state, true).some(match => match.comp === 'BRA' && match.week === 2));
});

test('teste de propriedades dos turnos com um a dez treinadores', () => {
  for (let count = 1; count <= 10; count++) {
    const ids = ['bra-1-1', 'bra-1-8', 'arg-1-1', 'arg-2-1', 'bra-2-1', 'bra-2-2', 'arg-1-4', 'bra-1-2', 'arg-2-3', 'bra-2-4'];
    let state = career(ids.slice(0, count).map((clubId, index) => ({ name: 'T' + index, clubId })));
    for (let i = 1; i < count; i++) {
      assert.equal(V2.submitTurn(state, { live: true }), null);
      assert.equal(state.week, 1);
      assert.equal(state.activeCoach, i);
      state = V2.prepareState(V2Saves.validate(JSON.parse(JSON.stringify(state))));
    }
    const { round } = V2.submitTurn(state, { live: true });
    assert.equal(new Set(round.entries.map(entry => entry.fixture.id)).size, round.entries.length);
    state.lastWeek = state.week;
    V2.finishRound(state, round);
    assert.equal(state.activeCoach, 0);
    assert.throws(() => V2.finishRound(state, round), /encerrada/);
  }
});

test('venda e empréstimo bloqueiam saída do penúltimo goleiro e entradas monetárias inválidas', () => {
  const state = career();
  const from = state.clubs['bra-1-1'], to = state.clubs['bra-1-2'];
  const keepers = from.players.filter(player => player.position === 'GOL');
  const keeper = keepers[0];
  from.players = from.players.filter(player => player.position !== 'GOL' || keepers.slice(0, 2).includes(player));
  assert.throws(() => V2.transfer(state, from.id, to.id, keeper.id, true), /cobertura/);
  const striker = from.players.find(player => player.position === 'ATA');
  assert.throws(() => V2.transfer(state, from.id, to.id, striker.id, false, Infinity), /inválido/);
  assert.throws(() => V2.lendPlayer(state, from.id, to.id, striker.id, 0.5, NaN), /inválida/);
  assert.ok(from.players.includes(striker));
  assert.equal(state.marketLedger.length, 0);
});

test('fuzz de ZIP recusa arquivos truncados e CSV com aspas incompletas', async () => {
  const source = await readFile('dist/test-fixtures/base.zip');
  for (let n = 1; n <= 90; n += 3) {
    const file = new Blob([source.subarray(0, source.length - n)]);
    await assert.rejects(V2Packs.fromFiles([file]));
  }
  assert.throws(() => V2Packs.csvRows('name,position\n"Teste,GK'), /aspas/);
});

test('fallback sem transação preserva leitura e evita duas janelas sobrescreverem a mesma carreira', async () => {
  const state = career();
  const values = new Map([['old:save:a', '{quebrado'], ['old:save-backup:a', JSON.stringify(state)]]);
  const storage = {
    getItem: key => values.get(key),
    setItem: (key, value) => values.set(key, value)
  };
  const first = V2Saves.local(storage, 'old:');
  const second = V2Saves.local(storage, 'old:');
  assert.ok((await first.load('a')).recovered);
  await assert.rejects(first.save('a', state, { id: 'a' }, 0), /gravação segura/);
  await assert.rejects(second.remove('a', 0), /gravação segura/);
  assert.equal(values.get('old:save:a'), '{quebrado');
});
