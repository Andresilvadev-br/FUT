'use strict';
// Diretor da partida 2D: entrada pelo túnel e comemoração de gol.
const assert = require('node:assert/strict');
const test = require('node:test');
globalThis.window = globalThis;
require('../src/pitch2d.js');

function squad() {
  const list = [];
  for (const side of ['home', 'away']) for (let i = 0; i < 11; i++) {
    list.push({ id: side + i, side, keeper: i === 0, f: .5 + i / 40, bu: i === 0 ? 4 : 15 + i * 6, bv: 10 + (i * 37) % 80, seed: i * 1.3 + (side === 'home' ? 0 : .7) });
  }
  return list;
}
const run = (dir, secs, ctx = {}) => { for (let t = 0; t < secs; t += .05) dir.update(.05, ctx); };

test('entrada pelo túnel: saem do vestiário, fazem a fila no meio-campo e só depois vem a saída de bola', () => {
  const dir = window.BrasfcPitch.create();
  dir.sync(squad());
  dir.start('home', { entrance: true });
  assert.equal(dir.intro, true);
  dir.snap(); // não pode teleportar ninguém para o campo
  assert.ok([...dir.players.values()].every(p => p.y > 100), 'todos começam no túnel');
  run(dir, 4);
  assert.equal(dir.intro, true, 'ainda entrando');
  run(dir, 14);
  assert.equal(dir.intro, false, 'entrada termina');
  const ys = [...dir.players.values()].map(p => p.y);
  assert.ok(ys.every(y => y < 100), 'todos em campo');
  // sem entrada: começa direto
  const plain = window.BrasfcPitch.create(); plain.sync(squad()); plain.start('home');
  assert.equal(plain.intro, false);
});

test('gol: autor comemora (desliza), goleiro vibra e quem levou fica cabisbaixo', () => {
  const dir = window.BrasfcPitch.create();
  dir.sync(squad());
  dir.start('home');
  run(dir, 3);
  let revealed = false;
  dir.push({ type: 'goal', side: 'home', player: 'home9', other: 'home7', tick: 300, reveal: () => { revealed = true; } });
  const poses = new Set();
  let sadAway = false, party = false;
  for (let t = 0; t < 12; t += .05) {
    dir.update(.05, {});
    const p = dir.players.get('home9'); if (p.pose) poses.add(p.pose);
    if ([...dir.players.values()].some(q => q.side === 'away' && q.pose === 'sad')) sadAway = true;
    if (dir.party) party = true;
  }
  assert.ok(revealed, 'gol revelado');
  assert.ok(poses.has('celebrate') && poses.has('slide'), 'comemora e desliza: ' + [...poses]);
  assert.ok(sadAway, 'visitante cabisbaixo');
  assert.ok(party, 'festa sinalizada');
});
