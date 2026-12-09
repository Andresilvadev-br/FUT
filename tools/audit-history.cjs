'use strict';
const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const { join, resolve } = require('node:path');
const { performance } = require('node:perf_hooks');
const root = resolve(__dirname, '..');
const bank = resolve(process.argv[2]);
const rounds = Number(process.argv[3] || 5);
assert.ok(Number.isInteger(rounds) && rounds > 0);
require(join(root, 'src/engine.js'));
require(join(root, 'src/packs.js'));
require(join(root, 'src/saves.js'));
(async () => {
  const { catalog } = await V2Packs.fetchOfficial(undefined, async url => new Response(await readFile(join(bank, url.split('/').at(-1)))));
  const state = V2.createCareer(catalog, Object.keys(catalog.leagues), [{ name: 'A', clubId: 'bra/flamengo' }], 'world-football-03');
  const rss = [];
  for (let i = 0; i < rounds && !state.complete; i++) {
    const start = performance.now();
    V2.finishRound(state, V2.beginRound(state));
    const memory = process.memoryUsage();
    rss.push({ ms: Math.round(performance.now() - start), heap: Math.round(memory.heapUsed / 1024 ** 2) });
  }
  let count = 0, compact = 0, raw = 0, athleteLines = 0;
  for (const result of state.results) {
    const { playerLines, ...other } = result;
    if (!playerLines) continue;
    const decoded = V2.resultPlayers(result);
    assert.equal(Object.keys(decoded).length, playerLines.length / 6);
    athleteLines += Object.keys(decoded).length;
    compact += Buffer.byteLength(JSON.stringify(result));
    raw += Buffer.byteLength(JSON.stringify({ ...other, players: decoded }));
    count++;
  }
  V2Saves.validate(state);
  console.log(JSON.stringify({ all: state.results.length, count, compact, raw, athleteLines, rss }, null, 2));
})().catch(error => { console.error(error); process.exitCode = 1; });
