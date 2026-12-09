'use strict';

// Realism update: treinadores reais do banco, juniores importados e patrocinadores por alcance/licença.
const assert = require('node:assert/strict');
const test = require('node:test');
require('../src/engine.js');
require('../src/packs.js');
require('../src/saves.js');

const PNG = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64'));

function pack({ clubs = 8, sponsors = true } = {}) {
  const files = new Map();
  const set = (path, value) => files.set(path, typeof value === 'string' ? new TextEncoder().encode(value) : value);
  set('manifest.toml', 'format = 1\nkind = "base"\nid = "realismo"');
  set('leagues/bra.toml', '[[divisions]]\ndivision = 1\nteams = ' + clubs);
  const squad = ['name,position,side,age,country,potential,starter',
    ...['GK', 'GK', 'FB', 'FB', 'CB', 'CB', 'CB', 'CB', 'MF', 'MF', 'MF', 'MF', 'MF', 'FW', 'FW', 'FW', 'FW'].map((pos, i) => 'Atleta ' + i + ',' + pos + ',R,25,BRA,5,' + (i < 11))].join('\n');
  for (let n = 1; n <= clubs; n++) {
    const dir = 'clubs/bra/clube-' + n + '/';
    set(dir + 'club.toml', 'name = "Clube ' + n + '"\nstate = "SP"\nlevel = ' + (n === 1 ? 25 : n === clubs ? 6 : 22 - n) + '\n[stadium]\nname = "Estádio"\ncapacity = 20000\n[coach]\nname = "Técnico ' + n + '"\ncountry = "' + (n % 2 ? 'POR' : 'BRA') + '"');
    set(dir + 'squad.csv', squad.replaceAll('Atleta ', 'C' + n + ' Atleta '));
  }
  // Juniores: um repetido do elenco profissional e uma linha duplicada.
  set('clubs/bra/clube-1/youth.csv', 'name,position,side,age,country,potential,trait1,trait2\nGaroto Um,FW,L,17,BRA,8,dribbling,pace\nC1 Atleta 3,FB,R,18,BRA,5,,\n' +
    'Garoto Dois,GK,R,16,ARG,6,reflexes,\nGaroto Dois,GK,R,16,ARG,6,reflexes,');
  // Clube fora da liga: o treinador dele entra no mercado inicial.
  set('clubs/bra/reserva/club.toml', 'name = "Reserva FC"\nlevel = 3\n[coach]\nname = "Técnico Livre"\ncountry = "ARG"');
  set('clubs/bra/reserva/squad.csv', squad);
  if (sponsors) {
    set('sponsors/marca-licenciada/sponsor.toml', 'name = "Marca Licenciada"\nscope = "nacional"\ncountries = ["BRA"]\nlicense = "Autorização por escrito do titular"');
    set('sponsors/marca-licenciada/logo.png', PNG);
    set('sponsors/sem-licenca/sponsor.toml', 'name = "Marca Sem Licença"\nscope = "nacional"');
  }
  return V2Packs.catalogFromFiles(files);
}

test('importa o treinador real de cada clube e não inventa nomes quando há dado', () => {
  const { catalog } = pack();
  assert.deepEqual(catalog.clubs['bra/clube-2'].coach, { name: 'Técnico 2', nat: 'BRA' });
  const state = V2.createCareer(catalog, ['BRA'], [{ name: 'Pessoa', clubId: 'bra/clube-1' }], 'realismo-1');
  const cpu = Object.values(state.clubs).filter(club => club.id !== 'bra/clube-1');
  assert.ok(cpu.every(club => club.manager?.real && club.manager.name === 'Técnico ' + club.id.slice(-1)));
  assert.equal(state.clubs['bra/clube-3'].manager.nat, 'POR');
  // O clube do humano não tem treinador da IA; o técnico real dele e o do clube de fora vão para o mercado.
  assert.equal(state.clubs['bra/clube-1'].manager, undefined);
  assert.deepEqual(state.managerPool.map(manager => manager.name).sort(), ['Técnico 1', 'Técnico Livre']);
  // O perfil tático da IA vem do treinador (o mesmo que o clube já usava antes).
  const club = state.clubs['bra/clube-4'];
  assert.equal(club.tactic.coach, club.manager.profile);
  V2Saves.validate(state);
});

