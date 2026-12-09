'use strict';

const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { resolve } = require('node:path');
const root = resolve(process.argv[4] || __dirname + '/..');
require(root + '/src/engine.js');
require(root + '/src/saves.js');

const seasons = Number(process.argv[2] || 50);
assert.ok(Number.isInteger(seasons) && seasons > 0);
const catalog = V2.defaultCatalog();
const countries = process.argv[3] === 'all' ? Object.keys(catalog.leagues) : ['BRA', 'ARG'];
const state = V2.createCareer(catalog, countries, [{ name: 'Treinador', clubId: 'bra-1-1' }], 'foundation-stress');
const initialClubs = Object.keys(state.clubs).sort();
const initialLeagues = Object.fromEntries(Object.entries(state.leagues).map(([id, league]) => [id, Object.keys(league.table).length]));
const start = performance.now();
let matches = 0, complete = 0, quick = 0, forfeits = 0, moves = 0, oldest = 0, peakRss = 0;
const weeks = [], cpuWeeks = [], formations = {};
const measureCpu = process.argv.includes('--cpu');
for (let season = 0; season < seasons; season++) {
  while (!state.complete) {
    const coach = state.coaches[0];
    const offer = !coach.clubId && V2.jobsOf(state, 0).find(entry => entry.clubId);
    if (offer) V2.acceptJob(state, offer.id);
    const time = performance.now();
    const cpu = measureCpu && process.cpuUsage();
    V2.submitTurn(state);
    if (cpu) {
      const used = process.cpuUsage(cpu);
      cpuWeeks.push((used.user + used.system) / 1000);
    }
    weeks.push(performance.now() - time);
    peakRss = Math.max(peakRss, process.memoryUsage.rss());
  }
  V2Saves.validate(state);
  matches += state.results.length;
  complete += state.results.filter(match => match.engine === 'completo').length;
  quick += state.results.filter(match => match.engine === 'rapido').length;
  forfeits += state.results.filter(match => match.forfeit).length;
  const humans = V2.humanTeams(state);
  for (const game of state.results) {
    for (const side of ['home', 'away']) {
      const shape = game.tactical?.[side]?.formation;
      if (shape && !humans.has(game[side])) formations[shape] = (formations[shape] || 0) + 1;
    }
  }
  assert.deepEqual(Object.keys(state.clubs).sort(), initialClubs);
  for (const [id, league] of Object.entries(state.leagues)) {
    assert.equal(Object.keys(league.table).length, initialLeagues[id]);
    const games = Object.values(league.table).reduce((sum, row) => sum + row.games, 0);
    const fixtures = state.fixtures.filter(match => match.comp === id);
    assert.equal(games, fixtures.length * 2);
  }
  const divisions = new Map(Object.values(state.clubs).map(club => [club.id, club.division]));
  V2.nextSeason(state);
  assert.equal(state.history.length, season + 1);
  for (const club of Object.values(state.clubs)) {
    if (club.division !== divisions.get(club.id)) moves++;
    assert.ok(Number.isSafeInteger(club.budget), club.id);
    assert.ok(club.players.length >= 11, club.id);
    for (const player of club.players) {
      oldest = Math.max(oldest, player.age);
      assert.ok(player.age <= 40 && Number.isFinite(player.salary) && player.fitness >= 30 && player.fitness <= 100, player.id);
    }
  }
  if ((season + 1) % 10 === 0) process.stderr.write('Temporadas concluídas: ' + (season + 1) + '\n');
}
weeks.sort((a, b) => a - b);
cpuWeeks.sort((a, b) => a - b);
if (seasons >= 50) assert.ok(matches >= 10000);
console.log(JSON.stringify({
  seasons, countries, leagues: Object.keys(initialLeagues).length, clubs: initialClubs.length,
  matches, complete, quick, forfeits, moves, oldest, formations, weeks: weeks.length,
  weekP50Ms: Math.round(weeks[Math.floor(weeks.length * 0.50)]),
  ...(measureCpu ? { cpuWeekP95Ms: Math.round(cpuWeeks[Math.floor(cpuWeeks.length * .95)]) } : {}),
  weekP95Ms: Math.round(weeks[Math.floor(weeks.length * 0.95)]),
  maxRssMiB: Math.round(peakRss / 1024 ** 2),
  durationMs: Math.round(performance.now() - start)
}, null, 2));
