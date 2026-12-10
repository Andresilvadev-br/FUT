'use strict';

const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const test = require('node:test');
require('../src/engine.js');
require('../src/packs.js');
require('../src/saves.js');

const roster = [
  ['Goleiro canhoto', 'GK', 'L', 'reflexes', '', ''],
  ['Lateral esquerdo', 'FB', 'L', 'pace', '', ''],
  ['Lateral direito', 'FB', 'R', 'marking', '', 'ZAG'],
  ['Zagueiro', 'CB', 'L', 'heading', '', ''],
  ['Volante que sai jogando', 'MF', 'R', 'passing', 'tackling', ''],
  ['Meia central', 'MF', 'L', '', '', ''],
  ['Meia com armação', 'MF', 'R', 'playmaking', 'passing', ''],
  ['Meia ofensivo', 'MEI', 'L', '', '', 'MC|PD|GOL|MEI|MC'],
  ['Ponta esquerda', 'FW', 'L', 'dribbling', 'pace', ''],
  ['Ponta direita', 'FW', 'R', 'pace', 'dribbling', ''],
  ['Atacante veloz', 'FW', 'R', 'pace', '', ''],
  ['Atacante aéreo', 'FW', 'L', 'dribbling', 'heading', '']
];

function sample() {
  const input = new Map();
  const write = (path, content) => input.set(path, new TextEncoder().encode(content));
  const header = 'name,position,side,trait1,trait2,secondary,age,country';
  const values = roster.map(row => [...row, 23, 'BRA'].join(',')).join('\n');
  write('manifest.toml', 'format = 1\nkind = "base"\nid = "positions"');
  write('leagues/bra.toml', '[[divisions]]\ndivision=1\nteams=2');
  for (const name of ['um', 'dois']) {
    const club = 'clubs/bra/' + name + '/';
    write(club + 'club.toml', 'name = "' + name + '"');
    write(club + 'squad.csv', header + '\n' + values);
    write(club + 'youth.csv', header + '\nJúnior,FW,L,dribbling,pace,,17,BRA');
  }
  return V2Packs.catalogFromFiles(input);
}

test('converte grupos, lados e secundárias: meia ofensivo volta a ser principal e velocidade sozinha não faz ponta', () => {
  const pack = sample();
  const club = pack.catalog.clubs['bra/um'];
  const players = club.players.slice(0, roster.length);
  assert.deepEqual(players.map(p => p.pos), ['GOL', 'LE', 'LD', 'ZAG', 'VOL', 'MC', 'MEI', 'MEI', 'PE', 'PD', 'ATA', 'ATA']);
  assert.deepEqual(players.map(p => V2.attributes(p).side), roster.map(([, , side]) => side === 'L' ? 'E' : 'D'));
  assert.deepEqual(players[7].secondary, ['MC', 'PD']);
  assert.equal(V2.slotFit(players[2], 'LD'), 1);
  assert.equal(V2.slotFit(players[2], 'ZAG'), .92);
  assert.equal(V2.slotFit(players[2], 'LE'), .2);
  assert.deepEqual(players[4].secondary, ['MC']);
  assert.deepEqual(players[6].secondary, ['MC']);
  assert.deepEqual(players[8].secondary, ['PD', 'ATA']);
  assert.equal(V2.slotFit(players[5], 'MEI'), .92);
  assert.equal(V2.slotFit(players[10], 'PE'), .6);
  assert.equal(club.youth[0].pos, 'PE');
  assert.ok(club.players.every(p => V2.coarseOf[p.pos] === p.position));
});

