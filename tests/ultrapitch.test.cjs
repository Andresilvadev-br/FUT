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
  assert.equal(small.family, 'modesto'); assert.ok(UP.STADIUM_FAMILIES.modesto.includes(small.architecture)); assert.equal(small.tiers, 1); assert.equal(small.roof, false); assert.equal(small.standColors, 'concreto');
  assert.equal(big.family, 'arena'); assert.ok(UP.STADIUM_FAMILIES.arena.includes(big.architecture)); assert.equal(big.tiers, 3); assert.equal(big.roofLevel, 3); assert.equal(big.standColors, 'listras'); assert.equal(big.screen, 2);
  assert.ok(big.size > small.size || small.architecture !== big.architecture);
  const auto = UP.stadiumFor(home, away, { capacity: 30000 });
  assert.ok(['europeu', 'popular'].includes(auto.family));
  assert.ok(UP.STADIUM_FAMILIES[auto.family].includes(auto.architecture));
  // mesmo jogo, mesma semana → mesmo estádio, mesmo horário e clima (determinístico)
  assert.deepEqual(UP.stadiumFor(home, away, { capacity: 30000, week: 4 }), UP.stadiumFor(home, away, { capacity: 30000, week: 4 }));
  // cores do clube e uniforme visitante sem confundir
  const p = UP.palette(home);
  assert.match(p.primary, /^#[0-9a-f]{6}$/);
  assert.notEqual(big.kits.home, big.kits.away);
});

