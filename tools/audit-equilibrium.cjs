'use strict';

const assert = require('node:assert/strict');
const { join, resolve } = require('node:path');
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');

const positive = (hg, ag) => hg > ag ? 1 : 0;
const add = (moments, value) => {
  moments.sum += value;
  moments.square += value * value;
  moments.n++;
};
const moments = () => ({ n: 0, sum: 0, square: 0 });
const estimate = ({ n, sum, square }) => {
  const average = sum / n;
  const half = 1.96 * Math.sqrt(Math.max(0, (square - sum * average) / Math.max(1, n - 1)) / n);
  return [average, average - half, average + half];
};

function engines(M, V, home, away, seed, homeAdvantage = false) {
  const context = { country: 'BRA', homeAdvantage };
  const full = M.simulateMatch({ home, away, seed, rules: V.matchEngineRules(context), ai: { home: false, away: false } });
  const fast = V.simulateFastModel(home, away, seed, context);
  return [full, fast];
}

function makeTeam(M, id, formation, style, level = 66, instruction, attribute, roster = 0, population = 757) {
  const rng = M.createRng(M.deriveSeed(population, roster));
  const positions = ['GOL', 'GOL', 'ZAG', 'ZAG', 'ZAG', 'LD', 'LE', 'LD', 'LE', 'VOL', 'VOL', 'MC', 'MC', 'MC', 'MEI', 'MEI', 'PD', 'PE', 'ATA', 'ATA', 'ATA', 'PE'];
  const players = positions.map((position, index) => {
    const { attributes } = M.generateAttributes(position, level + rng.int(-5, 5), rng);
    const overall = M.computeOverall(attributes, position);
    if (attribute) attributes[attribute] = Math.min(99, attributes[attribute] + 18);
    return { id: id + ':' + index, name: id + ':' + index, shortName: String(index), number: index + 1, position, attributes,
      condition: 94 + index % 7, age: 24, overall, potential: 70 };
  });
  // Só a formação altera quais atletas entram. Uma mudança de atributo mantém a escalação do controle.
  const lineup = M.bestEleven(formation, attribute ? makeTeam(M, id, formation, style, level, instruction, null, roster, population).players : players);
  const mentality = 'equilibrada';
  const instructions = M.presetInstructions(mentality, style);
  if (instruction) {
    const last = M.valueAt(instruction, M.INSTRUCTION_LABELS[instruction].options.length - 1);
    instructions[instruction] = last === instructions[instruction] ? M.valueAt(instruction, 0) : last;
  }
  return { id, name: id, short: id, players, colors: { primary: '#29483c', secondary: '#f0f0f0' },
    tactic: { formation, lineup, bench: M.bestBench(players, lineup), mentality, style, instructions } };
}

function factor(M, V, item) {
  const { group, value, pairs, baseSeed = 20261209 } = item;
  const population = baseSeed === 20261209 ? 757 : baseSeed;
  const formation = group === 'formação' ? value : group === 'combinação' ? '4-3-3' : '4-2-3-1';
  const style = group === 'estilo' ? value : group === 'combinação' ? 'posse' : 'vertical';
  const nRosters = baseSeed === 20261209 ? 4 : 12;
  const teams = Array.from({ length: nRosters }, (_, index) => [
    makeTeam(M, 'A', formation, style, 66, group === 'ordem' ? value : null, group === 'atributo' ? value : null, index, population),
    makeTeam(M, 'B', '4-2-3-1', 'vertical', 66, null, null, index, population)
  ]);
  const wins = [moments(), moments()], goals = [moments(), moments()];
  const winGap = moments(), goalsGap = moments();
  for (let i = 0; i < pairs; i++) {
    const seed = M.deriveSeed(baseSeed, 'equilibrium-factor', i);
    const [a, b] = teams[i % teams.length];
    const home = engines(M, V, a, b, seed), away = engines(M, V, b, a, seed);
    const w = home.map((r, j) => .5 * (positive(r.homeGoals, r.awayGoals) + positive(away[j].awayGoals, away[j].homeGoals)));
    const g = home.map((r, j) => .5 * (r.homeGoals + r.awayGoals + away[j].homeGoals + away[j].awayGoals));
    for (const lane of [0, 1]) { add(wins[lane], w[lane]); add(goals[lane], g[lane]); }
    add(winGap, w[0] - w[1]);
    add(goalsGap, g[0] - g[1]);
  }
  return { group, value, gamesPerEngine: pairs * 2, win: wins.map(estimate), goals: goals.map(estimate), winGap: estimate(winGap), goalsGap: estimate(goalsGap) };
}

