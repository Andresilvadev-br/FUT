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

test('Ultra Cinematic: abertura da transmissão (vista aérea) antes da entrada, com pulo por toque', () => {
  const dir = window.BrasfcPitch.create();
  dir.sync(squad());
  dir.start('home', { entrance: true, opening: 8 });
  assert.ok(dir.opening && dir.opening.dur === 8, 'abertura ativa');
  run(dir, 3);
  assert.ok(dir.opening.t > 2.5 && dir.opening.t < 3.5, 'o relógio da abertura anda');
  assert.ok([...dir.players.values()].every(p => p.y > 100), 'na tomada aérea os times seguem no túnel');
  dir.skipOpening(); run(dir, .2);
  assert.equal(dir.opening, null, 'um toque pula a abertura');
  assert.equal(dir.intro, true, 'depois vem a entrada pelo túnel');
  run(dir, 24); // entrada + cumprimentos e cara ou coroa
  assert.equal(dir.intro, false, 'entrada termina');
  // sem pulo: a abertura termina sozinha no tempo dela
  const d2 = window.BrasfcPitch.create(); d2.sync(squad()); d2.start('home', { entrance: true, opening: 6 });
  run(d2, 6.4); assert.equal(d2.opening, null); assert.equal(d2.intro, true);
  // sem abertura pedida: nada muda
  const d3 = window.BrasfcPitch.create(); d3.sync(squad()); d3.start('home', { entrance: true });
  assert.equal(d3.opening, null);
});

test('entrada pelo túnel: saem do vestiário, fazem a fila no meio-campo e só depois vem a saída de bola', () => {
  const dir = window.BrasfcPitch.create();
  dir.sync(squad());
  dir.start('home', { entrance: true });
  assert.equal(dir.intro, true);
  dir.snap(); // não pode teleportar ninguém para o campo
  assert.ok([...dir.players.values()].every(p => p.y > 100), 'todos começam no túnel');
  run(dir, 4);
  assert.equal(dir.intro, true, 'ainda entrando');
  run(dir, 20); // fila, aceno, cumprimentos e cara ou coroa
  assert.equal(dir.intro, false, 'entrada termina');
  const ys = [...dir.players.values()].map(p => p.y);
  assert.ok(ys.every(y => y < 100), 'todos em campo');
  // sem entrada: começa direto
  const plain = window.BrasfcPitch.create(); plain.sync(squad()); plain.start('home');
  assert.equal(plain.intro, false);
});

