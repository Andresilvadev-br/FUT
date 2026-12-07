// Empacota o motor do BRASFC original (vendor/brasfc-motor) em src/motor-brasfc.js.
// O resultado é versionado: o build do jogo (tools/build.mjs) continua sem dependências.
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
await build({
  entryPoints: [root + 'vendor/brasfc-motor/index.ts'],
  bundle: true,
  format: 'iife',
  globalName: 'BRASFC_MOTOR',
  target: 'es2020',
  charset: 'utf8',
  alias: { '#lib': root + 'vendor/brasfc-motor/lib' },
  banner: { js: '// GERADO por tools/bundle-motor.mjs a partir de vendor/brasfc-motor (motor do BRASFC original). Não edite.' },
  footer: { js: "if (typeof module !== 'undefined') module.exports = BRASFC_MOTOR;" },
  tsconfigRaw: '{}',
  outfile: root + 'src/motor-brasfc.js',
  logLevel: 'warning'
});
process.stdout.write('src/motor-brasfc.js\n');
