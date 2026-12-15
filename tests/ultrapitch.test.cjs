'use strict';
// UltraPitch 2D: preferências, MultiView (partidas distintas e grade), pacotes gráficos e estádio pelo clube.
const assert = require('node:assert/strict');
const test = require('node:test');
const UP = require('../src/ultrapitch.js');

test('preferências: valores fora do esperado voltam ao padrão; estádio não é mais escolha da tela', () => {
  const clean = UP.sanitize({ mode: 'ultrapitch', quality: 'hiper', uiScale: 9, accent: 'red', bannerText: '<b>Vai</b>', audio: { master: 3 }, architecture: 'arena', time: 'noite' });
  assert.equal(clean.mode, 'ultrapitch');
  assert.equal(clean.quality, 'auto');
  assert.equal(clean.uiScale, 1.3);
  assert.equal(clean.accent, UP.DEFAULTS.accent);
  assert.equal(clean.bannerText, 'bVai/b');
  assert.equal(clean.audio.master, 1);
  assert.equal(clean.architecture, undefined);
  assert.equal(clean.time, undefined);
  assert.deepEqual(Object.keys(UP.QUALITY).map(k => UP.QUALITY[k].fps), [30, 60, 120, 0]);
});

test('MultiView: um painel por partida distinta com treinador humano (tabela de exemplos)', () => {
  const f = (id, home, away) => ({ id, fixture: { id, home, away, comp: 'BRA-1' } });
  const round = [f('a', 'h1', 'x'), f('b', 'y', 'h2'), f('c', 'h3', 'h4'), f('d', 'z', 'w'), f('e', 'h5', 'q')];
  // 5 treinadores, dois deles no mesmo jogo → 4 painéis
  assert.deepEqual(UP.distinctMatches(round, ['h1', 'h2', 'h3', 'h4', 'h5']), [0, 1, 2, 4]);
  // 2 treinadores no mesmo jogo → 1 painel
  assert.deepEqual(UP.distinctMatches(round, ['h3', 'h4']), [2]);
  // 1 treinador → 1 painel; jogo sem humano não aparece
  assert.deepEqual(UP.distinctMatches(round, ['h5']), [4]);
  // entradas repetidas da mesma partida (mesmo id) contam uma vez; vazias são ignoradas
  assert.deepEqual(UP.distinctMatches([round[0], null, { ...round[0] }], ['h1']), [0]);
  // sem id: chave por competição + mandante + visitante
  assert.deepEqual(UP.distinctMatches([{ fixture: { home: 'h1', away: 'x', comp: 'C' } }, { fixture: { home: 'h1', away: 'x', comp: 'C' } }], ['h1']), [0]);
});

test('MultiView: grade 1 cheio, 2 lado a lado, 3 adaptável, 4 em 2×2, 5 com 3 em cima e 2 embaixo', () => {
  const cover = layout => { const cells = new Set(); for (const [c, r, w, h] of layout.areas) for (let x = c; x < c + w; x++) for (let y = r; y < r + h; y++) { const key = x + ':' + y; assert.ok(!cells.has(key), 'sem sobreposição'); cells.add(key); } return cells.size; };
  for (const portrait of [false, true]) for (let n = 1; n <= 5; n++) {
    const layout = UP.gridLayout(n, portrait);
    assert.equal(layout.areas.length, n);
    assert.ok(cover(layout) <= layout.cols * layout.rows);
    for (const [c, r, w, h] of layout.areas) { assert.ok(c >= 1 && c + w - 1 <= layout.cols); assert.ok(r >= 1 && r + h - 1 <= layout.rows); }
  }
  assert.deepEqual(UP.gridLayout(1).areas, [[1, 1, 6, 1]]);
  assert.deepEqual(UP.gridLayout(2).areas.map(a => a[1]), [1, 1]);
  assert.deepEqual(UP.gridLayout(4).areas.map(a => a[2]), [3, 3, 3, 3]);
  const five = UP.gridLayout(5).areas;
  assert.equal(five.filter(a => a[1] === 1).length, 3);
  assert.equal(five.filter(a => a[1] === 2).length, 2);
});

