// Empacota o motor oficial do BRASFC (sem alterar uma linha) para o runtime dos Workers.
// O mesmo src/motor-brasfc.js + src/engine.js + src/saves.js que o jogo usa: o servidor simula com o código do jogo.
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const root = new URL('../../src/', import.meta.url);
const files = ['motor-brasfc.js', 'engine.js', 'saves.js'];
const parts = await Promise.all(files.map(f => readFile(new URL(f, root), 'utf8')));
// O fallback de Node (require do motor) não existe nos Workers: aqui o motor já está em globalThis.
const fallback = "(typeof require === 'function' ? require('./motor-brasfc.js') : null)";
if (!parts[1].includes(fallback)) throw Error('engine.js mudou: revise o empacotador do servidor');
parts[1] = parts[1].replace(fallback, 'null');
const hash = createHash('sha256').update(parts.join('\n')).digest('hex').slice(0, 16);
const out = `// GERADO por server/scripts/bundle-engine.mjs a partir de src/${files.join(', src/')}. Não edite.
// Impressão digital do motor: ${hash}
${parts[0]}
globalThis.BRASFC_MOTOR = BRASFC_MOTOR;
${parts[1]}
${parts[2]}
export const V2 = globalThis.V2, V2Saves = globalThis.V2Saves, ENGINE_HASH = ${JSON.stringify(hash)};
`;
await writeFile(new URL('../src/engine.generated.js', import.meta.url), out);
// Só o validador de saves (sem o motor): usado pelo save na nuvem para recusar arquivos que o jogo não abriria.
await writeFile(new URL('../src/saves.generated.js', import.meta.url), `// GERADO por server/scripts/bundle-engine.mjs a partir de src/saves.js. Não edite.
${parts[2]}
export const V2Saves = globalThis.V2Saves;
`);
console.log('motor empacotado', hash, (out.length / 1024 | 0) + ' KB');
