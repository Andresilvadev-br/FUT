'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs/promises');
require('../src/engine.js');
require('../src/packs.js');

const base = V2.defaultCatalog();
const coaches = [
  { name: 'Treinador A', clubId: 'bra-1-1' },
  { name: 'Treinador B', clubId: 'bra-2-1' }
];
const newSave = (people = coaches) => V2.createCareer(base, ['BRA', 'ARG'], people, 'qa');

test('calendários cobrem turno, returno e folgas em grupos ímpares', () => {
  const even = V2.roundRobin(['a', 'b', 'c', 'd']);
  assert.equal(even.length, 6);
  assert.equal(new Set(even.flat().map(pair => pair.join(' '))).size, 12);
  const odd = V2.roundRobin(['a', 'b', 'c', 'd', 'e'], false);
  assert.equal(odd.length, 5);
  assert.equal(new Set(odd.flat().map(pair => [...pair].sort().join(' '))).size, 10);
  assert.ok(odd.every(pairs => new Set(pairs.flat()).size === pairs.length * 2));
});

test('a primeira rodada roda uma vez para um treinador', () => {
  const state = newSave(coaches.slice(0, 1));
  const result = V2.submitTurn(state);
  assert.equal(result.week, 1);
  assert.equal(result.matches.length, 1);
  assert.equal(state.week, 2);
  assert.equal(state.activeCoach, 0);
  assert.equal(state.leagues['BRA-1'].table['bra-1-1'].games, 1);
});

test('o save entre turnos retoma na primeira rodada com dois treinadores', () => {
  const start = newSave();
  assert.equal(V2.submitTurn(start), null);
  assert.equal(start.results.length, 0);
  assert.equal(start.week, 1);
  assert.equal(start.activeCoach, 1);
  const restored = JSON.parse(JSON.stringify(start));
  const result = V2.submitTurn(restored);
  assert.equal(result.week, 1);
  assert.equal(result.matches.length, 2);
  assert.equal(restored.leagues['BRA-1'].table['bra-1-1'].games, 1);
  assert.equal(restored.leagues['BRA-2'].table['bra-2-1'].games, 1);
  assert.equal(restored.week, 2);
  assert.deepEqual(restored.ready, []);
});

test('quatro turnos jogam uma partida compartilhada entre adversários uma única vez', () => {
  const state = newSave([coaches[0], { name: 'B', clubId: 'bra-1-8' }, coaches[1], { name: 'D', clubId: 'arg-1-1' }]);
  for (let i = 0; i < 3; i++) assert.equal(V2.submitTurn(state), null);
  const result = V2.submitTurn(state);
  assert.equal(result.matches.length, 3);
  assert.equal(result.matches.filter(match => ['bra-1-1', 'bra-1-8'].includes(match.home) &&
    ['bra-1-1', 'bra-1-8'].includes(match.away)).length, 1);
  assert.equal(state.week, 2);
});

test('temporada contabiliza copas, títulos e acesso antes de recriar o calendário', () => {
  const state = newSave(coaches.slice(0, 1));
  while (!state.complete) V2.submitTurn(state);
  // Copas nacionais, continentais (com os convidados de fora da carreira) e o Mundial de Clubes, todas encerradas.
  for (const id of ['BRA', 'ARG', 'LIB', 'SUL', 'UCL', 'UEL', 'MUN']) assert.ok(state.cups[id], id);
  assert.ok(Object.values(state.cups).every(cup => cup.over && cup.phases.every(phase => phase.done)));
  assert.ok(['BRA', 'ARG', 'LIB', 'UCL', 'MUN'].every(id => state.cups[id].champion));
  const titles = Object.values(state.cups).filter(cup => cup.champion && !cup.league).length;
  const [promoted] = V2.sortTable(state.leagues['BRA-2'].table, state.clubs);
  const relegated = V2.sortTable(state.leagues['BRA-1'].table, state.clubs).at(-1);
  V2.nextSeason(state);
  assert.equal(state.clubs[promoted.id].division, 1);
  assert.equal(state.clubs[relegated.id].division, 2);
  assert.equal(state.history[0].champions.length, 4 + titles);
  assert.equal(state.year, 2027);
  assert.equal(state.week, 1);
  assert.equal(state.coaches[0].name, coaches[0].name);
  assert.equal(Object.keys(state.leagues['BRA-1'].table).length, 8);
});

// Verbas da diretoria folgadas: o teste é sobre outra regra.
const roomy = (state, id) => { state.clubs[id].budgets = { year: state.year, transfer: 1e13, wage: 1e13, spent: 0, sold: 0, meetings: 0, meetWeek: -9 }; };

