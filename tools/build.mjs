import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(process.argv[2] || root + 'dist/BRASFC-V2.html');
let html = await readFile(root + 'src/index.html', 'utf8');
for (const [placeholder, name] of Object.entries({
  APP_STYLES: 'styles.css',
  APP_MOTOR: 'motor-brasfc.js',
  APP_ENGINE: 'engine.js',
  APP_PACKS: 'packs.js',
  APP_INTERFACE: 'app.js'
})) {
  const source = await readFile(root + 'src/' + name, 'utf8');
  html = html.replace('/* ' + placeholder + ' */', () => source.replace(/<\/script/gi, '<\\/script'));
}
await mkdir(dirname(output), { recursive: true });
await writeFile(output, html);
process.stdout.write(output + '\n');