test('repara catálogo legado e saves por identidade, incluindo transferidos e base, após a rodada salva', () => {
  const pack = sample();
  const old = structuredClone(pack);
  delete old.positionFormat;
  const [source, target] = Object.values(old.catalog.clubs).sort((a, b) => b.id.localeCompare(a.id));
  const player = source.players[8];
  const unrelated = source.players[9];
  for (const roster of [source.players, target.players, source.youth]) {
    for (const p of roster) { delete p.secondary; delete p.preferredSide; }
  }
  player.pos = 'PD';
  source.youth[0].pos = 'PD';
  const state = V2.createCareer(old.catalog, ['BRA'], [{ name: 'Pessoa', clubId: source.id }], 'fix-roster');
  const from = state.clubs[source.id], to = state.clubs[target.id];
  const moved = from.players.find(p => p.id === player.id);
  const missing = from.players.find(p => p.id === unrelated.id);
  const youth = from.youth[0];
  to.players.push(moved);
  from.players = from.players.filter(p => p !== moved);
  missing.name = 'Atleta diferente na mesma linha';
  V2Packs.upgradePositions(old);
  assert.equal(old.catalog.clubs[source.id].players[8].pos, 'PE');
  state.liveLog = { engine: 'v2-football-6', year: state.year, week: state.week, tick: 1, decisions: [] };
  assert.equal(V2Packs.repairCareerPositions(state, old), 0);
  assert.equal(moved.pos, 'PD');
  delete state.liveLog;
  assert.ok(V2Packs.repairCareerPositions(state, old) > 0);
  assert.equal(moved.pos, 'PE');
  assert.equal(youth.pos, 'PE');
  assert.equal(moved.name, player.name);
  assert.equal(moved.skill, player.skill);
  assert.equal(moved.id, player.id);
  assert.equal(missing.secondary, undefined);
  const reopened = V2Saves.validate(JSON.parse(JSON.stringify(state)));
  assert.equal(reopened.clubs[to.id].players.find(p => p.id === moved.id).pos, 'PE');
  assert.equal(V2Packs.repairCareerPositions(reopened, old), 0);
});

test('grade mantém o papel do motor e as laterais de mandante e visitante em perspectiva própria', () => {
  const state = V2.createCareer(V2.defaultCatalog(), ['BRA'], [{ name: 'Pessoa', clubId: 'bra-1-1' }], 'position-grid');
  for (const [formation, keys] of Object.entries(V2.SHAPES)) {
    if (!V2.motor.FORMATIONS[formation]) continue;
    const slots = Object.fromEntries(V2.gridSlots(keys).map(slot => [slot.key, slot]));
    assert.deepEqual(keys.map(key => slots[key].position), V2.motor.FORMATIONS[formation].map(s => s.position), formation);
    for (const spot of Object.values(slots)) {
      if (['LE', 'PE'].includes(spot.position)) assert.ok(spot.x < 50);
      if (['LD', 'PD'].includes(spot.position)) assert.ok(spot.x > 50);
    }
  }
  const [left, right] = ['bra-1-1', 'bra-1-2'].map(id => state.clubs[id]);
  for (const club of [left, right]) club.tactic.formation = '4-2-3-1';
  const m = new V2.motor.Match({ home: V2.teamSetup(left), away: V2.teamSetup(right), seed: 77, rules: V2.matchEngineRules({ positionAware: true }) });
  const relative = (side, player) => side === 'home' ? player.y : V2.motor.PITCH.width - player.y;
  for (const side of ['home', 'away']) {
    const squad = V2.liveSquad(m, side);
    const bySlot = Object.fromEntries(squad.onPitch.map(player => [player.slotPos, player]));
    assert.equal(bySlot.MEI.key, 'mei-c');
    for (const pos of ['LE', 'LD', 'PE', 'PD']) {
      const s = m.onPitch(side).find(player => player.id === bySlot[pos].id);
      assert.equal(relative(side, s) < V2.motor.PITCH.width / 2, pos.endsWith('E'), side + ' ' + pos);
    }
  }
});

test('IA e execução distinguem natural, secundária e jogador improvisado', () => {
  const pack = sample();
  const state = V2.createCareer(pack.catalog, ['BRA'], [{ name: 'Pessoa', clubId: 'bra/um' }], 'slot-choice');
  const club = state.clubs['bra/um'];
  const [left, right] = club.players.slice(1, 3);
  club.tactic.formation = '4-2-3-1';
  const lineup = V2.lineUp(club);
  assert.equal(lineup[0].pos, 'GOL');
  assert.equal(lineup[1].id, right.id);
  assert.equal(lineup[4].id, left.id);
  const p = { position: 'LD', secondary: ['ZAG'] };
  assert.equal(V2.motor.positionExecution(p, 'LD'), 1);
  assert.equal(V2.motor.positionExecution(p, 'ZAG'), .976);
  assert.equal(V2.motor.positionExecution(p, 'LE'), .76);
  const setup = V2.teamSetup(club, null, lineup, false, true, undefined, true);
  assert.deepEqual(setup.players.find(p => p.id === right.id).secondary, ['ZAG']);
});

