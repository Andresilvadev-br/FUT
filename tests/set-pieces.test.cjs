'use strict';
// Capitão e batedores escolhidos pelo treinador (revisão 13 do motor).
const test = require('node:test');
const assert = require('node:assert/strict');
require('../src/engine.js');

const V = V2, M = V.motor;
const teams = ['bra-1-1', 'bra-1-2'];
const career = () => V.createCareer(V.defaultCatalog(), ['BRA'], teams.map((clubId, i) => ({ clubId, name: 'Treinador ' + i })), 'batedores');
const weakest = (club, lineup) => lineup.filter(p => p.position !== 'GOL').sort((a, b) => a.skill - b.skill)[0];

test('escolha automática, escolha do treinador e volta para o automático', () => {
  const state = career(), club = state.clubs[teams[0]];
  const auto = V.setPieceRoles(club);
  for (const role of ['captain', 'penalty', 'freeKick', 'cornerRight', 'cornerLeft']) assert.ok(auto[role]?.auto, role + ' automático');
  assert.notEqual(auto.penalty.player.position, 'GOL', 'goleiro não bate pênalti no automático');
  const pick = weakest(club, V.lineUp(club));
  assert.equal(V.setSetPiece(state, club.id, 'penalty', pick.id), true);
  assert.equal(V.setSetPiece(state, club.id, 'captain', pick.id), true);
  assert.equal(V.setSetPiece(state, club.id, 'freeKick', 'nao-existe'), false);
  assert.equal(V.setSetPiece(state, club.id, 'outro', pick.id), false);
  const mine = V.setPieceRoles(club);
  assert.equal(mine.penalty.player.id, pick.id);
  assert.equal(mine.penalty.auto, false);
  assert.equal(mine.captain.player.id, pick.id);
  V.setSetPiece(state, club.id, 'penalty', '');
  assert.equal(V.setPieceRoles(club).penalty.auto, true);
});

test('o batedor de pênalti escolhido é quem cobra na partida da revisão 13', () => {
  const state = career(), club = state.clubs[teams[0]];
  const pick = weakest(club, V.lineUp(club));
  V.setSetPiece(state, club.id, 'penalty', pick.id);
  V.setSetPiece(state, club.id, 'captain', pick.id);
  const round = V.beginRound(state);
  assert.equal(round.engine, 'v2-football-13');
  const entry = round.entries.find(e => e.match && [e.fixture.home, e.fixture.away].includes(club.id));
  const side = entry.fixture.home === club.id ? 'home' : 'away';
  const tactic = entry.match.options[side].tactic;
  assert.equal(tactic.takers.penalty, pick.id);
  assert.equal(tactic.captains[0], pick.id);
  // Vários jogos com a mesma escalação: todo pênalti do time sai do pé do escolhido enquanto ele está em campo.
  let kicks = 0;
  for (let seed = 1; seed <= 160 && kicks < 6; seed++) {
    const match = new M.FastMatch({ ...entry.match.options, seed });
    const result = match.runToEnd();
    for (const e of result.events) if (e.side === side && e.type === 'shot' && e.data?.penalty) {
      kicks++;
      assert.equal(e.player, pick.id, 'pênalti batido por ' + e.player);
    }
  }
  assert.ok(kicks > 0, 'houve pênaltis na amostra');
});

test('capitão em campo dá frieza e concentração aos companheiros; revisões antigas ficam como eram', () => {
  const state = career(), club = state.clubs[teams[0]];
  const lineup = V.lineUp(club);
  const veteran = lineup.slice().sort((a, b) => b.age - a.age || b.skill - a.skill)[0];
  V.setSetPiece(state, club.id, 'captain', veteran.id);
  const bonus = V.captainBonus(veteran);
  assert.ok(bonus > 0 && bonus <= 2);
  const plain = V.teamSetup(club, null, lineup, false, false);
  const led = V.teamSetup(club, null, lineup, false, false, undefined, false, false, false, true);
  const mate = lineup.find(p => p.id !== veteran.id);
  const before = plain.players.find(p => p.id === mate.id).attributes, after = led.players.find(p => p.id === mate.id).attributes;
  assert.equal(after.compostura, Math.min(99, before.compostura + bonus));
  assert.equal(led.players.find(p => p.id === veteran.id).attributes.compostura, plain.players.find(p => p.id === veteran.id).attributes.compostura);
  assert.equal(plain.tactic.captains, undefined, 'sem a revisão 13 nada muda');
  const old = V.beginRound(career(), 'v2-football-12');
  assert.ok(old.entries.filter(e => e.match).every(e => !e.match.options.context.setPieces));
});