test('gol: autor comemora (carrinho, braços, escudo...), goleiro vibra e quem levou fica cabisbaixo', t => {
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
  // O estilo da comemoração varia (carrinho, braços abertos, bater no escudo, ir até a torcida): basta ser uma delas.
  // (Ultra Celebration: aviãozinho, de joelhos, mortal, dancinha, coração, embalar, silêncio, apontar para o garçom.)
  const own = ['celebrate', 'slide', 'wave', 'badge', 'airplane', 'knees', 'flip', 'dance', 'heart', 'cradle', 'shush', 'point', 'down'];
  assert.ok(own.some(k => poses.has(k)), 'comemora: ' + [...poses]);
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

// Coerência com o motor: só entra no gol (entre as traves, abaixo do travessão) o que o motor diz que é gol.
function shotRun(outcome, seed, penalty = false, buildup = null, secs = 14) {
  let s = seed; const real = Math.random; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
  try {
    const dir = window.BrasfcPitch.create(); dir.sync(squad()); dir.start('home');
    for (let t = 0; t < 3; t += 1 / 60) dir.update(1 / 60, {});
    const shot = { type: 'shot', side: 'home', player: 'home9', tick: 500, data: { xg: .3, penalty, header: outcome.header || false, buildup } };
    let keeperGap = null;
    const ev = { tick: 500, ...outcome, data: { penalty, ...(outcome.data || {}) }, reveal() {
      // No instante da defesa (fim do chute), a bola tem de estar com o goleiro.
      const b = dir.ball, gk = dir.players.get('away0'); keeperGap = Math.hypot((gk.x - b.x) * 1.05, (gk.y - b.y) * .68);
    } };
    dir.push(shot); dir.push(ev);
    const cross = []; let prev = { ...dir.ball }, revealedPost = false;
    for (let t = 0; t < secs; t += 1 / 60) {
      dir.update(1 / 60, {});
      const b = dir.ball;
      if (prev.x <= 100 && b.x > 100) cross.push({ y: prev.y + (b.y - prev.y) * (100 - prev.x) / Math.max(1e-6, b.x - prev.x), z: (prev.z + b.z) / 2 });
      if (ev.post) revealedPost = true;
      prev = { ...b };
    }
    return { cross, post: revealedPost, keeperGap };
  } finally { Math.random = real; }
}
const inGoal = c => Math.abs(c.y - 50) < 5.4 && c.z < 2.7;

test('trajetória da bola bate com o motor: gol entra, fora sai, defesa termina no goleiro', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const goal = shotRun({ type: 'goal', side: 'home', player: 'home9' }, seed * 7919);
    assert.ok(goal.cross.length >= 1 && inGoal(goal.cross[0]), 'gol cruza a linha entre as traves: ' + JSON.stringify(goal.cross));
    const off = shotRun({ type: 'shot_off', side: 'home', player: 'home9', data: { xg: .3 } }, seed * 104729);
    assert.ok(off.cross.every(c => !inGoal(c)), 'chute para fora nunca entra: ' + JSON.stringify(off.cross));
    for (const save of ['hold', 'corner', 'rebound']) {
      const saved = shotRun({ type: 'shot_saved', side: 'away', player: 'away0', other: 'home9', data: { save } }, seed * 31337);
      assert.ok(saved.cross.every(c => !inGoal(c)), 'defesa nunca entra (' + save + '): ' + JSON.stringify(saved.cross));
      assert.ok(saved.keeperGap != null && saved.keeperGap < 2.6, 'goleiro está na bola (' + save + '): ' + saved.keeperGap);
    }
    const head = shotRun({ type: 'shot_off', side: 'home', player: 'home9', header: true, data: { header: true } }, seed * 15485863);
    assert.ok(head.cross.every(c => !inGoal(c)), 'cabeceio para fora nunca entra');
    const pen = shotRun({ type: 'shot_off', side: 'home', player: 'home9' }, seed * 2903, true);
    assert.ok(pen.cross.every(c => !inGoal(c)), 'pênalti para fora nunca entra');
    const penGoal = shotRun({ type: 'goal', side: 'home', player: 'home9' }, seed * 2909, true);
    assert.ok(penGoal.cross.length && inGoal(penGoal.cross[0]), 'pênalti convertido entra');
  }
});

test('construção da jogada: cada tipo do motor termina em finalização coerente', () => {
  const kinds = [
    { kind: 'counter', passes: ['home4', 'home7'] },
    { kind: 'cross', passes: ['home6'], crosser: 'home8', low: false },
    { kind: 'cross', passes: [], crosser: 'home5', low: true },
    { kind: 'solo', passes: ['home6'], dribbled: 'away3' },
    { kind: 'onetwo', passes: ['home6', 'home10'] },
    { kind: 'through', passes: ['home7'] },
    { kind: 'through', passes: ['home7', 'home9'], at: [91, 58] },
    { kind: 'build', passes: ['home6', 'home9'], at: [72, 30] },
    { kind: 'counter', passes: ['home4', 'home9'], at: [99, 3] },
    { kind: 'tiki', passes: ['home2', 'home3', 'home6', 'home7', 'home10'] },
    { kind: 'build', passes: [] },
    { kind: 'setpiece' },
  ];
  for (const [i, build] of kinds.entries()) for (let seed = 1; seed <= 6; seed++) {
    const header = build.kind === 'cross' && !build.low;
    const goal = shotRun({ type: 'goal', side: 'home', player: 'home9', other: 'home10', header, data: { header, assist: build.kind === 'onetwo' ? 'home10' : undefined } }, seed * 7919 + i, false, build, 30);
    assert.ok(goal.cross.length >= 1 && inGoal(goal.cross[0]), build.kind + ': gol entra ' + JSON.stringify(goal.cross));
    const off = shotRun({ type: 'shot_off', side: 'home', player: 'home9', header, data: { header, xg: .2 } }, seed * 104729 + i, false, build, 30);
    assert.ok(off.cross.every(c => !inGoal(c)), build.kind + ': fora nunca entra ' + seed + ' ' + i + ' ' + JSON.stringify(off.cross));
    const saved = shotRun({ type: 'shot_saved', side: 'away', player: 'away0', other: 'home9', data: { save: ['hold', 'corner', 'rebound'][seed % 3] } }, seed * 31337 + i, false, build, 30);
    assert.ok(saved.cross.every(c => !inGoal(c)) && saved.keeperGap != null && saved.keeperGap < 2.6, build.kind + ': defesa termina no goleiro ' + saved.keeperGap);
  }
});