test('continua a rodada v6 com o mesmo arraste e o mesmo resultado do pacote anterior', () => {
  const state = V2.createCareer(V2.defaultCatalog(), ['BRA'], [{ name: 'Pessoa', clubId: 'bra-1-1' }], 'grid-replay-6');
  state.clubs['bra-1-1'].tactic.formation = '4-2-3-1';
  state.liveLog = { engine: 'v2-football-6', week: state.week, year: state.year, tick: 420,
    decisions: [{ entry: 0, side: 'away', tick: 60, change: { place: { id: 'bra-1-1:j11', key: 'sa-c' } } }] };
  const resumed = V2.resumeRound(state, V2Saves.validate(state).liveLog);
  const results = resumed.entries.map(entry => entry.match ? entry.match.runToEnd() : entry.quick);
  assert.equal(createHash('sha256').update(JSON.stringify(results)).digest('hex'),
    '64dac9892386c1deb3c3ff3df838498d391d557c0480d42eae690d14d6eacb5b');
});

test('prospecto tem posição detalhada antes de subir e a preserva ao virar profissional', () => {
  const id = 'bra-1-1';
  const state = V2.createCareer(V2.defaultCatalog(), ['BRA'], [{ name: 'Pessoa', clubId: id }], 'generated-position');
  const { prospects } = state.peneira[id];
  assert.ok(prospects.length > 0);
  for (const prospect of prospects) assert.equal(V2.coarseOf[prospect.pos], prospect.position);
  const athlete = prospects.find(prospect => prospect.age >= 16);
  const original = athlete.pos;
  V2.signProspect(state, id, athlete.id);
  V2.promoteYouth(state, id, athlete.id);
  assert.equal(state.clubs[id].players.find(p => p.id === athlete.id).pos, original);
});

test('posições reais conferidas valem sobre as características e goleiro na linha vira goleiro', () => {
  const saved = globalThis.BRASFC_REAL_POSITIONS;
  globalThis.BRASFC_REAL_POSITIONS = { ...saved, 'bra/real': 'Meia de verdade=MEI/MC; Volante de verdade=VOL/LD; Lateral trocado=LE' };
  try {
    const input = new Map();
    const write = (path, content) => input.set(path, new TextEncoder().encode(content));
    write('manifest.toml', 'format = 1\nkind = "base"\nid = "positions"');
    write('leagues/bra.toml', '[[divisions]]\ndivision=1\nteams=2');
    write('clubs/bra/real/club.toml', 'name = "Real"');
    write('clubs/bra/outro/club.toml', 'name = "Outro"');
    write('clubs/bra/outro/squad.csv', 'name,position,side,trait1,trait2,age,country\nMeia de verdade,MF,L,stamina,tackling,25,BRA');
    write('clubs/bra/real/squad.csv', 'name,position,side,trait1,trait2,age,country\n' + [
      'Meia de verdade,MF,L,stamina,tackling', 'Volante de verdade,MF,R,passing,stamina', 'Lateral trocado,FB,R,pace,crossing',
      'Goleiro na linha,FW,R,reflexes,positioning', 'Atacante comum,FW,R,positioning,finishing'].map(row => row + ',25,BRA').join('\n'));
    const players = V2Packs.catalogFromFiles(input).catalog.clubs['bra/real'].players;
    const by = name => players.find(p => p.name === name);
    assert.deepEqual([by('Meia de verdade').pos, by('Meia de verdade').secondary], ['MEI', ['MC']]);
    assert.deepEqual([by('Volante de verdade').pos, by('Volante de verdade').secondary], ['VOL', ['LD']]);
    assert.deepEqual([by('Lateral trocado').pos, by('Lateral trocado').preferredSide, by('Lateral trocado').position], ['LE', 'E', 'DEF']);
    assert.equal(by('Goleiro na linha').pos, 'GOL');
    assert.equal(by('Atacante comum').position, 'ATA');
    // A tabela é por clube: o homônimo de outro clube segue a regra automática.
    assert.equal(V2Packs.catalogFromFiles(input).catalog.clubs['bra/outro'].players.find(p => p.name === 'Meia de verdade').pos, 'VOL');
  } finally { globalThis.BRASFC_REAL_POSITIONS = saved; }
});

