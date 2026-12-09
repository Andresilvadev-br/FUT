'use strict';

const { spawn } = require('node:child_process');
const { join } = require('node:path');

const scenarios = Array.from({ length: 10 }, (_, i) => ['--coaches', String(i + 1), '--size', '1366x768']);
scenarios.push(
  ['--coaches', '10', '--mode', 'same', '--layout', 'sequencial', '--rounds', '2'],
  ['--coaches', '10', '--mode', 'mixed', '--crash', '--size', '2560x1440'],
  ['--coaches', '6', '--layout', 'sequencial', '--crash', '--size', '1280x720'],
  ['--coaches', '4', '--motion', '--size', '3840x2160'],
  ['--coaches', '3', '--size', '1024x768', '--rounds', '2']
);

function run(args) {
  return new Promise((done, reject) => {
    const child = spawn(process.execPath, [join(__dirname, 'audit-multiplayer.cjs'), ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '', errors = '';
    child.stdout.on('data', data => { output += data; });
    child.stderr.on('data', data => { errors += data; });
    child.on('error', reject);
    child.on('close', code => {
      if (code) done({ args, code, errors });
      else {
        try { done({ args, code, result: JSON.parse(output) }); }
        catch (error) { reject(error); }
      }
    });
  });
}

async function main() {
  const count = Number(process.env.AUDIT_WORKERS || 2);
  if (!Number.isInteger(count) || count < 1 || count > 4) throw new RangeError('AUDIT_WORKERS deve ter valor de 1 a 4.');
  let next = 0, passed = 0;
  await Promise.all(Array.from({ length: count }, async () => {
    while (next < scenarios.length) {
      const i = next++;
      const report = await run(scenarios[i]);
      if (report.code === 0) passed++;
      console.log(JSON.stringify({ scenario: i + 1, ...report }));
    }
  }));
  console.log(JSON.stringify({ passed, total: scenarios.length }));
  process.exitCode = passed === scenarios.length ? 0 : 1;
}

main().catch(error => { console.error(error); process.exitCode = 1; });
