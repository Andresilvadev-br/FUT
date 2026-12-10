import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(process.argv[2] || root + 'dist/BRASFC-V2.html');
let html = await readFile(root + 'src/index.html', 'utf8');
for (const [placeholder, name] of Object.entries({
  APP_STYLES: 'styles.css',
  APP_CINEMA_STYLES: 'cinema.css',
  // Fase 06: camada visual premium, carregada por último para valer sobre as duas acima.
  APP_PREMIUM_STYLES: 'premium.css',
  // Celular (deitado e em pé): carregado depois de tudo para valer sobre o layout do computador.
  APP_MOBILE_STYLES: 'mobile.css',
  APP_MOBILE: 'mobile.js',
  APP_MOTOR: 'motor-brasfc.js',
  APP_ENGINE: 'engine.js',
  APP_POSITIONS: 'posicoes-reais.js',
  APP_SOURCE_POSITIONS: 'posicoes-fonte.js',
  APP_PACKS: 'packs.js',
  APP_SAVES: 'saves.js',
  // Ultra Motion X 1.3.0 (Andresilvadev-br/ULTRA-MOTION-X, commit 25344fb), pacote pronto sem dependências.
  APP_MOTION: 'vendor/ultra-motion-x.js',
  // Premium Motion: manifesto de novidades e a camada cinematográfica sobre o Ultra Motion X.
  APP_CHANGELOG: 'changelog.js',
  APP_SPONSORS: 'sponsor-art.js',
  // Cena do menu principal (túnel e estádio desenhados em canvas).
  APP_STADIUM: 'menu-stadium.js',
  APP_UPDATE: 'update-cine.js',
  APP_CINEMA: 'cinema.js',
  APP_INTERFACE: 'app.js'
})) {
  const source = await readFile(root + 'src/' + name, 'utf8');
  html = html.replace('/* ' + placeholder + ' */', () => source.replace(/<\/script/gi, '<\\/script'));
}
// Versão do jogo e repositório de onde vêm as atualizações (o mesmo usado pelo BRASFC-V2.exe).
const { version } = JSON.parse(await readFile(root + 'package.json', 'utf8'));
const repo = process.env.BRASFC_UPDATE_REPO || 'Andresilvadev-br/FUT';
html = html.replace("'__BRASFC_VERSION__'", JSON.stringify(version)).replace("'__BRASFC_REPO__'", JSON.stringify(repo));
await mkdir(dirname(output), { recursive: true });
await writeFile(output, html);
process.stdout.write(output + '\n');
