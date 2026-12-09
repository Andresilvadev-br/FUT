'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
require('../src/engine.js');
require('../src/packs.js');
require('../src/saves.js');

test('limites do regulamento e ativos do clube sobrevivem à importação', () => {
  const files = new Map();
  const set = (path, value) => files.set(path, new TextEncoder().encode(value));
  set('manifest.toml', 'format = 1\nkind = "base"\nid = "world-fixture"');
  set('leagues/bra.toml', '[[divisions]]\ndivision = 1\nteams = 2\n[[divisions]]\ndivision = 2\nteams = 2');
  for (let n = 1; n <= 5; n++) {
    const dir = 'clubs/bra/teste-' + n + '/';
    set(dir + 'club.toml', 'name = "Clube ' + n + '"\nlevel = ' + (16 - n) + '\n[stadium]\nname = "Estádio do Clube"\ncapacity = 24500');
    set(dir + 'squad.csv', 'name,position,age,country,trait1\nGoleiro Titular,GK,25,BRA,reflexes');
    set(dir + 'youth.csv', 'name,position,age,country\nJúnior Identificado,FW,17,BRA');
  }
  const { catalog } = V2Packs.catalogFromFiles(files);
  assert.deepEqual(catalog.leagues.BRA.divisions.map(row => row.size), [2, 2]);
  assert.deepEqual(Object.keys(catalog.reserves), ['bra/teste-5']);
  const clubId = 'bra/teste-4';
  const state = V2.createCareer(catalog, ['BRA'], [{ name: 'Pessoa', clubId }], 'world-base');
  assert.equal(state.clubs[clubId].division, 2);
  assert.equal(state.clubs[clubId].capacity, 24500);
  assert.equal(state.clubs[clubId].players[0].name, 'Goleiro Titular');
  assert.ok(state.clubs[clubId].youth.some(player => player.name === 'Júnior Identificado'));
  V2Saves.validate(state);
});

test('repescagem conserva os tamanhos e registra os dois desfechos em saves', () => {
  const catalog = V2.defaultCatalog();
  catalog.leagues.GER.divisions[0].relegatedDirect = 1;
  const initial = V2.createCareer(catalog, ['GER'], [{ name: 'Pessoa', clubId: 'ger-1-1' }], 'world-relegation');
  while (!initial.complete) V2.submitTurn(initial);
  const { ties } = initial.cups['GER-1-RB'].phases[0];
  assert.equal(ties.length, 1);
  const [upper, lower] = [ties[0].a, ties[0].b];
  assert.equal(initial.clubs[upper].division, 1);
  assert.equal(initial.clubs[lower].division, 2);
  for (const winner of [upper, lower]) {
    const state = structuredClone(initial);
    state.cups['GER-1-RB'].phases[0].ties[0].winner = winner;
    V2.nextSeason(state);
    const save = V2Saves.validate(JSON.parse(JSON.stringify(state)));
    assert.equal(save.clubs[winner].division, 1);
    assert.equal(save.clubs[winner === upper ? lower : upper].division, 2);
    assert.deepEqual(Object.values(save.leagues).map(league => Object.keys(league.table).length), [8, 8]);
    assert.equal(save.history[0].archive.length, 2);
    assert.equal(save.history[0].movements.length, winner === upper ? 2 : 4);
    assert.ok(save.history[0].qualification.GER.length >= 8);
  }
});

test('Recopa reúne os campeões anteriores em datas exclusivas', () => {
  const state = V2.createCareer(V2.defaultCatalog(), ['BRA', 'ARG'], [{ name: 'Pessoa', clubId: 'bra-1-1' }], 'world-recopa');
  while (!state.complete) V2.submitTurn(state);
  const { LIB, SUL } = state.cups;
  assert.ok(LIB.champion && SUL.champion);
  V2.nextSeason(state);
  const recopa = state.cups.REC;
  assert.deepEqual(recopa.entrants, [LIB.champion, SUL.champion]);
  const [first] = V2.cupFixtures(state).filter(game => game.comp === 'REC');
  assert.deepEqual([first.home, first.away], [SUL.champion, LIB.champion]);
  assert.ok(recopa.phases[0].dates.every(week => !state.fixtures.some(game => game.week === week)));
  while (!recopa.over) V2.submitTurn(state);
  assert.ok(recopa.entrants.includes(recopa.champion));
});

test('segunda partida duplicada na mesma competição e rodada é recusada antes da simulação', () => {
  const state = V2.createCareer(V2.defaultCatalog(), ['BRA'], [{ name: 'Pessoa', clubId: 'bra-1-1' }], 'world-duplicate');
  const first = state.fixtures.find(fixture => fixture.week === state.week);
  state.fixtures.push({ ...first, id: 'duplicada', home: first.away, away: first.home });
  assert.throws(() => V2.beginRound(state), /partida duplicada/);
  assert.equal(state.results.length, 0);
});

test('Championship 2026/27 tem seis classificados ao playoff e sete partidas', () => {
  const catalog = V2.defaultCatalog();
  Object.assign(catalog.leagues.ENG.divisions[0], { size: 20, relegated: 3 });
  Object.assign(catalog.leagues.ENG.divisions[1], { size: 24, promotion: 2 });
  for (const [division, size] of [[1, 20], [2, 24]]) {
    const template = catalog.clubs['eng-' + division + '-1'];
    for (let i = 9; i <= size; i++) {
      const id = 'eng-' + division + '-' + i;
      const club = structuredClone(template);
      Object.assign(club, { id, name: id });
      club.players.forEach((player, index) => { player.id = id + ':' + index; });
      catalog.clubs[id] = club;
    }
  }
  const state = V2.createCareer(catalog, ['ENG'], [{ name: 'Pessoa', clubId: 'eng-1-1' }], 'world-efl');
  const cup = state.cups['ENG-2-AC'];
  assert.equal(cup.rulesEdition, 'EFL-2026-27/championship-play-offs');
  assert.deepEqual(cup.phases.map(phase => phase.legs), [1, 2, 1]);
  while (!state.complete) V2.submitTurn(state);
  const [eliminator, semi, final] = cup.phases;
  assert.equal(cup.teams.length, 6);
  assert.ok(eliminator.ties.every(tie => !cup.teams.slice(0, 2).includes(tie.a) && !cup.teams.slice(0, 2).includes(tie.b)));
  assert.ok(cup.teams.slice(0, 2).every(id => semi.ties.some(tie => tie.b === id)));
  assert.equal(final.neutral, true);
  assert.equal(state.results.filter(result => result.comp === cup.id).length, 7);
  const [winner] = final.winners;
  V2.nextSeason(state);
  assert.equal(state.clubs[winner].division, 1);
});

test('reposição de goleiro na virada preserva elencos importados acima do teto de contratações', () => {
  const state = V2.createCareer(V2.defaultCatalog(), ['BRA'], [{ name: 'Pessoa', clubId: 'bra-1-1' }], 'world-coverage');
  const club = state.clubs['bra-1-2'];
  const outfield = club.players.filter(player => player.position !== 'GOL');
  while (outfield.length < 36) outfield.push({ ...outfield[0], id: 'player-teste-' + outfield.length });
  club.players = outfield;
  club.youth = [{ id: 'junior-teste', name: 'Goleiro da base', position: 'GOL', age: 16, skill: 40, ceiling: 66,
    fitness: 100, salary: 0, youth: true }];
  state.complete = true;
  V2.nextSeason(state);
  assert.ok(club.players.some(player => player.id === 'junior-teste'));
  assert.ok(club.players.filter(player => player.position === 'GOL').length >= 2);
  V2Saves.validate(state);
});
