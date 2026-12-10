'use strict';

const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const { resolve } = require('node:path');
const { performance } = require('node:perf_hooks');

// node tools/audit-transfer-market.cjs /path/to/official-pack [seasons] [BRA,ARG,ENG,ESP,GER,POR] [baseline checkout]
const root = resolve(process.argv[5] || resolve(__dirname, '..'));
require(resolve(root, 'src/engine.js'));
require(resolve(root, 'src/packs.js'));
require(resolve(root, 'src/saves.js'));

const countBy = (entries, key) => {
  const counts = new Map();
  for (const entry of entries) {
    const value = key(entry);
    counts.set(value, (counts.get(value) || 0) + 1);
  }
  return [...counts].sort(([a, x], [b, y]) => y - x || a.localeCompare(b));
};
const quantile = (sorted, proportion) => sorted.length ? sorted[Math.floor((sorted.length - 1) * proportion)] : null;
const distribution = values => {
  const sorted = [...values].sort((a, b) => a - b);
  return Object.fromEntries([['min', 0], ['p10', .1], ['median', .5], ['p90', .9], ['max', 1]]
    .map(([key, proportion]) => [key, quantile(sorted, proportion)]));
};

function observeLedger(state, transfers) {
  // Capture every insertion, even if a world with many clubs fills the 60-entry in-game history in one round.
  let ledger;
  const opening = state.marketLedger;
  Object.defineProperty(state, 'marketLedger', {
    enumerable: true,
    get: () => ledger,
    set(value) {
      ledger = value;
      Object.defineProperty(ledger, 'unshift', {
        configurable: true,
        value(...entries) { transfers.push(...entries); return Array.prototype.unshift.apply(this, entries); }
      });
    }
  });
  state.marketLedger = opening;
}