test('pacote gráfico: valida, ignora o que não passa e recusa formato errado', () => {
  assert.throws(() => UP.packs.validate({ format: 'outro' }), /pacote gráfico/);
  assert.throws(() => UP.packs.validate({ format: 'brasfc-pacote-grafico', version: 1, id: 'X Y' }), /Identificador/);
  assert.throws(() => UP.packs.validate({ format: 'brasfc-pacote-grafico', version: 1, id: 'ok' }, 30 * 1024 * 1024), /grande demais/);
  const { pack, problems } = UP.packs.validate({
    format: 'brasfc-pacote-grafico', version: 1, id: 'teste', name: '<i>Teste</i>',
    clubs: { 'bra-1-1': { colors: ['#C4161C', 'azul', '#111111'], stadium: { architecture: 'arena', tiers: 9, seats: '#ff0000', image: 'nao-existe' }, banners: ['Vamos <b>', 'x'.repeat(60)], grass: 'xadrez', scenery: 'litoral', flag: 'bandeira' }, vazio: { colors: ['nada'] } },
    assets: { bandeira: 'data:image/png;base64,iVBORw0KGgo=', ruim: 'javascript:alert(1)' },
    sounds: { goal: 'data:audio/mpeg;base64,SUQz', whistle: 'data:image/png;base64,AAAA' },
  });
  const look = pack.clubs['bra-1-1'];
  assert.deepEqual(look.colors, ['#c4161c', '#111111']);
  assert.deepEqual(look.stadium, { architecture: 'arena', tiers: 3, seats: '#ff0000' });
  assert.equal(look.banners[0], 'Vamos b');
  assert.equal(look.banners[1].length, 28);
  assert.equal(look.scenery, 'litoral');
  assert.equal(look.flag, 'bandeira');
  assert.equal(pack.clubs.vazio, undefined);
  assert.equal(pack.assets.ruim, undefined);
  assert.deepEqual(Object.keys(pack.sounds), ['goal']);
  assert.equal(pack.name, 'iTeste/i');
  assert.ok(problems.some(p => p.includes('ruim')) && problems.some(p => p.includes('vazio')));
});

test('estádio pelo clube: capacidade define o tamanho, obras definem o resto; sem obras vale o automático', () => {
  const home = { id: 'h', name: 'Clube Casa', color: '#c4161c' }, away = { id: 'a', name: 'Clube Fora', color: '#2f6fd6' };
  const small = UP.stadiumFor(home, away, { capacity: 4000, arena: { style: 'modesto', roof: 0, seats: 0, lights: 0, screen: 0, access: 0, pitch: 0, custom: true } });
  const big = UP.stadiumFor(home, away, { capacity: 78000, arena: { style: 'arena', roof: 3, seats: 3, lights: 3, screen: 2, access: 3, pitch: 2, custom: true } });
  assert.equal(small.architecture, 'modesto'); assert.equal(small.tiers, 1); assert.equal(small.roof, false); assert.equal(small.standColors, 'concreto');
  assert.equal(big.architecture, 'arena'); assert.equal(big.tiers, 3); assert.equal(big.roofLevel, 3); assert.equal(big.standColors, 'listras'); assert.equal(big.screen, 2);
  assert.ok(big.size > small.size || small.architecture !== big.architecture);
  const auto = UP.stadiumFor(home, away, { capacity: 30000 });
  assert.ok(['europeu', 'popular'].includes(auto.architecture));
  // mesmo jogo, mesma semana → mesmo estádio, mesmo horário e clima (determinístico)
  assert.deepEqual(UP.stadiumFor(home, away, { capacity: 30000, week: 4 }), UP.stadiumFor(home, away, { capacity: 30000, week: 4 }));
  // cores do clube e uniforme visitante sem confundir
  const p = UP.palette(home);
  assert.match(p.primary, /^#[0-9a-f]{6}$/);
  assert.notEqual(big.kits.home, big.kits.away);
});

test('torcidas: os 64 clubes brasileiros do banco oficial têm alcunhas conferidas, com fonte; o estádio usa as faixas', () => {
  require('../src/torcidas.js');
  const table = globalThis.BRASFC_FAN_IDENTITY;
  const keys = Object.keys(table);
  assert.equal(keys.length, 64);
  for (const key of keys) {
    const fan = table[key];
    assert.match(key, /^bra\/[a-z0-9-]+$/);
    assert.ok(fan.apelidos.length >= 1, key + ' sem alcunha');
    for (const nick of fan.apelidos) assert.ok(nick.length >= 2 && nick.length <= 28 && !/[<>[\]{}|=]|http/.test(nick), key + ': ' + nick);
    assert.ok(fan.mosaico === null || /^[A-ZÀ-Ü]{3,6}$/.test(fan.mosaico), key + ' mosaico ' + fan.mosaico);
    assert.match(fan.fonte, /^pt\.wikipedia\.org\/wiki\//);
  }
  const sport = UP.stadiumFor({ id: 'bra/sport', name: 'Sport', colors: ['#d40000', '#000000'] }, { id: 'bra/nautico', name: 'Náutico', colors: ['#d40000', '#ffffff'] }, { capacity: 30000 });
  assert.ok(sport.chants.every(text => table['bra/sport'].apelidos.map(t => t.toUpperCase()).includes(text)), JSON.stringify(sport.chants));
  assert.equal(sport.awayBanner, 'ALVIRRUBRO');
  assert.equal(UP.stadiumFor({ id: 'bra/flamengo', name: 'Flamengo' }, { name: 'X' }, { capacity: 70000 }).mosaic, 'MENGÃO');
  // Clube sem entrada (fictício, criado ou de patch): nome do clube, sem inventar tradição.
  const own = UP.stadiumFor({ id: 'meu-clube', name: 'Vila do Sol' }, { name: 'Outro' }, { capacity: 20000 });
  assert.equal(own.fan, null);
  assert.ok(own.chants.every(text => !Object.values(table).some(fan => fan.apelidos.map(t => t.toUpperCase()).includes(text))));
});
