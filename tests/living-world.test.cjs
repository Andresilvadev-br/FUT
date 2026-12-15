'use strict';
// Living World: 15 entornos e a simulação do dia de jogo (estacionamento, trânsito, pedestres e filas).
const assert = require('node:assert/strict');
const test = require('node:test');
const LW = require('../src/living-world.js');

test('Living World: 15 entornos com ficha completa, escolhidos pelo clube e pelo tamanho do estádio', () => {
  assert.equal(LW.SURROUNDINGS.length, 15);
  for (const name of LW.SURROUNDINGS) {
    const sp = LW.spec(name);
    assert.ok(sp.label && sp.tall >= 0 && sp.tall <= 1 && sp.density > 0 && LW.ROOFS[sp.roofs], name);
  }
  const seen = new Set();
  for (let i = 0; i < 300; i++) seen.add(LW.pick([8000, 30000, 70000][i % 3], LW.hash('clube' + i)));
  assert.ok(seen.size >= 12, 'variedade de entornos: ' + seen.size);
  assert.equal(LW.pick(30000, 123), LW.pick(30000, 123));
});

function run({ acc, seed, k = .8, plaza = 30 + acc * 4, outer = 28, occupancy = .85 }) {
  const lay = LW.layout({ plaza, outer, k, acc });
  const sim = LW.createSim({ layout: lay, seed, occupancy, capacity: 40000, home: '#c4161c', away: '#2f6fd6' });
  const out = { minGap: Infinity, inside: 0, parked: [], maxWait: 0, entered: 0, positions: [] };
  for (let t = 0; t < 30 * 150; t++) { // 2,5 min de dia de jogo: chegada, partida, apito final e saída
    const ended = t > 1800;
    sim.update(1 / 30, { minute: t < 300 ? -1 : Math.min(95, (t - 300) / 30), ended, leaving: ended ? Math.min(1, (t - 1800) / 600) : 0 });
    for (let i = 0; i < sim.cars.length; i++) {
      out.maxWait = Math.max(out.maxWait, sim.cars[i].wait);
      for (let j = i + 1; j < sim.cars.length; j++) out.minGap = Math.min(out.minGap, Math.hypot(sim.cars[i].x - sim.cars[j].x, sim.cars[i].y - sim.cars[j].y));
    }
    for (const w of sim.walkers) if (LW.insideStadium(lay, w.x, w.y)) out.inside++;
    if (t % 300 === 0) out.parked.push(sim.parked());
    if (t === 900) out.positions = sim.cars.map(c => [c.x.toFixed(3), c.y.toFixed(3)]).join(';');
  }
  out.entered = sim.entered;
  return out;
}

test('Living World: carros sem colisão nem travamento, pedestres fora do estádio, fila anda e o pátio enche e esvazia', () => {
  for (const acc of [1, 2, 3]) for (const seed of [3, 8, 21]) {
    const r = run({ acc, seed });
    assert.ok(r.minGap > 1.5, 'carros encostados (acc ' + acc + ', semente ' + seed + '): ' + r.minGap.toFixed(2));
    assert.ok(r.maxWait < 60, 'carro travado ' + r.maxWait.toFixed(1) + ' s');
    assert.equal(r.inside, 0, 'pedestre dentro do estádio');
    assert.ok(r.entered > 40, 'gente passou pelos portões: ' + r.entered);
    const peak = Math.max(...r.parked);
    assert.ok(peak > r.parked[0], 'o estacionamento enche com quem chega');
    assert.ok(r.parked.at(-1) < peak - 10, 'e esvazia depois do apito final');
  }
});

test('Living World: determinístico (mesma partida, mesmo dia de jogo)', () => {
  assert.equal(run({ acc: 2, seed: 5 }).positions, run({ acc: 2, seed: 5 }).positions);
});

test('Living World: sem acesso não há estacionamento; com nível 3 há metrô com parada na estação', () => {
  assert.equal(LW.layout({ plaza: 31, outer: 28, k: 1, acc: 0 }).lots.length, 0);
  const lay = LW.layout({ plaza: 43, outer: 28, k: 1, acc: 3 });
  assert.ok(lay.metro);
  const sim = LW.createSim({ layout: lay, seed: 2, occupancy: .7 });
  let stopped = false;
  for (let t = 0; t < 30 * 50; t++) { sim.update(1 / 30, { minute: 0 }); if (sim.trains.some(tr => tr.wait > 0 && Math.abs(tr.y - lay.metro.stop) < .01)) stopped = true; }
  assert.ok(stopped, 'o trem para na estação');
});