test('Ultra Stadium: 20 arquiteturas em 5 famílias; cada clube tem a sua e pacote ou obra fixam qualquer uma', () => {
  const US = require('../src/ultra-stadium.js');
  assert.equal(US.ARCHITECTURES.length, 20);
  assert.deepEqual(Object.keys(US.FAMILIES).sort(), ['arena', 'classico', 'europeu', 'modesto', 'popular']);
  for (const list of Object.values(US.FAMILIES)) assert.equal(list.length, 4);
  assert.ok(US.combinations() >= 300, 'centenas de combinações');
  const okTier = list => list.every(([d0, d1, h0, h1], i) => d1 > d0 && h1 > h0 && h0 >= 0 && (!i || (d0 >= list[i - 1][0] && h1 > list[i - 1][3])));
  for (const name of US.ARCHITECTURES) {
    const sp = US.spec(name);
    assert.ok(okTier(sp.tiers), name + ': anéis em ordem');
    for (const list of Object.values(sp.sideTiers || {})) assert.ok(okTier(list), name + ': anéis do lado em ordem');
    if (sp.endTiers) assert.ok(okTier(sp.endTiers));
    assert.ok(sp.roof[2] > sp.tiers[0][3], name + ': cobertura acima do primeiro anel');
    for (const [a, b] of Object.values(sp.span || {})) assert.ok(a >= 0 && b <= 1 && b > a);
    // escolhido por arena.architecture (obras/galeria) e por pacote gráfico
    const home = { id: 'clube-' + name, name: 'Clube ' + name, color: '#1f7a3a' }, away = { id: 'b', name: 'B', color: '#222222' };
    const st = UP.stadiumFor(home, away, { capacity: sp.cap, arena: { style: sp.family, architecture: name, roof: 2, seats: 2, lights: 2, screen: 1, access: 1, pitch: 1, custom: true } });
    assert.equal(st.architecture, name); assert.equal(st.family, sp.family);
    assert.ok(st.size > 0 && st.size <= (sp.sizeMax || 1.18));
  }
  // o mesmo clube cai sempre na mesma arquitetura da família; clubes diferentes variam
  const seen = new Set();
  for (let i = 0; i < 40; i++) { const h = { id: 'c' + i, name: 'C' + i, color: '#334455' }; const a = UP.stadiumFor(h, { id: 'x', name: 'X' }, { capacity: 30000, week: 1 }); assert.equal(a.architecture, UP.stadiumFor(h, { id: 'x', name: 'X' }, { capacity: 30000, week: 9 }).architecture); seen.add(a.architecture); }
  assert.ok(seen.size >= 6, 'variedade entre clubes: ' + seen.size);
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

test('Next Generation etapa 4: melhorias e obras aparecem no modelo do estádio', () => {
  const home = { id: 'obra-fc', name: 'Obra FC' }, away = { id: 'b', name: 'B' };
  const base = { style: 'popular', roof: 2, seats: 2, lights: 2, screen: 1, access: 2, pitch: 1, custom: true };
  const plain = UP.stadiumFor(home, away, { capacity: 20000, arena: base });
  assert.equal(plain.works, null);
  assert.ok(plain.services.tickets >= 0 && plain.services.food >= 0);
  const full = UP.stadiumFor(home, away, { capacity: 20000, arena: { ...base, tickets: 3, food: 3, museum: 2, vip: 3, solar: 2, works: { key: 'roof', level: 3, left: 2, total: 8 } } });
  assert.deepEqual([full.services.tickets, full.services.food, full.services.museum, full.services.vip, full.services.solar], [3, 3, 2, 3, 2]);
  assert.equal(full.works.stand, true); assert.ok(Math.abs(full.works.progress - .75) < 1e-9);
  const plaza = UP.stadiumFor(home, away, { capacity: 20000, arena: { ...base, works: { key: 'food', level: 2, left: 4, total: 8 } } });
  assert.equal(plaza.works.stand, false);
  const expand = UP.stadiumFor(home, away, { capacity: 20000, arena: { ...base, works: { kind: 'expand', seats: 2000, left: 1, total: 6 } } });
  assert.equal(expand.works.key, 'estrutura');
  // arquitetura salva de outro estilo é ignorada (volta a automática do estilo)
  const mismatch = UP.stadiumFor(home, away, { capacity: 20000, arena: { ...base, architecture: 'retratil' } });
  assert.equal(mismatch.family, 'popular');
  const own = UP.stadiumFor(home, away, { capacity: 20000, arena: { ...base, architecture: 'ferradura' } });
  assert.equal(own.architecture, 'ferradura');
});


test('frame pacing mantém a taxa em monitores divisíveis e não divisíveis pelo limite', () => {
  for (const [hz, cap] of [[60, 60], [90, 60], [120, 60], [144, 120], [165, 120], [240, 120], [500, 120], [60, 30], [60, 120], [144, 0]]) {
    const clock = {}, frames = [];
    for (let i = 0; i < hz * 10; i++) {
      const now = 1 + i * 1000 / hz;
      if (UP.frameDue(clock, now, cap)) frames.push(now);
    }
    const expected = Math.min(hz, cap || hz) * 10;
    assert.ok(Math.abs(frames.length - expected) <= 1, hz + ' Hz / ' + cap + ' FPS: ' + frames.length);
    for (let i = 1; i < frames.length; i++) {
      const maxGap = Math.ceil(hz / Math.min(hz, cap || hz)) * 1000 / hz + .01;
      assert.ok(frames[i] - frames[i - 1] <= maxGap, 'intervalo inesperado');
    }
  }
});

test('frame pacing não acumula quadros após pausa nem após trocar o perfil', () => {
  const clock = {};
  assert.equal(UP.frameDue(clock, 0, 60), true);
  assert.equal(UP.frameDue(clock, 8, 60), false);
  assert.equal(UP.frameDue(clock, 400, 60), true);
  assert.equal(UP.frameDue(clock, 401, 60), false);
  assert.equal(UP.frameDue(clock, 402, 120), true);
  assert.equal(UP.frameDue(clock, 403, 120), false);
  assert.equal(UP.frameDue(clock, 404, 0), true);
  assert.equal(UP.frameDue(clock, 405, 0), true);
});


test('render budget reduces pixel load before sustained drops, with slow recovery', () => {
  const b = {};
  for (let i = 0; i < 4; i++) UP.renderBudget(b, i * 17, 14, 17, 60, 1000 / 60);
  assert.equal(b.scale, .88);
  for (let i = 0; i < 20; i++) UP.renderBudget(b, 100 + i * 17, 20, 33, 60, 1000 / 60);
  assert.equal(b.scale, .88, 'no repeated reallocations during cooldown');
  for (let i = 0; i < 120; i++) UP.renderBudget(b, 600 + i * 17, 20, 33, 60, 1000 / 60);
  assert.equal(b.scale, .65, 'quality has a lower bound');
  for (let i = 0; i < 300; i++) UP.renderBudget(b, 3000 + i * 17, 2, 17, 60, 1000 / 60);
  assert.equal(b.scale, .71, 'recovers only after five seconds of headroom');
});

test('render budget does not mistake normal non-divisible refresh cadence for stalls', () => {
  const b = {};
  for (let i = 0; i < 1000; i++) UP.renderBudget(b, i * 10, 2, i % 5 === 0 ? 1000 / 72 : 1000 / 144, 120, 1000 / 72);
  assert.equal(b.scale, 1);
});

test('cadência próxima ao VSync não descarta frames de 59,94 Hz nem oscila em divisores estáveis', () => {
  assert.equal(UP.presentationCap(60,60),0);
  assert.equal(UP.presentationCap(60,59.94),0);
  assert.equal(UP.presentationCap(120,120),0);
  assert.equal(UP.presentationCap(120,240),120);
  assert.equal(UP.presentationCap(120,500),125);
  assert.equal(UP.presentationCap(60,120),60);
  const clock = {}; let frames = 0;
  for(let i=0;i<36000;i++) if(UP.frameDue(clock, i*1000/59.94, UP.presentationCap(60,60))) frames++;
  assert.equal(frames,36000);
});

test('cores de uniformes: extração antes do jogo e reserva real para visitantes de cores semelhantes', () => {
  const pixels=(a,b=null,vertical=false)=>{
    const w=48,h=48,data=new Uint8ClampedArray(w*h*4);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      if(x<10||x>37||y<9||y>43)continue;
      const c=b&&Math.floor((vertical?x:y)/5)%2===0?b:a;
      data.set([...c,255],(y*w+x)*4);
    }
    return UP.sampleKit(data,w,h);
  };
  const red=pixels([193,20,25],[15,15,15]), green=pixels([0,100,55]), blue=pixels([12,125,190],[15,15,15],true);
  const yellow=pixels([245,201,20]), white=pixels([242,242,242]), black=pixels([15,15,15]);
  assert.equal(red.a,'#c11419');
  assert.equal(red.b,'#0f0f0f');
  assert.equal(green.a,'#006437');
  assert.equal(blue.a,'#0c7dbe');
  const generic=(id)=>({id,name:id,color:'#ffffff',colors:['#ffffff','#000000']});
  const flamengo=generic('bra/flamengo'),sport=generic('bra/sport');
  const model=UP.stadiumFor(flamengo,sport,{homeLook:{...red,alternates:[white]},awayLook:{...red,alternates:[yellow,white]}});
  assert.equal(model.home.primary,red.a);
  assert.equal(model.away.primary,red.a,'torcida visitante mantém as cores do clube');
  assert.equal(model.kits.home,red.a);
  assert.equal(model.kits.away,yellow.a);
  const reversed=UP.stadiumFor(sport,flamengo,{homeLook:{...red,alternates:[yellow]},awayLook:{...red,alternates:[white]}});
  assert.equal(reversed.kits.home,red.a);
  assert.equal(reversed.kits.away,white.a);
  const third=UP.kitPair(UP.palette(flamengo,red),UP.palette(sport,{...red,alternates:[black,yellow]}));
  assert.equal(third.away,yellow.a);
  const distinct=UP.kitPair(UP.palette(flamengo,red),UP.palette(generic('bra/palmeiras'),green));
  assert.equal(distinct.away,green.a);
  const fallback=UP.kitPair(UP.palette(flamengo,red),UP.palette(sport,red));
  assert.notEqual(fallback.away,red.a);
});

test('fora de casa: só uniformes oficiais do banco, com a preferência do treinador quando não se confunde', () => {
  // Visitante com titular branca, reserva oficial preta (kit2.png) e terceira oficial amarela (kit3.png).
  const look = { a: '#f4f4f2', b: '', stripes: '', alternates: [{ a: '#151515', b: '', stripes: '', number: 2 }, { a: '#f4d03f', b: '', stripes: '', number: 3 }] };
  const away = { id: 'b', color: '#f4f4f2' };
  // Automático: contra um mandante branco, a reserva oficial (a primeira que contrasta).
  const white = UP.palette({ id: 'a', color: '#f2f2f0' }, null);
  assert.equal(UP.kitPair(white, UP.palette(away, look)).awayIndex, 2);
  // Preferência pela terceira oficial: entra no lugar da reserva.
  const pick = UP.kitPair(white, UP.palette({ ...away, awayKit: 3 }, look));
  assert.equal(pick.away, '#f4d03f'); assert.equal(pick.awayIndex, 3);
  // Mandante amarelo: a terceira escolhida se confundiria, então vale o oficial que contrasta (a titular branca).
  const yellow = UP.kitPair(UP.palette({ id: 'c', color: '#f2d040' }, null), UP.palette({ ...away, awayKit: 3 }, look));
  assert.equal(yellow.away, '#f4f4f2');
  // Cor inventada em club.kit2 (salvo da 3.0.0) não vira uniforme.
  const legacy = UP.palette({ id: 'd', color: '#c41f30', kit2: { a: '#2856c6' } }, null);
  assert.equal(legacy.uniforms.length, 1);
});