async function main() {
  const dir = resolve(process.argv[2]);
  const seasons = Number(process.argv[3] || 5);
  const requested = (process.argv[4] || 'BRA,ARG,ENG,ESP,GER,POR').split(',');
  const read = file => readFile(resolve(dir, file));
  const index = JSON.parse(await read('index.json'));
  const { catalog } = await V2Packs.fetchOfficial(undefined, async url => new Response(await read(url.split('/').at(-1))));
  const active = requested[0] === 'all' ? Object.keys(catalog.leagues).sort() : requested;
  assert.ok(Number.isSafeInteger(seasons) && seasons > 0);
  assert.ok(active.every(code => catalog.leagues[code]), active.filter(code => !catalog.leagues[code]).join(', '));
  const coaches = active.slice(0, 6).map((country, index) => {
    const divisions = catalog.leagues[country].divisions;
    const division = divisions[index % divisions.length].number;
    const list = Object.values(catalog.clubs).filter(club => club.country === country && club.division === division)
      .sort((a, b) => b.strength - a.strength);
    return { name: 'Auditoria ' + country, clubId: list[Math.floor(list.length / 3)].id };
  });
  const state = V2.createCareer(catalog, active, coaches, 'transfer-market-audit');
  const transfers = [], weeks = [], results = [];
  observeLedger(state, transfers);
  console.log(JSON.stringify({ pack: index.commit, active, divisions: Object.keys(state.leagues),
    clubs: Object.values(state.clubs).filter(club => !club.guest).length, coaches }));
  const label = id => state.clubs[id]?.name || id;
  const rank = Object.values(state.clubs).filter(club => !club.guest).map(club => club.strength).sort((a, b) => a - b);
  const tier = id => state.clubs[id].strength >= quantile(rank, .75) ? 'grande' :
    state.clubs[id].strength >= quantile(rank, .35) ? 'médio' : 'pequeno';
  for (let i = 0; i < seasons; i++) {
    const first = transfers.length, roundTimes = [], offers = new Map();
    let peakCompetition = 0, peakPending = 0;
    while (!state.complete) {
      // Treinadores demitidos voltam a trabalhar pelas propostas normais da carreira.
      state.coaches.forEach((coach, index) => {
        if (coach.clubId) return;
        const job = V2.jobsOf(state, index).find(offer => offer.clubId);
        if (job) V2.acceptJob(state, job.id);
      });
      const start = performance.now();
      const round = V2.beginRound(state);
      V2.finishRound(state, round);
      roundTimes.push(performance.now() - start);
      const pending = (state.offers || []).filter(offer => offer.kind === 'incoming');
      for (const offer of pending) offers.set(offer.id, offer);
      const samePlayer = countBy(pending, offer => offer.playerId);
      peakCompetition = Math.max(peakCompetition, samePlayer[0]?.[1] || 0);
      peakPending = Math.max(peakPending, pending.length);
    }
    V2Saves.validate(state);
    const moves = transfers.slice(first).filter(entry => entry.to);
    const paid = moves.filter(entry => entry.price > 0);
    for (const deal of paid) {
      assert.ok(state.countries.includes(state.clubs[deal.from].country));
      assert.ok(state.countries.includes(state.clubs[deal.to].country));
      assert.ok(!state.clubs[deal.from].guest && !state.clubs[deal.to].guest);
    }
    const activeClubs = Object.values(state.clubs).filter(club => !club.guest);
    assert.equal(activeClubs.reduce((sum, club) => sum + (club.book.vendas || 0) + (club.book.compras || 0), 0), 0, 'As transferências conservam o dinheiro em circulação');
    const all = Object.values(state.clubs).flatMap(club => club.players.map(player => player.id));
    assert.equal(new Set(all).size, all.length, 'Jogador duplicado entre elencos');
    const buyers = countBy(paid, entry => entry.to);
    const sellers = countBy(paid, entry => entry.from);
    const incoming = [...offers.values()];
    const incomingBuyers = countBy(incoming, entry => entry.buyer);
    const sizeMix = countBy(activeClubs, club => String(club.players.length));
    const finance = { budget: distribution(activeClubs.map(club => club.budget)),
      payroll: distribution(activeClubs.map(V2.wagesOf)), inDebt: activeClubs.filter(club => club.budget < 0).length,
      squads: sizeMix, unusedFreeAgents: state.freeAgents?.length || 0 };
    const summary = { year: state.year, matches: state.results.length, paid: paid.length, free: moves.length - paid.length,
      buyers: buyers.length, sellers: sellers.length, topBuyers: buyers.slice(0, 5).map(([id, n]) => [label(id), n]),
      topSellers: sellers.slice(0, 5).map(([id, n]) => [label(id), n]),
      international: paid.filter(entry => state.clubs[entry.from].country !== state.clubs[entry.to].country).length,
      routes: countBy(paid, entry => state.clubs[entry.from].country + '→' + state.clubs[entry.to].country),
      divisions: countBy(paid, entry => state.clubs[entry.from].division + '→' + state.clubs[entry.to].division),
      tiers: countBy(paid, entry => tier(entry.from) + '→' + tier(entry.to)),
      fees: distribution(paid.map(entry => entry.price)), volume: paid.reduce((sum, entry) => sum + entry.price, 0),
      incoming: { count: incoming.length, buyers: incomingBuyers.length,
        byBuyer: incomingBuyers.map(([id, n]) => [label(id), n]),
        bySeller: countBy(incoming, entry => entry.clubId).map(([id, n]) => [label(id), n]),
        fees: distribution(incoming.map(entry => entry.price)), peakCompetition, peakPending },
      finance, roundP95Ms: Math.round(quantile(roundTimes.sort((a, b) => a - b), .95)) };
    results.push(summary);
    console.log(JSON.stringify(summary));
    weeks.push(...roundTimes);
    if (i + 1 < seasons) {
      V2.nextSeason(state);
      V2Saves.validate(state);
    }
  }
  const paid = transfers.filter(entry => entry.to && entry.price > 0);
  const buyers = countBy(paid, entry => entry.to);
  const sellers = countBy(paid, entry => entry.from);
  console.log(JSON.stringify({ seasons, paid: paid.length,
    clubs: { buyers: buyers.length, sellers: sellers.length, topBuyers: buyers.slice(0, 5).map(([id, n]) => [label(id), n]),
      topSellers: sellers.slice(0, 5).map(([id, n]) => [label(id), n]) },
    fees: distribution(paid.map(entry => entry.price)), volume: paid.reduce((sum, entry) => sum + entry.price, 0),
    international: results.reduce((sum, year) => sum + year.international, 0),
    incoming: results.reduce((sum, year) => sum + year.incoming.count, 0),
    roundP95Ms: Math.round(quantile(weeks.sort((a, b) => a - b), .95)),
    totalRoundsMs: Math.round(weeks.reduce((sum, value) => sum + value, 0)) }));
}

main().catch(error => { console.error(error); process.exitCode = 1; });
