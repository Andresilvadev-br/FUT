'use strict';

const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const { resolve } = require('node:path');
const { performance } = require('node:perf_hooks');
require('../src/engine.js');
require('../src/packs.js');
require('../src/saves.js');

function calendarBenchmark(state, baselinePath) {
  const current = V2;
  require(resolve(baselinePath, 'src/engine.js'));
  const baseline = V2;
  globalThis.V2 = current;
  const weeks = state.lastWeek;
  const repeats = 128;
  const initial = state.week;
  const run = engine => {
    let positive = 0;
    const start = performance.now(), cpu = process.cpuUsage();
    for (let n = 0; n < repeats; n++) for (let week = 1; week <= weeks; week++) {
      state.week = week;
      if (engine.humanPlays(state)) positive++;
    }
    const times = process.cpuUsage(cpu);
    return { positive, ms: performance.now() - start, cpuMs: (times.user + times.system) / 1000 };
  };
  const expected = run(baseline).positive;
  assert.equal(run(current).positive, expected);
  const samples = { baseline: [], current: [] };
  for (let i = 0; i < 5; i++) for (const mode of (i % 2 === 0 ? ['baseline', 'current'] : ['current', 'baseline'])) {
    const sample = run(mode === 'baseline' ? baseline : current);
    assert.equal(sample.positive, expected);
    samples[mode].push(sample);
  }
  state.week = initial;
  console.log(JSON.stringify({ calendarBenchmark: { fixtures: state.fixtures.length, queries: repeats * weeks, samples } }, null, 2));
}

async function main() {
  const dir = resolve(process.argv[2]);
  const seasons = Number(process.argv[3] || 10);
  assert.ok(Number.isInteger(seasons) && seasons >= 0);
  const start = performance.now();
  const index = JSON.parse(await readFile(resolve(dir, 'index.json'), 'utf8'));
  const archives = index.chunks.filter(({ file }) => file.startsWith('clubs-') || ['data.zip', 'national-teams.zip'].includes(file));
  const zipMode = process.argv.includes('--zip');
  const pack = zipMode
    ? await V2Packs.fromFiles(await Promise.all(archives.map(async ({ file }) => new Blob([await readFile(resolve(dir, file))]))))
    : await V2Packs.fetchOfficial(undefined, async url => new Response(await readFile(resolve(dir, url.split('/').at(-1)))));
  const { catalog } = pack;
  const countries = Object.keys(catalog.leagues).sort();
  const coaches = countries.filter(code => catalog.leagues[code].divisions.length > 1).slice(0, 10).map(code => {
    const division = catalog.leagues[code].divisions.at(-1);
    const club = Object.values(catalog.clubs).find(entry => entry.country === code && entry.division === division.number);
    return { name: 'Treinador ' + code, clubId: club.id };
  });
  const state = V2.createCareer(catalog, countries, coaches, 'world-football-03');
  assert.equal(coaches.length, 10);
  const sizes = Object.fromEntries(Object.values(state.leagues).map(league => [league.id, Object.keys(league.table).length]));
  const metrics = {
    source: index.manifest.version, databaseCommit: index.commit, importMode: zipMode ? 'offline ZIP' : 'index SHA-256',
    countries: Object.fromEntries(countries.map(code => [code, catalog.leagues[code].divisions.map(({ name, size }) => ({ name, size }))])),
    clubs: Object.keys(state.clubs).length, reserves: Object.keys(catalog.reserves).length,
    players: Object.values(state.clubs).reduce((sum, club) => sum + club.players.length, 0),
    importedYouth: Object.values(state.clubs).reduce((sum, club) => sum + (catalog.clubs[club.id].youth?.length ?? 0), 0),
    coaches: coaches.map(({ clubId }) => clubId), leagues: Object.keys(state.leagues).length, initialCups: Object.keys(state.cups),
    firstSaveMiB: Buffer.byteLength(JSON.stringify(state)) / 1024 ** 2,
    importAndSetupMs: Math.round(performance.now() - start)
  };
  console.log(JSON.stringify(metrics, null, 2));
  const baseline = process.argv.indexOf('--calendar-baseline');
  if (baseline !== -1) {
    const clubId = Object.values(catalog.clubs).find(club => club.country === 'BRA' && club.division === 3).id;
    const comparable = V2.createCareer(catalog, countries, [{ name: 'Teste', clubId }], 'world-bench');
    calendarBenchmark(comparable, process.argv[baseline + 1]);
  }
  V2Saves.validate(state);
  let total = 0, peak = 0, totalForfeits = 0;
  const weeks = [];
  for (let i = 0; i < seasons; i++) {
    while (!state.complete) {
      const mark = performance.now();
      const round = V2.beginRound(state);
      const occupied = new Set();
      for (const { fixture } of round.entries) for (const team of [fixture.home, fixture.away]) {
        assert.ok(!occupied.has(team), 'Choque de calendário: ' + state.year + ' / ' + state.week + ' / ' + team);
        occupied.add(team);
      }
      V2.finishRound(state, round);
      weeks.push(performance.now() - mark);
      peak = Math.max(peak, process.memoryUsage.rss());
    }
    V2Saves.validate(state);
    const sizesNow = Object.fromEntries(Object.values(state.leagues).map(league => [league.id, Object.keys(league.table).length]));
    assert.deepEqual(sizesNow, sizes);
    assert.ok(Object.values(state.cups).every(cup => cup.over), 'Copa inacabada em ' + state.year);
    const matches = state.results.length;
    const forfeits = state.results.filter(game => game.forfeit).length;
    total += matches;
    totalForfeits += forfeits;
    const completed = state.year;
    V2.nextSeason(state);
    assert.equal(state.history.length, i + 1);
    console.error(JSON.stringify({ completed, matches, forfeits, peakRssMiB: Math.round(peak / 1024 ** 2) }));
  }
  V2Saves.validate(state);
  console.log(JSON.stringify({
    seasons, matches: total, forfeits: totalForfeits, peakRssMiB: Math.round(peak / 1024 ** 2),
    weekP95Ms: weeks.length ? Math.round(weeks.sort((a, b) => a - b)[Math.floor(weeks.length * .95)]) : null,
    durationMs: Math.round(performance.now() - start)
  }, null, 2));
}

main().catch(error => { console.error(error); process.exitCode = 1; });
