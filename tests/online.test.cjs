// World Online no jogo: a tela de conta entra no build, o endereço da API está liberado na CSP e a senha nunca é guardada.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'src/online.js'), 'utf8');

test('online.js entra no jogo e a API está liberada na CSP', () => {
  assert.match(fs.readFileSync(path.join(root, 'tools/build.mjs'), 'utf8'), /APP_ONLINE: 'online\.js'/);
  const html = fs.readFileSync(path.join(root, 'src/index.html'), 'utf8');
  assert.match(html, /\/\* APP_ONLINE \*\//);
  const api = /BRASFC_ONLINE_API \|\| '([^']+)'/.exec(src)[1];
  assert.match(html, new RegExp('connect-src[^;]*' + api.replace(/[.]/g, '\\.')));
});

test('a senha não é guardada: o armazenamento local só recebe tokens de sessão e ligações de save', () => {
  const writes = [...src.matchAll(/write\((\w+),/g)].map(m => m[1]);
  assert.deepEqual([...new Set(writes)].sort(), ['KEY', 'LINKS']);
  const saved = /session = data \? \{([^}]+)\}/.exec(src)[1];
  assert.doesNotMatch(saved, /pass/i);
  assert.match(saved, /accessToken/);
});

test('o envio de save sempre informa a versão base (o servidor recusa sobrescrever outro aparelho)', () => {
  assert.match(src, /'X-Save-Base-Version': String\(base\)/);
  assert.match(src, /save_conflict/);
});

test('o app liga a tela online ao menu e aos saves locais sem tocar no motor', () => {
  const app = fs.readFileSync(path.join(root, 'src/app.js'), 'utf8');
  assert.match(app, /case 'online': .*BrasfcOnline\?\.open\(onlineHooks\)/);
  assert.match(app, /importState: async value => \{\s*V2Saves\.validate\(value\);/);
});
