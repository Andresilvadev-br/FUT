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
import vm from 'node:vm';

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
swap("img-src data:; worker-src blob:;", "img-src data: 'self'; worker-src 'self' blob:; manifest-src 'self';");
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

// Novidades das últimas versões para a página inicial do site (site/novidades.json), lidas de src/changelog.js.
const sandbox = { window: {} };
vm.runInNewContext(readFileSync(join(root, 'src/changelog.js'), 'utf8'), sandbox);
const news = join(root, 'site/novidades.json');
const newsJson = JSON.stringify(sandbox.window.BRASFC_CHANGELOG.slice(0, 4).map(entry => ({
  version: entry.version, date: entry.date, title: entry.title, summary: entry.summary,
  items: [...(entry.novidades || []), ...(entry.melhorias || [])].slice(0, 3)
})), null, 1) + '\n';

if (process.argv.includes('--check')) {
  let current = '', currentNews = '';
  try { current = readFileSync(target, 'utf8'); } catch { /* ainda não gerado */ }
  try { currentNews = readFileSync(news, 'utf8'); } catch { /* ainda não gerado */ }
  if (current !== html || currentNews !== newsJson) {
    console.error('site/jogar/index.html ou site/novidades.json está desatualizado: rode node tools/build-web.mjs');
    process.exit(1);
  }
  console.log('site/jogar/index.html em dia.');
} else {
  writeFileSync(target, html);
  writeFileSync(news, newsJson);
  console.log(target + ' (' + Math.round(html.length / 1024) + ' KB)');
}
