'use strict';

const assert = require('node:assert/strict');
const { resolve, join } = require('node:path');
const { availableParallelism } = require('node:os');
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');
const { performance } = require('node:perf_hooks');

// Cada cenário usa o mesmo pareamento, instruções e sementes em todas as revisões.
const scenarios = [
  ['fracos iguais', 51, 51, false, 'BRA'],
  ['médios iguais', 66, 66, false, 'ENG'],
  ['fortes iguais', 81, 81, false, 'GER'],
  ['médios campo neutro', 66, 66, true, 'BRA'],
  ['mandante +8', 74, 66, false, 'ENG'],
  ['visitante +8', 66, 74, false, 'GER'],
  ['mandante +16', 81, 65, false, 'BRA'],
  ['visitante +16', 65, 81, false, 'ENG'],
];
const empty = () => ({ n: 0, hg: 0, ag: 0, home: 0, draw: 0, away: 0, shots: 0, onTarget: 0, xg: 0, fouls: 0,
  corners: 0, yellows: 0, reds: 0, penalties: 0, injuries: 0, homePossession: 0, stats: 0, distribution: Array(11).fill(0) });

function collect(out, home, away, stats) {
  out.n++;
  out.hg += home;
  out.ag += away;
  out[home === away ? 'draw' : home > away ? 'home' : 'away']++;
  out.distribution[Math.min(10, home + away)]++;
  if (!stats) return;
  out.stats++;
  for (const key of ['shots', 'onTarget', 'xg', 'fouls', 'corners', 'yellows', 'reds', 'penalties', 'injuries', 'homePossession']) out[key] += stats[key];
}

function evaluate({ repo, from, to, full, fast, baseSeed }) {
  require(join(repo, 'src/engine.js'));
  const v = globalThis.V2, m = v.motor;
  const pos = ['GOL', 'GOL', 'ZAG', 'ZAG', 'ZAG', 'LD', 'LE', 'LD', 'LE', 'VOL', 'VOL', 'MC', 'MC', 'MC', 'MEI', 'MEI', 'PD', 'PE', 'ATA', 'ATA', 'ATA', 'PE'];
  function setup(id, level, k) {
    const rng = m.createRng(m.deriveSeed(baseSeed === 20261208 ? 919 : baseSeed, id));
    const profiles = Object.values(m.COACH_PROFILES), coach = profiles[k % profiles.length];
    const players = pos.map((position, i) => {
      const roll = rng.int(-5, 5);
      const age = rng.int(18, 34);
      const { attributes } = m.generateAttributes(position, level + roll, rng);
      return { id: id + ':' + i, name: 'Atleta ' + i, shortName: String(i), number: i + 1, age, position, attributes,
        overall: m.computeOverall(attributes, position), potential: 70, condition: 94 + i % 7 };
    });
    const formation = coach.formations[k % coach.formations.length];
    const lineup = m.bestEleven(formation, players);
    return { id, name: id, short: id, players, coach, colors: { primary: '#123456', secondary: '#fafafa' },
      tactic: { formation, lineup, bench: m.bestBench(players, lineup), mentality: coach.mentality, style: coach.style } };
  }
  const configs = scenarios.map(([label, h, a, neutral, country], index) => {
    const pairings = Array.from({ length: 14 }, (_, n) => {
      const k = n % 7, other = (k + 3) % 7;
      const first = n < 7 ? k : other, second = n < 7 ? other : k;
      return { home: setup('H' + index, h, first), away: setup('A' + index, a, second) };
    });
    const strength = team => team.tactic.lineup.reduce((sum, id) => {
      const p = team.players.find(entry => entry.id === id);
      return sum + p.overall * (.8 + p.condition / 500);
    }, 0) / 11;
    const context = { homeAdvantage: !neutral, country, tier: h === 51 ? 2 : 1 };
    return { label, pairings: pairings.map(({ home, away }) => ({ home, away, hr: strength(home), ar: strength(away) })), context,
      full: empty(), fast: empty(), tactics: { full: {}, fast: {} } };
  });
  const started = performance.now();
  const elapsed = {};
  const recordTactics = (config, kind, home, away, hg, ag) => {
    if (config.context.homeAdvantage) return; // campo neutro e elencos médios comparáveis
    for (const [team, own, opp] of [[home, hg, ag], [away, ag, hg]]) {
      const key = team.coach.id + ':' + team.tactic.formation;
      const stat = config.tactics[kind][key] ||= { n: 0, wins: 0 };
      stat.n++;
      stat.wins += Number(own > opp);
    }
  };
  for (const [kind, limit] of [['full', full], ['fast', fast]]) {
    const cpu = process.threadCpuUsage(), initial = performance.now();
    for (let n = from; n < Math.min(to, limit); n++) {
      const index = n % configs.length, c = configs[index];
      const pair = c.pairings[Math.floor(n / configs.length) % c.pairings.length];
      const { home, away, hr, ar } = pair;
      const seed = m.deriveSeed(baseSeed, 'football-audit', n);
      if (kind === 'full') {
        const r = m.simulateMatch({ home, away, seed,
          rules: v.matchEngineRules ? v.matchEngineRules(c.context) : { homeAdvantage: c.context.homeAdvantage } });
        const stats = {};
        for (const key of ['shots', 'xg', 'fouls', 'corners', 'yellows', 'reds']) stats[key] = r.stats.home[key] + r.stats.away[key];
        stats.onTarget = r.stats.home.shotsOnTarget + r.stats.away.shotsOnTarget;
        stats.penalties = r.events.filter(e => e.type === 'penalty').length;
        stats.injuries = r.events.filter(e => e.type === 'injury').length;
        stats.homePossession = m.possessionPct(r.stats).home;
        collect(c.full, r.homeGoals, r.awayGoals, stats);
        recordTactics(c, kind, home, away, r.homeGoals, r.awayGoals);
      } else {
        const r = v.simulateFastModel ? v.simulateFastModel(home, away, seed, c.context)
          : m.quickMatch(hr, ar, seed, !c.context.homeAdvantage);
        collect(c.fast, r.homeGoals, r.awayGoals, r.totals);
        recordTactics(c, kind, home, away, r.homeGoals, r.awayGoals);
      }
    }
    const used = process.threadCpuUsage(cpu);
    elapsed[kind] = { cpu: used.user + used.system, wall: performance.now() - initial };
  }
  return { elapsed, rss: process.memoryUsage.rss(), ms: performance.now() - started,
    scenarios: configs.map(({ label, full, fast, tactics }) => ({ label, full, fast, tactics })) };
}