function league(M, V, { index, baseSeed = 20261209 }) {
  const population = baseSeed === 20261209 ? 757 : baseSeed;
  const teams = [60, 64, 68, 72].map((level, i) => makeTeam(M, String(i), M.FORMATION_IDS[(i + index) % 7], M.STYLES[(i * 2 + index) % M.STYLES.length], level, null, null, index % 8, population));
  const scores = [0, 1].map(() => teams.map((_, i) => ({ i, pts: 0, diff: 0 })));
  for (const [i, home] of teams.entries()) for (const [j, away] of teams.entries()) {
    if (i === j) continue;
    const seed = M.deriveSeed(baseSeed, 'equilibrium-league', index, i, j);
    const results = engines(M, V, home, away, seed, true);
    for (const [lane, r] of results.entries()) {
      const diff = r.homeGoals - r.awayGoals, a = scores[lane][i], b = scores[lane][j];
      a.pts += diff > 0 ? 3 : diff === 0 ? 1 : 0;
      b.pts += diff < 0 ? 3 : diff === 0 ? 1 : 0;
      a.diff += diff;
      b.diff -= diff;
    }
  }
  const standings = scores.map(table => [...table].sort((a, b) => b.pts - a.pts || b.diff - a.diff || a.i - b.i).map(t => t.i));
  return { index, points: scores.map(t => t.map(r => r.pts)), standings };
}

if (!isMainThread) {
  const { root, jobs } = workerData;
  require(join(root, 'src/engine.js'));
  const V = globalThis.V2, M = V.motor;
  parentPort.postMessage(jobs.map(job => job.index === undefined ? factor(M, V, job) : league(M, V, job)));
} else {
  const [rootArg = '.', mode = 'factor', workersArg = '8', multiplierArg = '1', selector, seedArg = '20261209'] = process.argv.slice(2);
  const root = resolve(rootArg), workers = Number(workersArg), scale = Number(multiplierArg);
  assert.ok(Number.isInteger(workers) && workers > 0 && scale > 0);
  require(join(root, 'src/engine.js'));
  const M = globalThis.V2.motor;
  const make = (group, values, n) => values.map(value => ({ group, value, pairs: Math.max(1, Math.round(n * scale)) }));
  const focus = [
    ...make('formação', ['3-4-3', '4-3-3', '4-2-3-1'], 600),
    ...make('estilo', ['posse', 'pressao'], 600),
    ...make('combinação', ['posse + 4-3-3'], 600),
    ...make('atributo', ['velocidade'], 600)
  ];
  const jobs = mode === 'focus' ? focus : mode === 'league' ? Array.from({ length: Math.round(200 * scale) }, (_, index) => ({ index })) :
    [...make('formação', M.FORMATION_IDS, 160), ...make('estilo', M.STYLES, 160), ...make('combinação', ['posse + 4-3-3'], 256),
      ...make('ordem', M.INSTRUCTION_KEYS, 32), ...make('atributo', M.ALL_ATTRIBUTES, 32)];
  const batches = Array.from({ length: workers }, () => ({ size: 0, list: [] }));
  for (const job of jobs) {
    if (selector && !selector.split(',').includes(job.value)) continue;
    const batch = batches.reduce((best, item) => item.size < best.size ? item : best);
    batch.list.push({ ...job, baseSeed: Number(seedArg) });
    batch.size += job.pairs || 6;
  }
  Promise.all(batches.filter(b => b.size).map(batch => new Promise((done, fail) => {
    const worker = new Worker(__filename, { workerData: { root, jobs: batch.list } });
    worker.once('message', done);
    worker.once('error', fail);
    worker.once('exit', code => { if (code) fail(Error('Worker ' + code)); });
  }))).then(result => console.log(JSON.stringify(result.flat(), null, 2))).catch(error => { console.error(error); process.exitCode = 1; });
}
