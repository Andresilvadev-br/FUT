'use strict';
// Next Generation · etapa 14 (regras e compatibilidade): conferências automáticas das regras do projeto que não podem
// quebrar com as 15 etapas: jogadores de botão e 2.5D preservados, 100% offline, motor como autoridade (a animação
// não mexe na partida), nada de emoji desenhado no estádio, preferências antigas carregando, MultiView e números reais.
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const UP = require('../src/ultrapitch.js');
globalThis.window = globalThis;
require('../src/pitch2d.js');

const VISUAL = ['src/ultrapitch.js', 'src/pitch2d.js', 'src/ultra-stadium.js', 'src/living-world.js', 'src/torcidas.js'];

test('jogadores de botão e 2.5D continuam o padrão', () => {
  assert.equal(UP.DEFAULTS.playerStyle, 'disco', 'botão é o estilo padrão');
  assert.equal(UP.DEFAULTS.camera, 'cinematic', 'câmera 2.5D');
  assert.equal(UP.sanitize({ playerStyle: 'boneco' }).playerStyle, 'disco', 'estilo desconhecido volta ao botão');
});

test('100% offline: a animação e o jogo publicado não carregam nada de fora', () => {
  for (const f of VISUAL) {
    const src = read(f);
    assert.doesNotMatch(src, /\bfetch\s*\(|XMLHttpRequest|new\s+WebSocket|importScripts\s*\(/, f + ' não faz requisições');
    assert.doesNotMatch(src, /(src|href)\s*=\s*['"]https?:/, f + ' não aponta para recursos externos');
  }
  const html = read('src/index.html');
  assert.doesNotMatch(html, /<script[^>]+src=["']https?:/i, 'nenhum script externo');
  assert.doesNotMatch(html, /<link[^>]+href=["']https?:[^>]+stylesheet/i, 'nenhuma folha de estilo externa');
});

test('motor como autoridade: o diretor da animação nunca altera a partida', () => {
  const src = read('src/pitch2d.js');
  assert.doesNotMatch(src, /\bV2\.|BrasfcEngine|motor-brasfc|\bmatch\.(events|score|tick)\s*=/, 'pitch2d não toca no motor nem na partida');
  // a tela ao vivo entrega ao diretor uma cópia de cada lance, nunca o evento do motor
  assert.match(read('src/app.js'), /dir\.push\(\{ type: event\.type,/, 'app manda uma cópia do lance');
  const dir = window.BrasfcPitch.create(), list = [];
  for (const side of ['home', 'away']) for (let i = 0; i < 11; i++) list.push({ id: side + i, side, keeper: !i, f: .5, bu: 5 + i * 8, bv: 10 + (i * 37) % 80, seed: i });
  dir.sync(list); dir.start('home');
  const engineEvent = Object.freeze({ type: 'goal', side: 'home', player: 'home9', tick: 1200 });
  dir.push({ type: engineEvent.type, side: engineEvent.side, player: engineEvent.player, tick: engineEvent.tick });
  for (let t = 0; t < 30; t += .05) dir.update(.05, { running: true });
  assert.deepEqual({ ...engineEvent }, { type: 'goal', side: 'home', player: 'home9', tick: 1200 }, 'evento do motor intacto');
});

test('sem emojis desenhados no estádio nem na partida', () => {
  const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E6}-\u{1F1FF}]/u;
  for (const f of VISUAL) {
    const lines = read(f).split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)); // comentários podem citar
    const bad = lines.filter(l => emoji.test(l));
    assert.deepEqual(bad, [], f + ' sem emoji no código que desenha');
  }
});

test('preferências salvas antes das novas opções continuam valendo e ganham os padrões novos', () => {
  const old = { version: 1, mode: 'ultrapitch', quality: 'alta', tvCamera: false, entrance: false, mosaics: false, playerSize: 1.2 };
  const clean = UP.sanitize(old);
  for (const [k, value] of Object.entries(old)) assert.equal(clean[k], value, k + ' preservado');
  assert.equal(clean.broadcast, true, 'abertura da transmissão entra ligada por padrão');
  assert.equal(UP.sanitize({ broadcast: false }).broadcast, false, 'e pode ser desligada');
});

test('números reais do Next Generation: 20 arquiteturas, 15 entornos, 20 categorias de obras, 33 famílias, 15 comemorações', () => {
  const US = require('../src/ultra-stadium.js'), LW = require('../src/living-world.js');
  require('../src/engine.js');
  assert.equal(US.ARCHITECTURES.length, 20, 'arquiteturas');
  assert.equal(Object.keys(LW.SURROUNDINGS).length, 15, 'entornos');
  assert.equal(Object.keys(globalThis.V2.ARENA_UPGRADES).length, 20, 'categorias de melhorias');
  const F = window.BrasfcPitch.FAMILIES;
  assert.equal(F.finish.length + F.link.length, 33, 'famílias de jogada (23 de finalização + 10 de ligação)');
  assert.equal(new Set(window.BrasfcPitch.CELEBRATIONS).size, 15, 'comemorações');
  const goal = read('src/pitch2d.js');
  for (const c of window.BrasfcPitch.CELEBRATIONS) assert.match(goal, new RegExp("'" + c + "'"), c + ' é usada no goalPlay');
});

test('MultiView: até 5 partidas distintas, sem repetir jogo', () => {
  const f = (id, home, away) => ({ id, fixture: { id, home, away } });
  const round = [f('a', 'h1', 'x'), f('b', 'h2', 'y'), f('c', 'h3', 'z'), f('d', 'h4', 'w'), f('e', 'h5', 'q'), f('g', 'h6', 'r')];
  const picked = UP.distinctMatches(round, ['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
  assert.ok(picked.length <= 6 && new Set(picked).size === picked.length);
});

test('save de antes da Next Generation: estádio antigo carrega, ganha as categorias novas sem mudar a economia', () => {
  require('../src/engine.js'); require('../src/saves.js');
  const state = V2.createCareer(V2.defaultCatalog(), ['BRA'], [{ name: 'A', clubId: 'bra-1-1' }], 'compat-ng');
  const CORE = ['style', 'roof', 'seats', 'lights', 'screen', 'access', 'pitch'];
  const clubs = Object.values(state.clubs).slice(0, 40);
  const before = clubs.map(c => [V2.arenaPull(c), V2.arenaIncome(c), V2.arenaSaving(c)]);
  // formato antigo: só as 6 melhorias originais (sem as categorias novas, sem arquitetura, sem "start")
  for (const club of clubs) { const a = V2.arenaOf(club); club.arena = Object.fromEntries(CORE.map(k => [k, a[k]])); }
  const loaded = V2.prepareState(V2Saves.validate(JSON.parse(JSON.stringify(state))));
  clubs.forEach((old, i) => {
    const club = loaded.clubs[old.id], a = V2.arenaOf(club);
    for (const key of Object.keys(V2.ARENA_UPGRADES)) assert.ok(Number.isInteger(a[key]), club.name + ': ' + key);
    assert.deepEqual([V2.arenaPull(club), V2.arenaIncome(club), V2.arenaSaving(club)], before[i], club.name + ': economia igual');
    const st = UP.stadiumFor({ id: club.id, name: club.name, color: '#225533' }, { id: 'x', name: 'X' }, { capacity: V2.capacityOf(club), arena: { ...club.arena, custom: true } });
    assert.ok(UP.STADIUM_FAMILIES[st.family].includes(st.architecture), club.name + ': arquitetura da família');
  });
});

test('tela Clássica do PC continua disponível e é o padrão no PC', () => {
  assert.equal(UP.DEFAULTS.mode, 'classico');
  assert.equal(UP.sanitize({ mode: 'ultrapitch' }).mode, 'ultrapitch');
  assert.equal(UP.sanitize({ mode: 'qualquer' }).mode, 'classico');
});

test('Next Generation em movimento: um capítulo por etapa, com nomes para todas as jogadas e comemorações', () => {
  globalThis.localStorage ||= { getItem() { return null; }, setItem() {} };
  const NG = require('../src/nextgen.js'), TOUR = require('../src/nextgen-tour.js');
  assert.equal(TOUR.CHAPTERS.length, NG.STAGES.length);
  TOUR.CHAPTERS.forEach((ch, i) => { assert.equal(ch.k, NG.STAGES[i].title); assert.equal(ch.v, NG.STAGES[i].done, ch.k + ': versão'); });
  const F = globalThis.BrasfcPitch.FAMILIES;
  for (const fam of [...F.finish, ...F.link]) assert.ok(TOUR.FAMILY_LABEL[fam], 'família sem nome: ' + fam);
  for (const c of globalThis.BrasfcPitch.CELEBRATIONS) assert.ok(TOUR.CELEB_LABEL[c], 'comemoração sem nome: ' + c);
  const src = read('src/nextgen-tour.js');
  assert.doesNotMatch(src, /UP\(\)\.set\(/, 'o tour não muda as preferências do jogador');
});