test('lances sem sentido: escanteio nasce do ataque de quem cobra e ninguém fica impedido à toa', t => {
  let seed = 4242; const real = Math.random; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  t.after(() => { Math.random = real; });
  for (let round = 0; round < 6; round++) {
    const dir = window.BrasfcPitch.create();
    dir.sync(squad());
    dir.start('home');
    run(dir, 6 + round, { running: true });
    // Escanteio para o visitante (ataca para x = 0): a bola tem de sair pela linha de fundo do lado esquerdo antes da cobrança.
    let revealed = false, minX = 100, wrongWay = false, lastX = null;
    dir.push({ type: 'corner', side: 'away', player: 'away9', tick: 600, reveal: () => { revealed = true; } });
    for (let s = 0; s < 40 && !revealed; s += .05) {
      const before = dir.ball.x;
      dir.update(.05, { running: true });
      if (!revealed) minX = Math.min(minX, dir.ball.x);
      // bola saindo pela linha de fundo do mandante (x > 100) nunca vira escanteio do visitante
      if (dir.ball.x > 100.5) wrongWay = true;
      lastX = before;
    }
    assert.ok(revealed, 'escanteio cobrado');
    assert.ok(minX < 1, 'a bola saiu pela linha de fundo de quem defende (x mínimo ' + minX.toFixed(1) + ')');
    assert.ok(!wrongWay, 'nada de bola saindo pela linha errada');
  }
  // Impedimento: em jogo corrido, quem recebe o passe estava atrás do último defensor (ou da bola) no instante do passe.
  const dir = window.BrasfcPitch.create(); dir.sync(squad()); dir.start('home');
  let passes = 0, offside = 0, prev = null, keeperOut = 0, longs = 0, contested = 0;
  for (let s = 0; s < 180; s += .05) {
    dir.update(.05, { running: true });
    const f = dir.flight;
    for (const k of ['home0', 'away0']) { const g = dir.players.get(k), gu = k === 'home0' ? g.x : 100 - g.x; if (gu > 19 || g.y < 18 || g.y > 82) keeperOut++; }
    // lançamento que acabou de cair: tinha defensor perto (até 6 m) do ponto de chegada?
    if (prev && prev !== f && prev.to && !prev.shot && Math.hypot((prev.tx - prev.fx) * 1.05, (prev.ty - prev.fy) * .68) > 22) {
      const r = dir.players.get(prev.to); longs++;
      if ([...dir.players.values()].some(q => q.side !== r.side && !q.keeper && Math.hypot((q.x - prev.tx) * 1.05, (q.y - prev.ty) * .68) < 6)) contested++;
    }
    if (f && f !== prev && f.to) {
      const p = dir.players.get(f.to), side = p.side, u = x => side === 'home' ? x : 100 - x;
      const line = Math.max(50, u(f.fx), ...[...dir.players.values()].filter(q => q.side !== side && !q.keeper).map(q => u(q.x)));
      passes++; if (u(p.x) > line + 1.5) offside++;
    }
    prev = f;
  }
  assert.ok(passes > 60, 'passes: ' + passes);
  assert.ok(keeperOut === 0, 'goleiro fora da área ' + keeperOut + ' vezes');
  assert.ok(longs >= 3 && contested / longs > .6, 'lançamentos disputados pela defesa: ' + contested + '/' + longs);
  assert.ok(offside / passes < .03, 'passes para impedido sem o motor mandar: ' + offside + '/' + passes);
});