test('demissão da IA leva o treinador ao mercado, com histórico, e o clube contrata outro', () => {
  const { catalog } = pack();
  const state = V2.createCareer(catalog, ['BRA'], [{ name: 'Pessoa', clubId: 'bra/clube-1' }], 'realismo-2');
  const club = state.clubs['bra/clube-2'];
  const before = club.manager;
  state.week = Math.ceil(state.lastWeek * .3) + 1;
  // Força a pior campanha: confiança da diretoria no chão por várias rodadas.
  const table = state.leagues['BRA-1'].table;
  for (const row of Object.values(table)) Object.assign(row, { games: 8, points: row.id === club.id ? 0 : 20, wins: row.id === club.id ? 0 : 6, losses: row.id === club.id ? 8 : 0 });
  club.budget = -1000000;
  while (club.manager === before && state.week < state.lastWeek - 3) { V2.reviewManagers(state); state.week++; }
  assert.notEqual(club.manager, before);
  const fired = state.managerPool.find(manager => manager === before);
  assert.ok(fired, 'o demitido está no mercado');
  assert.equal(fired.history.at(-1).clubId, club.id);
  assert.ok(fired.history.at(-1).until);
  assert.equal(club.manager.history.at(-1).clubId, club.id);
  assert.equal(club.tactic.coach, club.manager.profile);
  V2Saves.validate(state);
});

test('o treinador humano assume um clube: o técnico da IA sai; ao sair, o clube contrata do mercado', () => {
  const { catalog } = pack();
  const state = V2.createCareer(catalog, ['BRA'], [{ name: 'Pessoa', clubId: 'bra/clube-1' }], 'realismo-3');
  const target = state.clubs['bra/clube-5'];
  const cpu = target.manager;
  state.jobOffers.push({ id: 'teste', coach: 0, clubId: target.id, deadline: (state.year + 1) * 1000, kind: 'proposta', tier: 'parecido', reason: '' });
  V2.acceptJob(state, 'teste');
  assert.equal(target.manager, undefined);
  assert.ok(state.managerPool.includes(cpu));
  assert.equal(cpu.history.at(-1).reason, 'Deu lugar a Pessoa.');
  const old = state.clubs['bra/clube-1'];
  assert.ok(old.manager?.name, 'o clube deixado contrata um treinador');
  V2Saves.validate(state);
});

test('save antigo recebe os treinadores do banco de origem; sem banco, fictícios', () => {
  const imported = pack();
  const state = V2.createCareer(imported.catalog, ['BRA'], [{ name: 'Pessoa', clubId: 'bra/clube-1' }], 'realismo-4');
  const legacy = JSON.parse(JSON.stringify(state));
  delete legacy.managerPool;
  for (const club of Object.values(legacy.clubs)) delete club.manager;
  const withPack = structuredClone(legacy);
  assert.ok(V2Packs.seatCareerCoaches(withPack, imported) > 0);
  V2.prepareState(withPack);
  assert.equal(withPack.clubs['bra/clube-6'].manager.name, 'Técnico 6');
  const without = structuredClone(legacy);
  V2.prepareState(without);
  assert.ok(without.clubs['bra/clube-6'].manager.name && !without.clubs['bra/clube-6'].manager.real);
  V2Saves.validate(withPack);
  V2Saves.validate(without);
});