test('tabela de posições reais só usa siglas válidas e sem nomes repetidos por clube', () => {
  require('../src/posicoes-reais.js');
  for (const [club, list] of Object.entries(globalThis.BRASFC_REAL_POSITIONS)) {
    const names = new Set();
    for (const entry of list.split(';')) {
      const [name, codes] = entry.split('=').map(part => part.trim());
      assert.ok(name && codes, club + ': ' + entry);
      assert.ok(!names.has(name), club + ' repete ' + name);
      names.add(name);
      for (const code of codes.split('/')) assert.ok(Object.hasOwn(V2.coarseOf, code), club + ' ' + name + ' ' + code);
    }
  }
});

test('posições de fonte pública valem no banco inteiro, seguem transferências e ficam abaixo da tabela conferida', () => {
  const savedSource = globalThis.BRASFC_SOURCE_POSITIONS, savedReal = globalThis.BRASFC_REAL_POSITIONS;
  globalThis.BRASFC_SOURCE_POSITIONS = 'Meia Fonte|BRA|2001=MEI/PE;Ponta Fonte|ARG|1999=PE/PD/ATA;Conferido|BRA|2000=ATA;Homônimo|BRA|1990=VOL';
  globalThis.BRASFC_REAL_POSITIONS = { ...savedReal, 'bra/fonte': 'Conferido=VOL/MC' };
  try {
    const input = new Map();
    const write = (path, content) => input.set(path, new TextEncoder().encode(content));
    write('manifest.toml', 'format = 1\nkind = "base"\nid = "positions"');
    write('leagues/bra.toml', '[[divisions]]\ndivision=1\nteams=2');
    const header = 'name,position,side,trait1,trait2,age,country\n';
    for (const club of ['fonte', 'outro']) write('clubs/bra/' + club + '/club.toml', 'name = "' + club + '"');
    // Idade do banco conta no ano da edição: 25 anos em 2026 é o nascido em 2001.
    write('clubs/bra/fonte/squad.csv', header + ['Meia Fonte,MF,R,marking,tackling,25,BRA', 'Ponta Fonte,FW,R,heading,finishing,27,ARG',
      'Conferido,FW,R,finishing,pace,26,BRA', 'Homônimo,MF,R,dribbling,pace,35,BRA'].join('\n'));
    write('clubs/bra/outro/squad.csv', header + 'Meia Fonte,MF,L,marking,stamina,25,BRA\nConferido,FW,R,finishing,pace,26,BRA\nHomônimo,MF,R,pace,stamina,35,BRA');
    const { clubs } = V2Packs.catalogFromFiles(input).catalog;
    const at = (club, name) => clubs['bra/' + club].players.find(p => p.name === name);
    assert.deepEqual([at('fonte', 'Meia Fonte').pos, at('fonte', 'Meia Fonte').secondary], ['MEI', ['PE']]);
    assert.deepEqual([at('outro', 'Meia Fonte').pos, at('outro', 'Meia Fonte').preferredSide], ['MEI', 'E']);
    assert.deepEqual([at('fonte', 'Ponta Fonte').pos, at('fonte', 'Ponta Fonte').position, at('fonte', 'Ponta Fonte').preferredSide], ['PE', 'ATA', 'E']);
    assert.deepEqual([at('fonte', 'Conferido').pos, at('fonte', 'Conferido').secondary], ['VOL', ['MC']]);
    assert.equal(at('outro', 'Conferido').pos, 'ATA');
    // Mesmo nome com outro ano de nascimento (mesmo um ano só) não é o mesmo atleta: fica a regra automática.
    assert.equal(at('fonte', 'Homônimo').pos, 'MEI');
    assert.equal(at('outro', 'Homônimo').pos, 'MC');
  } finally { globalThis.BRASFC_SOURCE_POSITIONS = savedSource; globalThis.BRASFC_REAL_POSITIONS = savedReal; }
});