if (!isMainThread) parentPort.postMessage(evaluate(workerData));
else {
  const [folder = '.', fullArg = '2400', fastArg = '97600', workersArg = String(Math.min(8, availableParallelism())), seedArg = '20261208'] = process.argv.slice(2);
  const [full, fast, workers, baseSeed] = [fullArg, fastArg, workersArg, seedArg].map(Number);
  assert.ok([full, fast, workers, baseSeed].every(n => Number.isInteger(n) && n > 0));
  const started = performance.now(), repo = resolve(folder);
  // Full is expensive and its seeds are a prefix. Balance full and fast independently across workers.
  const jobs = [];
  for (const [start, end] of [[0, Math.min(full, fast)], [Math.min(full, fast), Math.max(full, fast)]]) {
    const size = Math.ceil((end - start) / workers);
    for (let from = start; from < end; from += size) jobs.push({ repo, from, to: Math.min(from + size, end), full, fast, baseSeed });
  }
  const all = scenarios.map(([label]) => ({ label, full: empty(), fast: empty(), tactics: { full: {}, fast: {} } }));
  const cpu = { full: 0, fast: 0 };
  let rss = 0, next = 0;
  const run = async () => {
    while (next < jobs.length) {
      const task = jobs[next++];
      const r = await new Promise((yes, no) => {
        const worker = new Worker(__filename, { workerData: task });
        worker.once('message', yes);
        worker.once('error', no);
        worker.once('exit', code => { if (code) no(Error('Worker ' + code)); });
      });
      for (const kind of ['full', 'fast']) cpu[kind] += r.elapsed[kind].cpu;
      rss = Math.max(rss, r.rss);
      for (const [i, group] of r.scenarios.entries()) for (const key of ['full', 'fast']) {
        for (const [name, stat] of Object.entries(group.tactics[key])) {
          const target = all[i].tactics[key][name] ||= { n: 0, wins: 0 };
          target.n += stat.n;
          target.wins += stat.wins;
        }
        for (const [name, num] of Object.entries(group[key])) {
          if (name === 'distribution') num.forEach((x, j) => { all[i][key][name][j] += x; });
          else all[i][key][name] += num;
        }
      }
    }
  };
  Promise.all(Array.from({ length: workers }, run)).then(() => {
    assert.equal(all.reduce((sum, x) => sum + x.full.n, 0), full);
    assert.equal(all.reduce((sum, x) => sum + x.fast.n, 0), fast);
    console.log(JSON.stringify({ full, fast, workers, baseSeed, wallMs: Math.round(performance.now() - started),
      fullCpuMs: Math.round(cpu.full / 1000), fastCpuMs: Math.round(cpu.fast / 1000), maxProcessRssMiB: Math.round(rss / 1024 ** 2), groups: all }, null, 2));
  }).catch(error => { console.error(error); process.exitCode = 1; });
}