// Lances em sequência (como no jogo): cruzamento com chegada de trás, infiltração, defesa, trave, fora, bloqueio,
// contra-ataque, jogada individual, pênalti (inclusive batido pelo goleiro) e tabelinha, em dois ritmos de quadro (1x e 4x).
test('lances em sequência: a bola não se arrasta esperando o finalizador e a defesa não fica parada', t => {
  const real = Math.random; t.after(() => { Math.random = real; });
  for (const step of [1 / 60, .058]) for (const start of [777, 31, 4242]) {
    let seed = start; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const f442 = [[3, 50, 0], [20, 12, .2], [18, 38, .15], [18, 62, .15], [20, 88, .2], [34, 15, .5], [32, 40, .45], [32, 60, .45], [34, 85, .5], [44, 40, .85], [44, 60, .85]];
    const list = []; for (const side of ['home', 'away']) f442.forEach(([bu, bv, f], i) => list.push({ id: side + i, side, keeper: i === 0, f, bu, bv, seed: i * 1.37 + (side === 'away' ? .5 : 0) }));
    const dir = window.BrasfcPitch.create(); dir.sync(list); dir.start('home');
    const m = (a, b) => Math.hypot((a.x - b.x) * 1.05, (a.y - b.y) * .68);
    for (let k = 0; k < 3; k += step) dir.update(step, { running: true, share: .5 });
    const plays = [
      ['cruzamento de cabeça', 'home', 'home10', 'goal', { header: true }, { kind: 'cross', crosser: 'home5', passes: ['home6'] }],
      ['cruzamento, chegada de trás', 'away', 'away2', 'shot_off', {}, { kind: 'cross', crosser: 'away8', passes: ['away7'] }],
      ['cruzamento, defesa do goleiro', 'home', 'home3', 'shot_saved', { header: true }, { kind: 'cross', crosser: 'home8' }],
      ['infiltração de trás', 'away', 'away1', 'goal', {}, { kind: 'through', passes: ['away6'] }],
      ['trave', 'home', 'home10', 'shot_off', { post: true }, { kind: 'build', passes: ['home7'] }],
      ['corte da defesa', 'away', 'away9', 'shot_blocked', {}, { kind: 'build' }],
      ['contra-ataque', 'home', 'home9', 'shot_saved', {}, { kind: 'counter', passes: ['home6'] }],
      ['jogada individual', 'away', 'away10', 'shot_off', {}, { kind: 'solo' }],
      ['pênalti', 'home', 'home10', 'goal', { penalty: true }, null],
      ['pênalti do goleiro', 'away', 'away0', 'goal', { penalty: true }, null],
      ['tabelinha', 'home', 'home9', 'goal', {}, { kind: 'onetwo' }],
    ];
    let tick = 300, lastTaker = null;
    for (const [name, side, shooter, type, extra, build] of plays) {
      tick += 120;
      const def = side === 'home' ? 'away' : 'home';
      let shown = false, revealBall = null;
      const reveal = () => { shown = true; revealBall = { ...dir.ball }; };
      dir.push({ type: 'shot', side, player: shooter, data: { xg: .3, ...extra, ...(build ? { buildup: build } : {}) }, tick, reveal() {} });
      dir.push(type === 'shot_saved' ? { type, side: def, player: def + '0', other: shooter, data: {}, tick, reveal }
        : { type, side, player: type === 'shot_blocked' ? def + '3' : shooter, data: { ...extra }, tick, reveal });
      let slow = 0, wait = 0, gkOut = 0, took = 0, time = 0;
      while (!shown && time < 40) {
        dir.update(step, { running: true, share: .5 }); time += step;
        const b = dir.ball, sh = dir.players.get(shooter), attU = side === 'home' ? b.x : 100 - b.x, f = dir.flight;
        if (f && !f.shot && f.to && attU > 60 && Math.hypot((f.tx - f.fx) * 1.05, (f.ty - f.fy) * .68) / f.dur < 14) slow += step;
        if (!dir.owner && !f && attU > 66 && m(sh, b) > 3 && !extra.penalty) wait += step;
        for (const p of dir.players.values()) if (p.keeper && p.id !== shooter && p.id !== lastTaker) { const u = p.side === 'home' ? p.x : 100 - p.x; if (u > 19 || p.y < 18 || p.y > 82) gkOut += step; }
        if (extra.penalty) took = Math.max(took, side === 'home' ? sh.x : 100 - sh.x);
      }
      const label = name + ' [' + dir.family + '] (passo ' + step.toFixed(3) + ', sorteio ' + start + ')';
      assert.ok(shown, label + ': desfecho mostrado');
      assert.ok(slow < .1, label + ': bola se arrastando por ' + slow.toFixed(2) + ' s');
      assert.ok(wait < .3, label + ': bola parada esperando o finalizador por ' + wait.toFixed(2) + ' s');
      assert.ok(gkOut < .1, label + ': goleiro fora da área por ' + gkOut.toFixed(2) + ' s');
      if (extra.penalty) assert.ok(took > 85, label + ': o cobrador vai até a marca (' + took.toFixed(1) + ')');
      // O desfecho aparece quando acontece: gol já dentro do gol, defesa com a bola no goleiro.
      const u = side === 'home' ? revealBall.x : 100 - revealBall.x;
      if (type === 'goal') assert.ok(u > 100 && Math.abs(revealBall.y - 50) < 5.4, label + ': gol revelado com a bola dentro (' + u.toFixed(1) + ', ' + revealBall.y.toFixed(1) + ')');
      if (type === 'shot_saved') assert.ok(m(dir.players.get(def + '0'), revealBall) < 3, label + ': defesa revelada com a bola no goleiro');
      lastTaker = extra.penalty && shooter.endsWith('0') ? shooter : null;
      for (let k = 0; k < 2; k += step) dir.update(step, { running: true, share: .5 });
    }
  }
});