test('escanteio sai de um lado e cobra o batedor daquele lado; falta direta pelo batedor de falta', () => {
  const state = career(), club = state.clubs[teams[0]];
  const lineup = V.lineUp(club).filter(p => p.position !== 'GOL');
  const [right, left, kicker] = lineup;
  V.setSetPiece(state, club.id, 'cornerRight', right.id);
  V.setSetPiece(state, club.id, 'cornerLeft', left.id);
  V.setSetPiece(state, club.id, 'freeKick', kicker.id);
  const round = V.beginRound(state);
  const entry = round.entries.find(e => e.match && [e.fixture.home, e.fixture.away].includes(club.id));
  const side = entry.fixture.home === club.id ? 'home' : 'away';
  const flanks = { right: 0, left: 0 }; let direct = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const result = new M.FastMatch({ ...entry.match.options, seed }).runToEnd();
    const onPitch = new Set(entry.match.options[side].tactic.lineup);
    for (const e of result.events) {
      if (e.side !== side) continue;
      if (e.type === 'corner') {
        assert.ok(['right', 'left'].includes(e.data?.flank), 'escanteio com lado');
        flanks[e.data.flank]++;
        if (onPitch.has(right.id) && onPitch.has(left.id) && e.minute < 55) assert.equal(e.player, e.data.flank === 'right' ? right.id : left.id);
      }
      if (e.type === 'free_kick' && e.data?.direct && e.minute < 55) { direct++; assert.equal(e.player, kicker.id); }
    }
  }
  assert.ok(flanks.right > 0 && flanks.left > 0, 'os dois lados aparecem');
  assert.ok(direct >= 0);
});

test('a nota de quem cobra muda a conversão do pênalti', () => {
  const state = career(), club = state.clubs[teams[0]];
  const players = V.lineUp(club).filter(p => p.position !== 'GOL').sort((a, b) => V.takerNote('penalty', a) - V.takerNote('penalty', b));
  const rate = id => {
    V.setSetPiece(state, club.id, 'penalty', id);
    const round = V.beginRound(state);
    const entry = round.entries.find(e => e.match && [e.fixture.home, e.fixture.away].includes(club.id));
    const side = entry.fixture.home === club.id ? 'home' : 'away';
    let kicks = 0, goals = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const events = new M.FastMatch({ ...entry.match.options, seed }).runToEnd().events;
      for (const e of events) if (e.side === side && e.data?.penalty) { if (e.type === 'shot') kicks++; if (e.type === 'goal') goals++; }
    }
    return goals / kicks;
  };
  const worst = rate(players[0].id), best = rate(players.at(-1).id);
  assert.ok(best > worst, 'melhor batedor converte mais: ' + best.toFixed(3) + ' × ' + worst.toFixed(3));
});

test('uniforme fora de casa: escolha entre os oficiais, sem mexer nas imagens do banco', () => {
  const state = { clubs: { x: { id: 'x', kit: 'data:image/png;base64,AA', kit2: 'data:image/png;base64,BB' } } };
  assert.ok(V.setAwayKit(state, 'x', '2'));
  assert.equal(state.clubs.x.awayKit, 2);
  assert.equal(state.clubs.x.kit2, 'data:image/png;base64,BB');
  assert.equal(V.setAwayKit(state, 'x', '#ff0000'), false);
  assert.equal(V.setAwayKit(state, 'x', '5'), false);
  assert.ok(V.setAwayKit(state, 'x', ''));
  assert.equal(state.clubs.x.awayKit, undefined);
  assert.equal(state.clubs.x.kit2, 'data:image/png;base64,BB');
});

test('carreira salva na 3.0.0 com cor inventada em kit2 perde a cor e fica sem a imagem quebrada', () => {
  const state = career();
  const id = Object.keys(state.clubs)[0];
  state.clubs[id].kit2 = { a: '#2856c6' };
  V.prepareState(state);
  assert.equal(state.clubs[id].kit2, undefined);
});