test('juniores do banco entram na aba Juniores sem duplicar e a peneira continua', () => {
  const { catalog } = pack();
  const youth = catalog.clubs['bra/clube-1'].youth;
  assert.deepEqual(youth.map(player => player.name), ['Garoto Um', 'Garoto Dois']);
  const kid = youth[0];
  assert.equal(kid.age, 17);
  assert.equal(kid.nat, 'BRA');
  assert.equal(kid.potential, 8);
  assert.deepEqual(kid.traits, ['DRI', 'VEL']);
  assert.equal(youth[1].nat, 'ARG');
  const state = V2.createCareer(catalog, ['BRA'], [{ name: 'Pessoa', clubId: 'bra/clube-1' }], 'realismo-5');
  assert.deepEqual(state.clubs['bra/clube-1'].youth.map(player => player.name), ['Garoto Um', 'Garoto Dois']);
  assert.ok(state.peneira['bra/clube-1'].prospects.length > 0, 'a peneira segue gerando talentos');
  V2Saves.validate(state);
});

test('patrocínio por alcance: só marcas com licença declarada entram, com logo local', () => {
  const imported = pack();
  assert.deepEqual(imported.catalog.sponsors.map(def => def.name), ['Marca Licenciada']);
  assert.equal(imported.skippedSponsors, 1);
  assert.match(imported.catalog.sponsors[0].logo, /^data:image\/png;base64,/);
  const state = V2.createCareer(imported.catalog, ['BRA'], [{ name: 'Pessoa', clubId: 'bra/clube-1' }], 'realismo-6');
  const big = state.clubs['bra/clube-1'], small = state.clubs['bra/clube-8'];
  const scopes = club => V2.sponsorOffers(state, club).map(offer => offer.scope);
  assert.ok(scopes(big).includes('internacional'));
  assert.ok(scopes(small).includes('regional'));
  const offers = Object.values(state.clubs).flatMap(club => V2.sponsorOffers(state, club));
  const licensed = offers.find(offer => offer.sponsorId === 'marca-licenciada');
  assert.ok(licensed && licensed.scope === 'nacional');
  assert.ok(!offers.some(offer => offer.name === 'Marca Sem Licença'));
  const owner = Object.values(state.clubs).find(club => V2.sponsorOffers(state, club).some(offer => offer.sponsorId === 'marca-licenciada'));
  const index = V2.sponsorOffers(state, owner).findIndex(offer => offer.sponsorId === 'marca-licenciada');
  const signed = V2.chooseSponsor(state, owner.id, index);
  assert.equal(signed.sponsorId, 'marca-licenciada');
  assert.equal(V2.sponsorDef(state, signed.sponsorId).license, 'Autorização por escrito do titular');
  // Valores da economia não mudam com a marca.
  const plain = pack({ sponsors: false });
  const other = V2.createCareer(plain.catalog, ['BRA'], [{ name: 'Pessoa', clubId: 'bra/clube-1' }], 'realismo-6');
  assert.deepEqual(V2.sponsorOffers(other, other.clubs[owner.id]).map(offer => offer.perRound), V2.sponsorOffers(state, state.clubs[owner.id]).map(offer => offer.perRound));
  V2Saves.validate(state);
});

test('ranking: cada jogo soma para clube, treinador e passagem; títulos vão para os três', () => {
  const catalog = V2.defaultCatalog();
  const clubId = Object.values(catalog.clubs).find(club => club.country === 'BRA').id;
  const state = V2.createCareer(catalog, ['BRA'], [{ name: 'Humano', clubId }], 7);
  while (!state.complete) V2.submitTurn(state);
  const clubs = V2.clubRanking(state);
  const games = clubs.reduce((sum, row) => sum + row.stats.g, 0);
  assert.ok(games > 100);
  for (const row of clubs) {
    const club = state.clubs[row.id];
    assert.equal(row.stats.w + row.stats.d + row.stats.l, row.stats.g);
    // As passagens somam exatamente o histórico do clube.
    const stints = (club.coachLog || []).reduce((sum, stint) => sum + stint.g, 0);
    assert.equal(stints, row.stats.g, club.name);
    assert.equal((club.coachLog || []).reduce((sum, stint) => sum + stint.titles, 0), row.titles.length);
  }
  // Toda liga e toda copa encerrada tem um campeão com título registrado, uma vez só.
  const titles = clubs.flatMap(row => row.titles.map(title => title.name + '|' + title.year));
  assert.equal(new Set(titles).size, titles.length);
  assert.ok(titles.length >= Object.keys(state.leagues).length);
  const human = V2.coachRanking(state).find(row => row.human);
  assert.equal(human.stats.g, state.clubs[clubId].record.g);
  assert.equal(V2.coachStints(state, human.key)[0].clubId, clubId);
  assert.ok(human.pct >= 0 && human.pct <= 100);
  // Títulos do treinador batem com os do clube na passagem dele.
  for (const row of V2.coachRanking(state)) for (const title of row.titles) assert.ok(state.clubs[title.clubId].titles.some(entry => entry.name === title.name && entry.year === title.year && entry.coach === row.name));
  // Próxima temporada continua somando sem repetir títulos.
  V2.nextSeason(state);
  while (!state.complete) V2.submitTurn(state);
  const again = V2.clubRanking(state).flatMap(row => row.titles.map(title => title.name + '|' + title.year));
  assert.equal(new Set(again).size, again.length);
  assert.ok(again.some(entry => entry.endsWith('|' + state.year)));
});

