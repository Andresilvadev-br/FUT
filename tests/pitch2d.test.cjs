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

test('gol: autor comemora (desliza), goleiro vibra e quem levou fica cabisbaixo', t => {
  let seed = 99; const real = Math.random; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  t.after(() => { Math.random = real; });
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

// Jogo corrido simulado por alguns minutos com sorteio fixo: mede passes, largura e altura do time.
function simulate(tac, secs = 120) {
  let seed = 12345; const real = Math.random; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  try {
    const f442 = [[3, 50, 0], [20, 12, .2], [18, 38, .15], [18, 62, .15], [20, 88, .2], [34, 15, .5], [32, 40, .45], [32, 60, .45], [34, 85, .5], [44, 40, .85], [44, 60, .85]];
    const list = []; for (const side of ['home', 'away']) f442.forEach(([bu, bv, f], i) => list.push({ id: side + i, side, keeper: i === 0, f, bu, bv, seed: i * 1.37 + (side === 'away' ? .5 : 0) }));
    const dir = window.BrasfcPitch.create(); dir.sync(list); dir.tactics({ home: tac, away: {} }); dir.start('home');
    const out = { passes: 0, reached: 0, slides: 0, len: 0, wing: 0, wingN: 0, line: 0, lineN: 0 };
    let last = { ...dir.ball }, prev = null;
    for (let t = 0; t < secs; t += 1 / 60) {
      dir.update(1 / 60, { running: true, share: .5 });
      const b = dir.ball, f = dir.flight, own = dir.owner && dir.players.get(dir.owner);
      const moved = Math.hypot((b.x - last.x) * 1.05, (b.y - last.y) * .68);
      if (!f && moved > .3 && !(own && Math.hypot((own.x - b.x) * 1.05, (own.y - b.y) * .68) < 3)) out.slides++;
      if (f && f !== prev && f.to) { out.passes++; out.len += Math.hypot((f.tx - f.fx) * 1.05, (f.ty - f.fy) * .68); }
      if (prev && prev !== f && prev.to) { const p = dir.players.get(prev.to); if (Math.hypot((p.x - prev.tx) * 1.05, (p.y - prev.ty) * .68) < 2.6) out.reached++; }
      prev = f; last = { ...b };
      if (own?.side === 'home') { out.wing += Math.abs(b.y - 50); out.wingN++; }
      if (own?.side === 'away') { const xs = [...dir.players.values()].filter(p => p.side === 'home' && !p.keeper).map(p => p.x).sort((a, c) => a - c); out.line += (xs[0] + xs[1] + xs[2] + xs[3]) / 4; out.lineN++; }
    }
    return { passes: out.passes, reached: out.reached / out.passes, slides: out.slides, len: out.len / out.passes, wing: out.wing / out.wingN, line: out.line / out.lineN };
  } finally { Math.random = real; }
}

test('passes chegam no recebedor e a bola nunca desliza sozinha até um jogador', () => {
  const r = simulate({});
  assert.ok(r.passes > 40, 'troca de passes: ' + r.passes);
  assert.ok(r.reached > .95, 'passes dominados: ' + r.reached);
  assert.equal(r.slides, 0);
});

test('tática muda o jogo: posse x bola longa, laterais, bloco alto x retranca', () => {
  const posse = simulate({ construcao: 1, ritmo: 2, passe: 1, abordagem: 1, distancia: 2 });
  const longa = simulate({ construcao: 3, passe: 3, ritmo: 4, profundidade: 4 });
  const lados = simulate({ corredor: 3, amplitude: 5, laterais: 3 });
  const neutro = simulate({});
  const alto = simulate({ pressao: 5, linha: 4, bloco: 3, aposPerder: 'pressionar' });
  const baixo = simulate({ linha: 1, bloco: 1, compactacao: 5, pressao: 1 });
  assert.ok(longa.len > posse.len + 5, 'passes mais longos na bola longa: ' + posse.len.toFixed(1) + ' x ' + longa.len.toFixed(1));
  assert.ok(lados.wing > neutro.wing + 5, 'bola mais nas pontas: ' + neutro.wing.toFixed(1) + ' x ' + lados.wing.toFixed(1));
  assert.ok(alto.line > baixo.line + 15, 'linha mais alta: ' + baixo.line.toFixed(1) + ' x ' + alto.line.toFixed(1));
});
