// Equivalência do motor do BRASFC original dentro do V2.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { casos, resumo } from './fixtures/motor-casos.mjs';

const require = createRequire(import.meta.url);
const M = require('../src/motor-brasfc.js');
const ref = JSON.parse(readFileSync(new URL('./fixtures/motor-referencia.json', import.meta.url), 'utf8'));
const digest = (o) => createHash('sha256').update(JSON.stringify(o)).digest('hex');

test('o pacote é o motor 0.5.3 do BRASFC original', () => {
  assert.equal(M.ENGINE_VERSION, ref.motor);
});

test('as 12 partidas de referência saem idênticas às do TypeScript original, evento por evento', () => {
  const out = casos(M).map((c) => resumo(M, c));
  out.forEach((o, i) => {
    assert.equal(o.hg + 'x' + o.ag, ref.casos[i].placar, 'placar do caso ' + i);
    assert.equal(o.n, ref.casos[i].eventos, 'eventos do caso ' + i);
    assert.equal(digest(o), ref.casos[i].sha256, 'impressão digital do caso ' + i);
  });
});

test('o pacote corresponde ao código em vendor/brasfc-motor', async () => {
  // Reempacota em memória e compara com o arquivo versionado (evita editar o pacote à mão).
  let esbuild;
  try { esbuild = await import('esbuild'); } catch { return; }
  const root = new URL('../', import.meta.url).pathname;
  const res = await esbuild.build({
    entryPoints: [root + 'vendor/brasfc-motor/index.ts'], bundle: true, format: 'iife', globalName: 'BRASFC_MOTOR', target: 'es2020', charset: 'utf8',
    alias: { '#lib': root + 'vendor/brasfc-motor/lib' }, tsconfigRaw: '{}', write: false, logLevel: 'silent',
    banner: { js: '// GERADO por tools/bundle-motor.mjs a partir de vendor/brasfc-motor (motor do BRASFC original). Não edite.' },
    footer: { js: "if (typeof module !== 'undefined') module.exports = BRASFC_MOTOR;" }
  });
  assert.equal(res.outputFiles[0].text, readFileSync(root + 'src/motor-brasfc.js', 'utf8'));
});

const original = process.env.BRASFC_ORIGINAL || new URL('../../andresilvadev-br/brasfc', import.meta.url).pathname;
test('os arquivos de vendor/ são cópias sem alteração do BRASFC original', { skip: !existsSync(original + '/src/lib/engine/match.ts') && 'repositório original ausente' }, () => {
  const dir = new URL('../vendor/brasfc-motor/lib/', import.meta.url).pathname;
  for (const f of ['engine/match.ts', 'engine/types.ts', 'engine/attributes.ts', 'engine/geometry.ts', 'engine/tactics.ts', 'engine/instructions.ts', 'engine/roles.ts', 'engine/stats.ts', 'engine/ai-coach.ts', 'engine/narration.ts', 'engine/teams.ts',
    'domain/rng.ts', 'domain/positions.ts', 'domain/player-orders.ts', 'domain/tactics.ts', 'domain/quick.ts', 'domain/tactical.ts', 'domain/lineup-optimizer.ts']) {
    assert.equal(readFileSync(dir + f, 'utf8'), readFileSync(original + '/src/lib/' + f, 'utf8'), f);
  }
});