test('transferência move o jogador e conserva os valores negociados', () => {
  const state = newSave();
  const from = 'bra-1-3', to = state.coaches[0].clubId;
  const a = state.clubs[from], b = state.clubs[to];
  const player = a.players.find(entry => entry.position === 'ATA');
  b.budget += V2.playerPrice(player);
  roomy(state, to);
  const total = a.budget + b.budget;
  const sale = V2.transfer(state, from, to, player.id);
  assert.ok(b.players.includes(player));
  assert.ok(!a.players.includes(player));
  assert.equal(a.budget + b.budget, total);
  assert.equal(sale.price, V2.playerPrice(player));
  assert.throws(() => V2.transfer(state, from, to, player.id), /já saiu/);
});

test('transferência fica no histórico público com o treinador responsável e vira notícia', () => {
  const state = newSave();
  const from = 'bra-1-3', to = state.coaches[0].clubId;
  const player = state.clubs[from].players.find(entry => entry.position === 'ATA');
  state.clubs[to].budget += V2.playerPrice(player);
  roomy(state, to);
  V2.transfer(state, from, to, player.id);
  const row = state.marketLedger[0];
  assert.equal(row.playerId, player.id);
  assert.equal(row.by, state.coaches[0].name);
  assert.equal(row.hb, 1);
  assert.equal(row.year, state.year);
  const news = state.feed.find(entry => entry.k === 'mercado' && entry.hu);
  assert.ok(news && news.h && news.t.includes(player.name), 'manchete da contratação');
  assert.deepEqual(news.c, [from, to]);
  assert.equal(player.signed.c, to);
  const status = V2.boardStatus(state, 0);
  assert.ok(status.risk >= 0 && status.risk <= 100 && ['Baixo', 'Moderado', 'Alto', 'Crítico'].includes(status.riskLabel));
});

test('treino só pode ocorrer uma vez por clube e rodada', () => {
  const state = newSave();
  const club = state.clubs[coaches[0].clubId];
  club.players[0].fitness = 70;
  for (let day = 0; day < V2.roundDays(state) - 1; day++) V2.setTraining(state, club.id, state.week, day, 'recuperacao');
  V2.train(state, club.id);
  assert.ok(club.players[0].fitness > 70);
  assert.throws(() => V2.train(state, club.id), /já/);
});

test('importar ZIP de base e aplicar patch preserva id, csv e divisões', async () => {
  const path = process.env.BRASFC_TEST_PACK || (require('node:fs').existsSync(__dirname + '/../dist/test-fixtures/base.zip') ? __dirname + '/../dist/test-fixtures' : '');
  assert.ok(path, 'Gere as amostras com tools/test-fixtures.py antes de rodar os testes.');
  const baseZip = new Blob([await fs.readFile(path + '/base.zip')]);
  const patchZip = new Blob([await fs.readFile(path + '/patch.zip')]);
  const pack = await V2Packs.fromFiles([baseZip], null);
  assert.deepEqual(pack.catalog.leagues.BRA.divisions.map(division => division.size), [2, 2]);
  assert.equal(pack.catalog.clubs['bra/cobre'].players[0].name, 'Oliveira, João');
  const patched = await V2Packs.fromFiles([patchZip], pack);
  assert.equal(patched.catalog.clubs['bra/cobre'].players[0].name, 'Mário do Patch');
  assert.equal(Object.keys(patched.catalog.clubs).length, 4);
  await assert.rejects(V2Packs.fromFiles([new Blob(['arquivo inválido'])], null), /ZIP/);
});

test('estatísticas incrementais ao vivo preservam totais, xG, defesas e destaques', () => {
  const events = [];
  const match = { events, tick: 0, finished: false, period: 1, half: 1, phase: 'play', elapsedMinute: 0,
    possession: { home: 0, away: 0 }, score: { home: 0, away: 0 }, periodStarts: [0],
    minuteLabel: () => "1'", player: id => ({ name: id || '' }) };
  const add = (type, side, data = {}) => { events.push({ type, side, tick: ++match.tick, player: 'p', data }); return V2.liveView(match); };
  assert.equal(V2.liveView(match).home.shots, 0);
  for (let i=0;i<100;i++) add('shot','home',{xg:.0049});
  add('shot_saved','away'); add('goal','home'); add('goal','away',{ownGoal:true});
  add('pass','away'); add('pass_fail','away'); add('tackle','away'); add('yellow','away');
  const view = V2.liveView(match);
  assert.equal(view.home.shots,100);
  assert.equal(view.home.xg,.49);
  assert.equal(view.home.onTarget,2);
  assert.equal(view.away.onTarget,0);
  assert.equal(view.away.passErrors,1);
  assert.equal(view.away.tackles,1);
  assert.equal(view.away.yellows,1);
  assert.deepEqual(view.highlights.map(x=>x.type),['goal','goal','yellow']);
  assert.equal(V2.liveView(match),view);
  match.events = [];
  assert.equal(V2.liveView(match).home.shots,0);
  assert.equal(V2.liveView(match).highlights.length,0);
});
