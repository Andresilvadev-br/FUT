import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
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
  // Centro de Treinamento: telas e simulação da semana.
  APP_CT_STYLES: 'ct.css',
  // Stadium Experience: painéis da UltraPitch 2D e a grade do MultiView.
  APP_ULTRAPITCH_STYLES: 'ultrapitch.css',
  APP_WORLD_STYLES: 'world-online.css',
  // Next Generation online: design system próprio (Central Online e telas da liga).
  APP_ONLINE_NG_STYLES: 'online-ng.css',
  // Tela inicial do celular (isolada, prefixo mh-).
  APP_MOBILE_HOME_STYLES: 'mobile-home.css',
  APP_MOBILE_HOME: 'mobile-home.js',
  APP_ONLINE_MOTION_STYLES: 'online-motion.css',
  APP_ONLINE_MOTION: 'online-motion.js',
  // Arte do CT (retratos e cenários em SVG desenhados pelo jogo).
  APP_CT_ART: 'ct-arte.js',
  APP_CT: 'ct.js',
  // Funções que faltam em WebViews e Safaris mais antigos (vem antes de todos os scripts).
  APP_COMPAT: 'compat.js',
  APP_MOBILE: 'mobile.js',
  APP_MOTOR: 'motor-brasfc.js',
  APP_ENGINE: 'engine.js',
  APP_POSITIONS: 'posicoes-reais.js',
  APP_SOURCE_POSITIONS: 'posicoes-fonte.js',
  // Identidade das torcidas (alcunhas conferidas) dos clubes brasileiros do banco oficial.
  APP_FANS: 'torcidas.js',
  APP_PACKS: 'packs.js',
  APP_SAVES: 'saves.js',
  // Ultra Motion X 1.3.0 (Andresilvadev-br/ULTRA-MOTION-X, commit 25344fb), pacote pronto sem dependências.
  APP_MOTION: 'vendor/ultra-motion-x.js',
  // Premium Motion: manifesto de novidades e a camada cinematográfica sobre o Ultra Motion X.
  APP_CHANGELOG: 'changelog.js',
  // Grande atualização em etapas (Ultra Pitch 2D: Next Generation): roteiro e aviso ao entrar.
  APP_NEXTGEN: 'nextgen.js',
  APP_SPONSORS: 'sponsor-art.js',
  // Cena do menu principal (túnel e estádio desenhados em canvas).
  APP_STADIUM: 'menu-stadium.js',
  APP_UPDATE: 'update-cine.js',
  APP_CINEMA: 'cinema.js',
  APP_PITCH: 'pitch2d.js',
  APP_ULTRASTADIUM: 'ultra-stadium.js',
  APP_LIVINGWORLD: 'living-world.js',
  APP_ULTRAPITCH: 'ultrapitch.js',
  APP_SCREENUI: 'screen-ui.js',
  // Next Generation em movimento: tela de novidades com o estádio ao vivo, um capítulo por etapa.
  APP_NGTOUR: 'nextgen-tour.js',
  APP_ONLINE: 'online.js',
  APP_ONLINE_CAREER: 'online-career.js',
  APP_ONLINE_HUB: 'online-hub.js',
  APP_INTERFACE: 'app.js'
})) {
  const source = await readFile(root + 'src/' + name, 'utf8');
  html = html.replace('/* ' + placeholder + ' */', () => source.replace(/<\/script/gi, '<\\/script'));
}
// Versão do jogo e repositório de onde vêm as atualizações (o mesmo usado pelo BRASFC-V2.exe).
const { version } = JSON.parse(await readFile(root + 'package.json', 'utf8'));
const repo = process.env.BRASFC_UPDATE_REPO || 'Andresilvadev-br/FUT';
const { engineParts, engineHash } = await import('./engine-hash.mjs');
const await_parts = await engineParts(new URL('../src/', import.meta.url));
html = html.replace("'__BRASFC_ENGINE__'", () => JSON.stringify(engineHash(await_parts)));
html = html.replace("'__BRASFC_VERSION__'", JSON.stringify(version)).replace("'__BRASFC_REPO__'", JSON.stringify(repo));
// Sintaxe nova (||=, ??=, campos e blocos estáticos de classe) rebaixada para Chrome 80 / Safari 14:
// o APK roda em WebViews desatualizados e o site em iPhones com iOS 14 e 15. As funções novas vêm do compat.js.
try {
  const { transformSync } = await import('esbuild');
  html = html.replace(/<script>([\s\S]*?)<\/script>/g, (whole, code) => {
    if (!code.trim()) return whole;
    const out = transformSync(code, { target: ['chrome80', 'safari14'], supported: { destructuring: true }, charset: 'utf8', legalComments: 'inline' }).code;
    return '<script>' + out.replace(/<\/script/gi, '<\\/script') + '</script>';
  });
} catch (error) {
  if (process.env.CI) throw error;
  process.stderr.write('Aviso: sem esbuild (rode npm ci); o jogo sai sem a compatibilidade com navegadores antigos.\n');
}
await mkdir(dirname(output), { recursive: true });
await writeFile(output, html);
process.stdout.write(output + '\n');
