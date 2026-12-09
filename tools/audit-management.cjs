'use strict';

const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { performance } = require('node:perf_hooks');

const seasons = Number(process.argv[2] || 50);
const root = resolve(process.argv[3] || __dirname + '/..');
assert.ok(Number.isInteger(seasons) && seasons > 0);
require(root + '/src/engine.js');
require(root + '/src/saves.js');

const catalog = V2.defaultCatalog();
const state = V2.createCareer(catalog, ['BRA', 'ARG'], [{ name: 'Treinador', clubId: 'bra-1-1' }], 'management-audit');
const initialDivisions = new Map(Object.values(state.clubs).filter(club => !club.guest).map(club => [club.id, club.division]));
const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
function snapshot() {
  const clubs = Object.values(state.clubs).filter(club => !club.guest);
  const players = clubs.flatMap(club => club.players);
  const debt = clubs.map(club => (club.loans || []).reduce((sum, loan) => sum + loan.principal + loan.interest, 0));
  const values = players.map(player => V2.playerPrice(player));
  const total = values.reduce((sum, value) => sum + value, 0);
  const byInitialDivision = Object.fromEntries([1, 2].map(division => {
    const group = clubs.filter(club => initialDivisions.get(club.id) === division);
    return [division, { cashMedian: median(group.map(club => club.budget - debt[clubs.indexOf(club)])),
      negative: group.filter(club => club.budget < 0).length }];
  }));
  const bookByKind = {};
  for (const club of clubs) for (const [kind, value] of Object.entries(club.book || {})) bookByKind[kind] = (bookByKind[kind] || 0) + value;
  return {
    bookByKind, byInitialDivision,
    year: state.year, clubs: clubs.length, players: players.length, youth: clubs.reduce((sum, club) => sum + club.youth.length, 0),
    free: state.freeAgents?.length || 0,
    payrollMedian: median(clubs.map(V2.wagesOf)), playerSalaryMedian: median(players.map(player => player.salary)),
    playerValueMedian: median(values), rosterValueTotal: total,
    clubNetCashMedian: median(clubs.map((club, index) => club.budget - debt[index])),
    clubsNegative: clubs.filter(club => club.budget < 0).length,
    clubsWithDebt: debt.filter(Boolean).length, debtTotal: debt.reduce((sum, value) => sum + value, 0),
    qualifiedMarketTransactions: state.marketLedger.filter(entry => entry.price > 0 && !entry.loan).length
  };
}

const start = performance.now();
const initial = snapshot();
let matches = 0, forfeits = 0, retired = 0, peakRss = 0;
let final;
const rounds = [], years = [];
for (let i = 0; i < seasons; i++) {
  while (!state.complete) {
    const coach = state.coaches[0];
    const job = !coach.clubId && V2.jobsOf(state, 0).find(entry => entry.clubId);
    if (job) V2.acceptJob(state, job.id);
    const mark = performance.now();
    V2.submitTurn(state);
    rounds.push(performance.now() - mark);
    peakRss = Math.max(peakRss, process.memoryUsage.rss());
  }
  V2Saves.validate(state);
  for (const club of Object.values(state.clubs)) {
    assert.ok(Number.isSafeInteger(club.budget), club.id);
    assert.ok(club.players.length >= 11, club.id);
  }
  matches += state.results.length;
  forfeits += state.results.filter(match => match.forfeit).length;
  final = snapshot();
  V2.nextSeason(state);
  retired += state.retired.length;
  years.push({ ...final, retired: state.retired.length });
  if ((i + 1) % 10 === 0) console.error('Temporadas concluídas: ' + (i + 1));
}
V2Saves.validate(state);
rounds.sort((a, b) => a - b);
console.log(JSON.stringify({ seasons, matches, forfeits, retired, peakRssMiB: Math.round(peakRss / 1024 ** 2),
  weekP95Ms: Math.round(rounds[Math.floor(rounds.length * .95)]), durationMs: Math.round(performance.now() - start),
  initial, final, years }, null, 2));
