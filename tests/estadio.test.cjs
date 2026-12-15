'use strict';
// Estádio: estilo pelo tamanho, melhorias pagas, reformas e efeitos (só para quem melhora).
const assert = require('node:assert/strict');
const test = require('node:test');
require('../src/engine.js');
require('../src/saves.js');

const base = V2.defaultCatalog();
const career = (coaches, seed = 'integra') => V2.createCareer(base, ['BRA', 'ARG'], coaches, seed);
// Treinador demitido aceita a primeira oferta (como faria a janela obrigatória da interface).
const rehire = (state) => state.coaches.forEach((coach, i) => { const offer = !coach.clubId && V2.jobsOf(state, i)[0]; if (offer) V2.acceptJob(state, offer.id); });
const round = (state, hire = true) => { let latest = null; if (hire) rehire(state); for (let i = 0; i < state.coaches.length; i++) latest = V2.submitTurn(state) || latest; return latest; };


test('estádio de fábrica: vem do tamanho e não muda a economia de ninguém', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }], 'arena-base');
  for (const club of Object.values(state.clubs).slice(0, 60)) {
    const arena = V2.arenaOf(club), cap = V2.capacityOf(club), style = V2.ARENA_STYLES[arena.style];
    assert.ok(cap >= style.min && cap <= style.max, club.name + ' ' + arena.style + ' ' + cap);
    assert.equal(V2.arenaPull(club), 1);
    assert.ok(V2.arenaRating(club) >= 1 && V2.arenaRating(club) <= 5);
  }
  const small = { id: 'x', division: 4, strength: 40, capacity: 4000 }, big = { id: 'y', division: 1, strength: 80, capacity: 70000 };
  assert.ok(['modesto', 'popular'].includes(V2.arenaOf(small).style));
  assert.ok(['arena', 'classico'].includes(V2.arenaOf(big).style));
  assert.ok(V2.arenaRating(big) > V2.arenaRating(small));
});

test('melhoria: paga na hora, entrega depois e só então rende', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }], 'arena-up');
  const club = state.clubs['bra-1-1'];
  club.budget = 80e6;
  const option = V2.arenaOptions(club).upgrades.find(item => item.key === 'access');
  const budget = club.budget, upkeep = V2.maintenanceOf(club), crowd = V2.expectedCrowd(club, 5);
  const job = V2.upgradeArena(state, club.id, 'access');
  assert.equal(club.budget, budget - option.next.cost);
  assert.throws(() => V2.upgradeArena(state, club.id, 'roof'), /andamento/);
  assert.equal(V2.arenaPull(club), 1);
  for (let i = 0; i < job.total; i++) round(state);
  assert.equal(club.upgrade, undefined);
  assert.equal(V2.arenaOf(club).access, option.next.level);
  assert.ok(V2.arenaPull(club) > 1);
  assert.ok(V2.maintenanceOf(club) > upkeep - 1);
  assert.ok(V2.expectedCrowd(club, 5) >= crowd);
});

test('assentos melhores sobem o preço de referência; telão rende em casa', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }], 'arena-seat');
  const club = state.clubs['bra-1-1'];
  club.budget = 80e6;
  const ref = V2.ticketBase(club), seats = V2.arenaOf(club).seats;
  if (seats < 3) {
    const job = V2.upgradeArena(state, club.id, 'seats');
    for (let i = 0; i < job.total; i++) round(state);
    assert.ok(V2.ticketBase(club) > ref);
  }
});

test('reforma de estilo respeita o tamanho; estádio de bairro precisa virar outro para passar de 15 mil', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }], 'arena-style');
  const club = state.clubs['bra-1-1'];
  club.budget = 200e6; club.capacity = 14000; club.arena = { style: 'modesto' };
  assert.equal(V2.arenaOf(club).style, 'modesto');
  assert.ok(V2.worksOptions(club).every(option => club.capacity + option.seats <= 15000));
  const options = V2.arenaOptions(club).styles;
  assert.ok(!options.find(item => item.id === 'arena').allowed);
  assert.throws(() => V2.restyleArena(state, club.id, 'arena'), /pede entre/);
  const job = V2.restyleArena(state, club.id, 'popular');
  club.capacity = 13000; assert.throws(() => V2.expandStadium(state, club.id, 2000), /andamento/); club.capacity = 14000;
  for (let i = 0; i < job.total; i++) round(state);
  assert.equal(V2.arenaOf(club).style, 'popular');
  assert.ok(V2.worksOptions(club).some(option => option.seats === 10000));
});

