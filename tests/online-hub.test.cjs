// Central Online (Next Generation): desenha só o que o servidor mandou — próximo jogo, posição, forma, contagem com a
// hora do servidor e pendências reais; sem cartão, não inventa dados.
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const code = fs.readFileSync(path.join(__dirname, '../src/online-hub.js'), 'utf8');
const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

function load(careers, clock = 0) {
  const O = { esc, _ui: { form: {}, busy: '' }, me: () => ({ profile: { displayName: 'André' } }), rerender() {},
    button: (title, action, value, style) => '<button data-action="' + action + '" data-value="' + esc(value) + '" class="' + style + '">' + title + '</button>' };
  const lobby = { careers, loaded: true, fetchedAt: 1 };
  const C = { hub: () => ({ lobby, countryName: c => c, clubInfo: () => null, modeText: c => c.mode, face: n => '<i>' + esc(n) + '</i>', crest: (id, info) => '<span class="crest" data-id="' + esc(id) + '">' + esc(info.name) + '</span>', now: () => Date.now() + clock }), cachedMedia: async () => null, refreshQuiet: async () => {} };
  const context = vm.createContext({ BrasfcOnline: O, BrasfcOnlineCareer: C, document: { querySelectorAll: () => [], querySelector: () => null, hidden: false }, setInterval: () => 1, clearInterval() {}, Date, Math, Number, String, Object, Array, Map, JSON, Promise });
  vm.runInContext(code, context);
  return context.BrasfcOnlineHub;
}
const coaches = [{ name: 'André', me: true, clubId: 'f' }, { name: 'Bia', clubId: 'p' }];

test('cartão do servidor vira o Próximo compromisso com adversário, posição, forma e contagem', () => {
  const at = Date.now() + 3 * 3600e3 + 5 * 60e3;
  const card = { clubId: 'f', club: 'Flamengo', color: '#c00000', league: 'Série A', rank: 3, size: 20, points: 10, games: 5, budget: 12_300_000, form: ['V', 'E', 'D'],
    next: { week: 6, home: true, rivalId: 'p', rival: 'Palmeiras', comp: 'Série A', rivalCoach: 1 } };
  const hub = load([{ id: 'c1', name: 'Liga', status: 'running', mode: 'agendado', countries: ['BRA'], maxCoaches: 4, coaches,
    live: { mode: 'agendado', year: 2026, nextRoundAt: at, ready: false, readyCount: 0, coachCount: 2, onlineCount: 2, offers: 1, card, rivals: [{ index: 1, name: 'Bia', club: 'Palmeiras' }] } }]);
  const html = hub.page();
  assert.match(html, /og-feature/);
  assert.match(html, /Flamengo/); assert.match(html, /Palmeiras/);
  assert.match(html, /3º/); assert.match(html, /de 20 · Série A/);
  assert.match(html, /r-V/); assert.match(html, /r-D/);
  assert.match(html, /data-og-at="\d+"/);
  assert.match(html, />0?3:0[45]:\d\d</, 'contagem regressiva hh:mm:ss');
  assert.match(html, /Bia/, 'adversário humano aparece pelo nome do treinador');
  assert.match(html, /1 proposta aberta/);
  assert.match(html, /data-action="online-oc-play" data-value="c1"/);
});

test('sem cartão (servidor antigo) não inventa posição nem adversário; sala sem clube vira pendência', () => {
  const hub = load([
    { id: 'c1', name: 'Liga', status: 'running', mode: 'classico', countries: ['BRA'], maxCoaches: 4, coaches },
    { id: 'c2', name: 'Sala', status: 'lobby', mode: 'classico', countries: ['BRA'], maxCoaches: 4, owner: false, coaches: [{ name: 'André', me: true, clubId: null }] },
  ]);
  const html = hub.page();
  assert.doesNotMatch(html, /Posição/);
  assert.match(html, /Abra a liga para ver o próximo jogo/);
  assert.match(html, /Escolha o seu clube/);
  assert.match(html, /data-action="online-oc-lobby" data-value="c2"/);
});

test('contagem usa a hora do servidor e passa para dias quando falta muito', () => {
  const hub = load([]);
  assert.equal(hub.countdown(90_000, 0), '00:01:30');
  assert.equal(hub.countdown(3 * 86400e3 + 2 * 3600e3, 0), '3 dias 02h');
  assert.equal(hub.countdown(0, 5000), '00:00:00');
  assert.match(hub.page(), /Sua primeira liga começa aqui/);
});
