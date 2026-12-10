// BRASFC V2 no navegador (celular e computador): gera site/jogar/index.html a partir do jogo compilado.
//   node tools/build-web.mjs            grava site/jogar/index.html
//   node tools/build-web.mjs --check    só confere se o arquivo está em dia com o código (sai com erro se não)
// É o mesmo BRASFC-V2.html do Windows e do Android, mais o que o navegador precisa para instalar o jogo na tela
// inicial e abrir sem internet: manifesto, ícones e o service worker (site/jogar/sw.js).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const target = join(root, 'site/jogar/index.html');
const temp = mkdtempSync(join(tmpdir(), 'brasfc-web-'));
const built = join(temp, 'BRASFC-V2.html');
execFileSync(process.execPath, [join(root, 'tools/build.mjs'), built], { stdio: 'ignore' });
let html = readFileSync(built, 'utf8');
rmSync(temp, { recursive: true, force: true });

const swap = (from, to) => {
  if (!html.includes(from)) throw Error('Trecho não encontrado no jogo compilado: ' + from.slice(0, 60));
  html = html.replace(from, () => to);
};
// Service worker, manifesto e ícones vêm do próprio site.
swap("img-src data:;", "img-src data: 'self'; worker-src 'self'; manifest-src 'self';");
swap('<title>BRASFC V2</title>', [
  '<title>BRASFC V2 · Jogar</title>',
  '  <meta name="description" content="BRASFC V2 no navegador: manager de futebol grátis para jogar no celular ou no computador.">',
  '  <link rel="canonical" href="https://brasfc.pages.dev/jogar/">',
  '  <link rel="manifest" href="manifest.webmanifest">',
  '  <link rel="apple-touch-icon" href="icon-180.png">',
  '  <meta name="mobile-web-app-capable" content="yes">',
  '  <meta name="apple-mobile-web-app-capable" content="yes">',
  '  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">',
  '  <meta name="apple-mobile-web-app-title" content="BRASFC V2">',
  // Avisa o jogo (src/mobile.js) que está no site: registra o service worker e troca o texto de atualização.
  '  <script>window.BRASFC_WEB = true;</script>'
].join('\n'));

if (process.argv.includes('--check')) {
  let current = '';
  try { current = readFileSync(target, 'utf8'); } catch { /* ainda não gerado */ }
  if (current !== html) {
    console.error('site/jogar/index.html está desatualizado: rode node tools/build-web.mjs');
    process.exit(1);
  }
  console.log('site/jogar/index.html em dia.');
} else {
  writeFileSync(target, html);
  console.log(target + ' (' + Math.round(html.length / 1024) + ' KB)');
}