test('substituição e expulsão: o campo só troca de jogador quando a animação chega nelas', () => {
  const dir = window.BrasfcPitch.create();
  dir.sync(squad()); dir.start('home');
  run(dir, 1);
  const sub = { type: 'sub', side: 'home', player: 'home99', other: 'home9', tick: 900, reveal() {} };
  dir.push({ type: 'foul', side: 'away', player: 'away3', tick: 880, reveal() {} });
  dir.push(sub);
  assert.equal(dir.rosterHold, true, 'segura o elenco enquanto a substituição não aparece');
  run(dir, 20);
  assert.equal(dir.rosterHold, false, 'liberado depois que a substituição foi mostrada');
});

// ---------- Next Generation · Etapa 1: auditoria ----------
test('bola parada: a bola volta pelo ar até o ponto da cobrança (nunca some e reaparece)', t => {
  let seed = 4242; const real = Math.random; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  t.after(() => { Math.random = real; });
  const dir = window.BrasfcPitch.create(); dir.sync(squad()); dir.start('home'); run(dir, 2);
  dir.push({ type: 'corner', side: 'home', player: 'home7', tick: 100, reveal() {} });
  let last = { ...dir.ball }, worst = 0, glided = false;
  for (let k = 0; k < 16; k += 1 / 60) {
    dir.update(1 / 60, { running: true, share: .5 });
    const b = dir.ball; if (dir.gliding) glided = true;
    if (!dir.flight) worst = Math.max(worst, Math.hypot((b.x - last.x) * 1.05, (b.y - last.y) * .68));
    last = { ...b };
  }
  assert.ok(glided, 'reposição animada');
  assert.ok(worst < 2.5, 'bola saltou ' + worst.toFixed(1) + ' m num quadro');
});

test('auditoria com o motor real: sem teleporte, goleiro na área, defesa viva, lançamentos altos e botões separados', () => {
  const { execFileSync } = require('node:child_process');
  const out = JSON.parse(execFileSync(process.execPath, [require('node:path').resolve(__dirname, '../tools/audit-ultrapitch.cjs'), '6', '1,2,4,8', '--json'], { encoding: 'utf8', maxBuffer: 1 << 24 }));
  const r = out.summary;
  assert.equal(r.invalidos, 0);
  assert.equal(r.bolaTeleporte, 0, 'bola teletransportada');
  assert.equal(r.foraDoCampo, 0, 'jogador fora do campo');
  assert.ok(r.goleiroForaDaArea_s < .1, 'goleiro fora da área ' + r.goleiroForaDaArea_s + ' s');
  assert.ok(r.corridaIrreal < .002, 'corrida acima de um arranque real: ' + r.corridaIrreal);
  assert.ok(r.defesaParadaEmCruzamento < .01, 'defesa parada no cruzamento: ' + r.defesaParadaEmCruzamento);
  assert.ok(r.passesLentos < .01, 'passes se arrastando: ' + r.passesLentos);
  assert.ok(r.sobreposicoes < 20 * r.partidas, 'botões empilhados: ' + r.sobreposicoes);
  assert.equal(r.golRevelado_foraDoGol, 0);
  assert.equal(r.desfechosNaoMostrados.split('/')[0], '0', 'finalização sem desfecho na tela');
});