test('ranking: save antigo não ganha títulos retroativos e começa do zero', () => {
  const catalog = V2.defaultCatalog();
  const clubId = Object.values(catalog.clubs).find(club => club.country === 'BRA').id;
  const state = V2.createCareer(catalog, ['BRA'], [{ name: 'Humano', clubId }], 8);
  while (!state.complete) V2.submitTurn(state);
  const old = structuredClone(state);
  delete old.statsEdition;
  for (const club of Object.values(old.clubs)) { delete club.record; delete club.titles; delete club.coachLog; if (club.manager) delete club.manager.stats; }
  for (const cup of Object.values(old.cups)) delete cup.awarded;
  for (const league of Object.values(old.leagues)) delete league.awarded;
  const ready = V2.prepareState(old);
  V2.nextSeason(ready);
  V2.submitTurn(ready);
  const titles = V2.clubRanking(ready).flatMap(row => row.titles);
  assert.ok(titles.every(title => title.year === ready.year));
});

test('patrocínio: camisa com master e mais três espaços, assinados à mão ou automaticamente', () => {
  const catalog = V2.defaultCatalog();
  const clubId = Object.values(catalog.clubs).find(club => club.country === 'BRA').id;
  const state = V2.createCareer(catalog, ['BRA'], [{ name: 'Humano', clubId }], 9);
  const club = state.clubs[clubId];
  assert.ok(Object.keys(V2.SPONSOR_SLOTS).length >= 2);
  const offers = V2.slotOffers(state, club, 'material');
  assert.equal(offers.length, 2);
  assert.ok(offers.every(offer => offer.kind === 'esporte' || offer.sponsorId));
  const signed = V2.chooseSlotSponsor(state, clubId, 'manga', 1);
  assert.ok(signed.winBonus > 0 && signed.until === state.year + 1);
  assert.throws(() => V2.chooseSlotSponsor(state, clubId, 'manga', 0), /já tem patrocinador/);
  V2.submitTurn(state);
  const deals = V2.sponsorsOf(state, club);
  assert.ok(deals.length >= 3, 'pelo menos três patrocinadores');
  assert.equal(deals.length, Object.keys(V2.SPONSOR_SLOTS).length + 1);
  assert.equal(new Set(deals.map(deal => deal.name)).size, deals.length, 'marcas diferentes na mesma camisa');
  assert.equal(deals.find(deal => deal.slot === 'manga').name, signed.name);
  // Cada contrato paga na rodada; os espaços valem menos que o master.
  const paid = club.finances.filter(entry => entry.kind === 'patrocinio' && entry.label.startsWith('Patrocínio · '));
  for (const deal of deals) assert.ok(paid.some(entry => entry.label === 'Patrocínio · ' + deal.name));
  for (const deal of deals.filter(deal => deal.slot !== 'master')) assert.ok(deal.perRound < club.sponsor.perRound);
  // CPU também preenche todos os espaços.
  const cpu = Object.values(state.clubs).find(entry => !entry.guest && entry.id !== clubId);
  assert.equal(V2.sponsorsOf(state, cpu).length, deals.length);
});
