// Impressão digital do motor (o mesmo cálculo no jogo e no servidor). Cliente e servidor com o mesmo hash refazem a
// rodada lance a lance; com hash diferente, o jogo só mostra o resultado oficial.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
export const ENGINE_FILES = ['motor-brasfc.js', 'engine.js', 'saves.js'];
export const NODE_FALLBACK = "(typeof require === 'function' ? require('./motor-brasfc.js') : null)";
export async function engineParts(srcDir) {
  const parts = await Promise.all(ENGINE_FILES.map(f => readFile(new URL(f, srcDir), 'utf8')));
  if (!parts[1].includes(NODE_FALLBACK)) throw Error('engine.js mudou: revise o empacotador do servidor');
  parts[1] = parts[1].replace(NODE_FALLBACK, 'null');
  return parts;
}
export const engineHash = parts => createHash('sha256').update(parts.join('\n')).digest('hex').slice(0, 16);