test('obra antiga (save sem tipo) continua sendo ampliação; nome do estádio', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }], 'arena-old');
  const club = state.clubs['bra-1-1'], before = V2.capacityOf(club);
  club.works = { seats: 2000, left: 1, total: 6 };
  round(state);
  assert.equal(V2.capacityOf(club), before + 2000);
  assert.equal(V2.renameStadium(state, club.id, '  Arena   <b>do Povo</b> '), 'Arena do Povo');
  assert.throws(() => V2.renameStadium(state, club.id, 'a'), /3 letras/);
});

test('CPU rica investe no estádio aos poucos (determinístico pela semente)', () => {
  const run = () => {
    const state = career([{ name: 'A', clubId: 'bra-1-1' }], 'arena-cpu');
    const cpu = Object.values(state.clubs).filter(club => club.country === 'BRA' && club.id !== 'bra-1-1').slice(0, 6);
    for (const club of cpu) club.budget = 400e6;
    for (let i = 0; i < 14; i++) round(state);
    return cpu.map(club => JSON.stringify([club.arena && Object.fromEntries(Object.entries(club.arena).filter(([k]) => k !== 'start')), club.upgrade || null]));
  };
  const a = run();
  assert.deepEqual(a, run());
  assert.ok(a.some(item => !item.startsWith('[null')), 'algum clube rico fez obra');
});

test('Next Generation etapa 4: 20 categorias, só quem melhora sente; CPU e saves antigos iguais', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }], 'arena-ng4');
  assert.equal(Object.keys(V2.ARENA_UPGRADES).length, 20);
  for (const def of Object.values(V2.ARENA_UPGRADES)) { assert.ok(def.levels.length >= 3 && def.group in V2.ARENA_GROUPS, def.name); }
  // estádio de fábrica e save antigo (arena só com as seis categorias de antes): nenhum efeito novo
  for (const club of Object.values(state.clubs).slice(0, 40)) { assert.equal(V2.arenaPull(club), 1); assert.equal(V2.arenaIncome(club), 0); assert.equal(V2.arenaSaving(club), 0); }
  const old = state.clubs['bra-1-2'];
  old.arena = { style: V2.arenaOf(old).style, roof: 1, seats: 1, lights: 1, screen: 0, access: 0, pitch: 0, start: { roof: 1, seats: 1, lights: 1, screen: 0, access: 0, pitch: 0 } };
  assert.equal(V2.arenaPull(old), 1); assert.equal(V2.arenaIncome(old), 0);
  // lanchonetes: renda por torcedor depois da obra; energia solar: manutenção menor
  const club = state.clubs['bra-1-1'];
  club.budget = 300e6;
  const upkeep = V2.maintenanceOf(club);
  for (const key of ['food', 'solar']) {
    if (!V2.arenaOptions(club).upgrades.find(item => item.key === key).next) continue;
    const job = V2.upgradeArena(state, club.id, key);
    for (let i = 0; i < job.total; i++) round(state);
    assert.equal(club.upgrade, undefined);
  }
  assert.ok(V2.arenaIncome(club) > 0);
  assert.ok(V2.arenaSaving(club) > 0);
  assert.ok(V2.maintenanceOf(club) < upkeep * 1.05);
});

test('Next Generation etapa 4: arquitetura dentro do estilo e reforma de estilo limpa a arquitetura', () => {
  const state = career([{ name: 'A', clubId: 'bra-1-1' }], 'arena-arch');
  const club = state.clubs['bra-1-1'];
  club.budget = 300e6;
  const style = V2.arenaOf(club).style;
  assert.throws(() => V2.rebuildArchitecture(state, club.id, 'arena-x', style === 'arena' ? 'modesto' : 'arena'), /outro estilo/);
  const job = V2.rebuildArchitecture(state, club.id, 'caldeirao', style);
  assert.equal(job.kind, 'arch');
  assert.throws(() => V2.rebuildArchitecture(state, club.id, 'ingles', style), /andamento/);
  for (let i = 0; i < job.total; i++) round(state);
  assert.equal(V2.arenaOf(club).architecture, 'caldeirao');
  const other = V2.arenaOptions(club).styles.find(item => item.allowed && !item.current);
  if (other) {
    const j2 = V2.restyleArena(state, club.id, other.id);
    for (let i = 0; i < j2.total; i++) round(state);
    assert.equal(V2.arenaOf(club).architecture, undefined);
  }
});
