// Empacota o motor oficial do BRASFC (sem alterar uma linha) para o runtime dos Workers.
// O mesmo src/motor-brasfc.js + src/engine.js + src/saves.js que o jogo usa: o servidor simula com o código do jogo.
import { writeFile, rename } from 'node:fs/promises';
import { ENGINE_FILES as files, engineParts, engineHash } from '../../tools/engine-hash.mjs';
const atomicWrite = async (target, data) => {
  const temp = new URL(target.href + '.' + process.pid + '.tmp');
  await writeFile(temp, data);
  await rename(temp, target);
};
const root = new URL('../../src/', import.meta.url);
// O fallback de Node (require do motor) não existe nos Workers: aqui o motor já está em globalThis.
const parts = await engineParts(root);
const hash = engineHash(parts);
const out = `// GERADO por server/scripts/bundle-engine.mjs a partir de src/${files.join(', src/')}. Não edite.
// Impressão digital do motor: ${hash}
${parts[0]}
globalThis.BRASFC_MOTOR = BRASFC_MOTOR;
${parts[1]}
${parts[2]}
export const V2 = globalThis.V2, V2Saves = globalThis.V2Saves, ENGINE_HASH = ${JSON.stringify(hash)};
`;
await atomicWrite(new URL('../src/engine.generated.js', import.meta.url), out);
// Só o validador de saves (sem o motor): usado pelo save na nuvem para recusar arquivos que o jogo não abriria.
await atomicWrite(new URL('../src/saves.generated.js', import.meta.url), `// GERADO por server/scripts/bundle-engine.mjs a partir de src/saves.js. Não edite.
${parts[2]}
export const V2Saves = globalThis.V2Saves;
`);
console.log('motor empacotado', hash, (out.length / 1024 | 0) + ' KB');