test('Football Intelligence: sem bola cada um tem intenção (apoio, infiltração, cobertura, marcação, linha) e ninguém passa da linha', t => {
  let seed = 7; const real = Math.random; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  t.after(() => { Math.random = real; });
  // 4-4-2 de verdade: goleiro, quatro na última linha, quatro no meio e dois na frente
  const formation = [];
  for (const side of ['home', 'away']) [[0, 50], [.15, 12], [.15, 38], [.15, 62], [.15, 88], [.5, 15], [.5, 40], [.5, 60], [.5, 85], [.85, 40], [.85, 60]].forEach(([f, bv], i) =>
    formation.push({ id: side + i, side, keeper: i === 0, f: i ? f : 0, bu: i ? 8 + f * 38 : 3, bv, seed: i * 1.3 + (side === 'home' ? 0 : .7) }));
  const dir = window.BrasfcPitch.create();
  dir.sync(formation);
  dir.start('home');
  const kinds = new Set();
  let offside = 0, checks = 0;
  for (let i = 0; i < 1200; i++) {
    dir.update(1 / 30, { running: true, share: .5 });
    for (const p of dir.players.values()) { if (p.fi?.kind) kinds.add(p.fi.kind); assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y)); }
    const own = dir.owner && dir.players.get(dir.owner);
    if (own && dir.openPlay && !dir.flight && !dir.offsideOk) {
      const side = own.side, U = x => side === 'home' ? x : 100 - x;
      const last = Math.max(50, U(dir.ball.x), ...[...dir.players.values()].filter(q => q.side !== side && !q.keeper).map(q => U(q.x)));
      for (const q of dir.players.values()) if (q.side === side && q !== own && !q.keeper) { checks++; if (U(q.x) > last + 2.5) offside++; }
    }
  }
  for (const k of ['support', 'cover', 'run', 'track', 'line']) assert.ok(kinds.has(k), 'intenção ' + k + ' (vistas: ' + [...kinds] + ')');
  assert.ok(checks > 100 && offside / checks < .01, 'impedimento falso ' + offside + '/' + checks);
});

// ---------- Next Generation · Etapa 6: Football Motion ----------
test('Football Motion: todas as famílias de finalização aparecem, com o desfecho do motor e sem bola esperando', t => {
  const real = Math.random; t.after(() => { Math.random = real; });
  const F = window.BrasfcPitch.FAMILIES;
  assert.ok(F.finish.length + F.link.length >= 25, 'pelo menos 25 famílias de jogada');
  const f442 = [[3, 50, 0], [20, 12, .2], [18, 38, .15], [18, 62, .15], [20, 88, .2], [34, 15, .5], [32, 40, .45], [32, 60, .45], [34, 85, .5], [44, 40, .85], [44, 60, .85]];
  const m = (a, b) => Math.hypot((a.x - b.x) * 1.05, (a.y - b.y) * .68);
  const seen = new Set();
  const builds = [
    ['home10', { header: true }, { kind: 'cross', crosser: 'home5', passes: ['home6'] }],
    ['home9', {}, { kind: 'cross', crosser: 'home1', passes: ['home6'], at: [84, 45] }],
    ['home9', {}, { kind: 'counter', passes: ['home6'] }],
    ['home10', {}, { kind: 'solo' }],
    ['home9', {}, { kind: 'onetwo' }, 'home6'],
    ['home10', {}, { kind: 'through', passes: ['home7'] }, 'home8'],
    ['home9', {}, { kind: 'tiki', passes: ['home6', 'home7'] }],
    ['home7', {}, { kind: 'build', passes: ['home6'], at: [76, 50] }, 'home10'],
    ['home10', {}, { kind: 'build', passes: ['home2', 'home6'] }, 'home7'],
    ['home10', {}, { kind: 'build', passes: ['home6'] }],
  ];
  let seed = 99, tick = 200;
  Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let round = 0; round < 14 && seen.size < F.finish.length; round++) {
    const list = []; for (const side of ['home', 'away']) f442.forEach(([bu, bv, f], i) => list.push({ id: side + i, side, keeper: i === 0, f, bu, bv, seed: i * 1.37 + (side === 'away' ? .5 : 0) }));
    const dir = window.BrasfcPitch.create(); dir.sync(list); dir.start('home');
    for (let k = 0; k < 3; k += 1 / 30) dir.update(1 / 30, { running: true, share: .5 });
    for (const [shooter, extra, build, assist] of builds) {
      tick += 120;
      let shown = false, wait = 0, time = 0;
      const type = round % 2 ? 'shot_off' : 'goal';
      dir.push({ type: 'shot', side: 'home', player: shooter, other: assist, data: { xg: .3, ...extra, buildup: build }, tick, reveal() {} });
      dir.push({ type, side: 'home', player: shooter, other: assist, data: { ...extra }, tick, reveal() { shown = true; } });
      while (!shown && time < 40) {
        dir.update(1 / 30, { running: true, share: .5 }); time += 1 / 30;
        const b = dir.ball;
        if (!dir.owner && !dir.flight && b.x > 66 && b.x < 99 && m(dir.players.get(shooter), b) > 3) wait += 1 / 30;
      }
      const label = build.kind + '/' + dir.family + ' (rodada ' + round + ')';
      assert.ok(shown, label + ': desfecho mostrado');
      assert.ok(wait < .35, label + ': bola parada esperando o finalizador por ' + wait.toFixed(2) + ' s');
      assert.ok(F.finish.includes(dir.family), label + ': família conhecida');
      seen.add(dir.family);
      for (let k = 0; k < 2; k += 1 / 30) dir.update(1 / 30, { running: true, share: .5 });
    }
  }
  const missing = F.finish.filter(f => !seen.has(f));
  assert.deepEqual(missing, [], 'famílias que nunca apareceram: ' + missing.join(', '));
});

test('Football Motion: jogadas de ligação variadas no jogo corrido', t => {
  const real = Math.random; t.after(() => { Math.random = real; });
  let seed = 7; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const f433 = [[3, 50, 0], [20, 12, .2], [18, 38, .15], [18, 62, .15], [20, 88, .2], [32, 30, .45], [30, 50, .4], [32, 70, .45], [44, 14, .8], [46, 50, .9], [44, 86, .8]];
  const list = []; for (const side of ['home', 'away']) f433.forEach(([bu, bv, f], i) => list.push({ id: side + i, side, keeper: i === 0, f, bu, bv, seed: i * 1.37 + (side === 'away' ? .5 : 0) }));
  const dir = window.BrasfcPitch.create(); dir.sync(list);
  dir.tactics({ home: { passe: 1, abordagem: 1, corredor: 3, amplitude: 4 }, away: { passe: 3, construcao: 3, aoRecuperar: 'contra-ataque' } });
  dir.start('home');
  for (let k = 0; k < 600; k += 1 / 30) dir.update(1 / 30, { running: true, share: .5 });
  const link = window.BrasfcPitch.FAMILIES.link.filter(f => dir.plays?.[f]);
  assert.ok(link.length >= 7, 'ligações vistas: ' + link.join(', '));
});

// ---------- Next Generation · Etapa 7: Ultra Celebration ----------
test('Ultra Celebration: comemorações variadas, reação de quem sofreu e volta olímpica do campeão', t => {
  const real = Math.random; t.after(() => { Math.random = real; });
  let seed = 321; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const dir = window.BrasfcPitch.create(); dir.sync(squad()); dir.start('home');
  run(dir, 3);
  const styles = new Set(), reactions = new Set();
  let tick = 200;
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 'away' : 'home', def = side === 'home' ? 'away' : 'home';
    tick += 200;
    dir.push({ type: 'shot', side, player: side + '9', other: side + '7', data: { xg: .4 }, tick, reveal() {} });
    dir.push({ type: 'goal', side, player: side + '9', other: side + '7', data: { assist: side + '7' }, tick, reveal() {} });
    for (let k = 0; k < 40 && !(dir.celebration && dir.celebration.t > (dir.t - 1) && dir.party); k += .05) dir.update(.05, { running: true, share: .5 });
    if (dir.celebration) styles.add(dir.celebration.style);
    for (let k = 0; k < 1.5; k += .05) { dir.update(.05, { running: true, share: .5 }); for (const p of dir.players.values()) if (p.side === def && p.pose) reactions.add(p.pose); }
    run(dir, 12);
  }
  assert.ok(styles.size >= 10, 'estilos de comemoração vistos: ' + [...styles].join(', '));
  for (const r of ['down', 'head', 'sad']) assert.ok(reactions.has(r), 'reação de quem sofreu: ' + r + ' (' + [...reactions].join(', ') + ')');
  // Final: o campeão ergue a taça no meio e dá a volta olímpica; o vice fica no gramado.
  dir.finale({ champion: 'home' });
  dir.push({ type: 'full_time', side: null, tick: tick + 400, reveal() {} });
  let trophy = null, lap = 0, sitting = 0;
  for (let k = 0; k < 40; k += .05) {
    dir.update(.05, { running: true, share: .5 });
    if (dir.trophy) trophy = dir.trophy;
    const cap = trophy && dir.players.get(trophy);
    if (cap && cap.pose === 'trophy' && (Math.abs(cap.x - 50) > 30 || Math.abs(cap.y - 50) > 30)) lap++;
    if ([...dir.players.values()].some(p => p.side === 'away' && (p.pose === 'down' || p.pose === 'sad'))) sitting++;
  }
  assert.ok(trophy, 'alguém ergue a taça');
  assert.ok(lap > 20, 'volta olímpica perto da torcida: ' + lap);
  assert.ok(sitting > 20, 'vice cabisbaixo no gramado');
});

test('relógio 2.5D distribui 1x, 2x, 4x e 8x sem perder velocidade quando há orçamento', () => {
  const { tickCredit } = window.BrasfcPitch;
  for (const hz of [30, 60, 90, 120, 144, 165, 240, 500]) for (const speed of [1, 2, 4, 8]) {
    let credit = 0, ticks = 0;
    for (let frame = 0; frame < hz * 10; frame++) {
      credit = tickCredit(credit, 1000 / hz, speed);
      const n = Math.min(12, Math.floor(credit));
      credit -= n; ticks += n;
    }
    assert.ok(Math.abs(ticks - 360 * speed) <= 1, hz + 'Hz, ' + speed + 'x: ' + ticks);
  }
});
test('8x não recupera uma pausa longa com rajada de cálculos nem salto visual', () => {
  const { tickCredit, visualDelta, visualPressure } = window.BrasfcPitch;
  assert.ok(tickCredit(0, 10000, 8) <= 15);
  assert.ok(tickCredit(9999, 10000, 8) <= 35);
  assert.equal(visualDelta(1000, 32), .12);
  assert.equal(visualDelta(-50, 8), 0);
  assert.ok(visualDelta(1000 / 60, 8) <= .101);
  assert.equal(visualPressure(0, 0), 1);
  assert.ok(visualPressure(120, 10) < 1);
  assert.ok(visualPressure(400, 50) >= .12);
});

test('ponto de finalização do motor mantém gol dentro ou fora da área para os dois lados', t => {
  const inside = (x,y) => x >= 100-16.5/105*100 && Math.abs(y-50)<=40.3/68*50;
  let seed=41; const real=Math.random; Math.random=()=> (seed=seed*16807%2147483647)/2147483647;
  t.after(()=>{Math.random=real;});
  for(const side of ['home','away']) for(const [u,v] of [[89,48],[91,70],[74,50],[91,10]]) {
    const dir=window.BrasfcPitch.create(); dir.sync(squad()); dir.start(side);
    run(dir,5);
    const at=side==='home'?[u,v]:[100-u,100-v];
    dir.push({type:'shot',side,player:side+'9',tick:500,data:{xg:.12,buildup:{kind:'build',passes:[],at}}});
    dir.push({type:'goal',side,player:side+'9',tick:500});
    let found=null;
    for(let i=0;i<2400;i++) {
      dir.update(1/60,{});
      if(dir.flight?.shot) { const {fx,fy}=dir.flight; found=side==='home'?[fx,fy]:[100-fx,100-fy]; break; }
    }
    assert.ok(found,side+' finalizou');
    assert.equal(inside(...found),inside(u,v),side+' '+u+','+v+' => '+found);
  }
});
