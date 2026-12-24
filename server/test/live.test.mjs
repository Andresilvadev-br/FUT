// Ultra Pitch Online: a rodada ao vivo do servidor (relógio, decisões no tick certo, intervalo, pausas, votação de
// velocidade) e a garantia que sustenta tudo: quem refaz a rodada com o mesmo registro chega ao mesmo estado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { V2test as V2 } from './helpers.mjs';
import { LiveRound, LEAD, PAUSES_PER_COACH, speedOf, cleanChange } from '../src/live.js';

const fresh = () => {
  const game = V2.prepareState(JSON.parse(JSON.stringify(V2.createCareer(V2.defaultCatalog(), ['BRA'], [{ name: 'Ana', clubId: 'bra-1-1' }, { name: 'Beto', clubId: 'bra-1-2' }], 'semente-ao-vivo', { maxCoaches: 5 }))));
  return JSON.stringify(game);
};
const open = text => {
  const game = V2.prepareState(JSON.parse(text));
  let out = null;
  for (let i = 0; i <= game.coaches.length && !out?.round; i++) out = V2.submitTurn(game, { live: true });
  return { game, round: out.round };
};
// Rodada em que os dois treinadores jogam (avança semanas sem jogo de humano até achar uma).
function roundWithHumans() {
  let text = fresh();
  for (let guard = 0; guard < 20; guard++) {
    const { game, round } = open(text);
    if (round.entries.some(e => e.match)) return text;
    V2.finishRound(game, round);
    text = JSON.stringify(game);
  }
  throw Error('sem rodada com humanos');
}
const replay = (text, decisions) => {
  const { game, round } = open(text);
  round.entries.forEach((e, i) => {
    if (!e.match) return;
    for (const d of decisions.filter(x => x.entry === i).sort((x, y) => x.tick - y.tick || x.seq - y.seq)) {
      while (!e.match.finished && e.match.tick < d.tick) e.match.step();
      if (!e.match.finished && e.match.tick === d.tick) try { V2.liveDecide(e.match, d.side, structuredClone(d.change)); } catch { /* igual ao servidor */ }
    }
  });
  V2.finishRound(game, round);
  return JSON.stringify(game);
};

test('velocidade: a mais votada vence; empate fica com a mais lenta; mudanças estranhas são recusadas', () => {
  assert.equal(speedOf([8, 8, 2]), 8);
  assert.equal(speedOf([8, 2]), 2);
  assert.equal(speedOf([]), 1);
  assert.equal(cleanChange({ sub: { out: 'a', in: 'b' } }).sub.in, 'b');
  assert.equal(cleanChange({ sub: { out: 'a', in: 'b' }, mentality: 'ofensiva' }), null, 'uma mudança por vez');
  assert.equal(cleanChange({ hack: 1 }), null);
  assert.equal(cleanChange({ mentality: 'Inexistente' }), null);
  assert.equal(cleanChange({ instructions: { pressao: 'x' } }), null);
});

test('rodada ao vivo: decisões no tick marcado, intervalo coletivo, pausas e votos; o replay chega ao mesmo estado', () => {
  const text = roundWithHumans();
  const { game, round } = open(text);
  const live = new LiveRound({ game, round, startedAt: 0, participants: [] });
  live.participants = [0, 1].filter(i => live.matchesOf(i).length);
  assert.ok(live.participants.length >= 1);
  const coach = live.participants[0], entry = live.matchesOf(coach)[0], side = live.sideOf(coach, entry)[0];
  const other = side === 'home' ? 'away' : 'home';
  const here = new Set([0, 1]);
  let now = 1000;
  live.last = now;
  const run = (ms = 1000) => { now += ms; live.tick(now, here); };

  // Só o próprio time; só quem joga vota e pausa.
  assert.throws(() => live.decide(coach, { entry, side: other, change: { mentality: 'ofensiva' } }), /seu time/);
  assert.throws(() => live.vote(coach, 3), /inválida/);
  live.vote(coach, 2);
  run(); run();
  assert.equal(live.speed(here), live.participants.length === 1 ? 2 : 1, 'empate (2x contra 1x) fica com a mais lenta');

  // Substituição com bola rolando: marcada para horizonte + LEAD, aplicada lá.
  const match = round.entries[entry].match;
  const squad = V2.liveSquad(match, side);
  const out = squad.onPitch.find(p => p.slotPos !== 'GOL'), inn = squad.bench[0];
  const before = live.horizon;
  const d1 = live.decide(coach, { entry, side, change: { sub: { out: out.id, in: inn.id } } });
  assert.equal(d1.tick, Math.max(match.tick, before) + LEAD);
  assert.ok(match.tick < d1.tick, 'ainda não aplicada');

  // Pausa: congela o relógio; limite por treinador.
  live.pauseBy(coach, now);
  const frozen = live.horizon;
  run(); run();
  assert.equal(live.horizon, frozen, 'pausado não anda');
  assert.throws(() => live.resumeBy(coach === 0 ? 1 : 0), /quem pausou/);
  live.resumeBy(coach);
  for (let i = 1; i < PAUSES_PER_COACH; i++) { live.pauseBy(coach, now); live.resumeBy(coach); }
  assert.throws(() => live.pauseBy(coach, now), /já usou/);

  // Até o intervalo: todos os jogos em andamento param nele e o servidor abre o intervalo coletivo.
  let guard = 0;
  while (!live.brk && !live.done && guard++ < 400) run();
  assert.ok(live.brk, 'intervalo aberto');
  assert.equal(match.phase, 'half_time');
  const atBreak = live.horizon;
  run(); run();
  assert.equal(live.horizon, atBreak, 'no intervalo o relógio para');
  // A substituição marcada antes já valeu (o tick dela passou antes do intervalo) ou espera o 2º tempo.
  // Decisão no intervalo vale na hora (mesmo tick em todos os aparelhos).
  const d2 = live.decide(coach, { entry, side, change: { mentality: 'ofensiva' } });
  assert.equal(d2.tick, match.tick);
  for (const i of live.brk.coaches) live.breakReady(i);
  run();
  assert.equal(live.brk, null, 'todos prontos: segundo tempo');

  // Gravação no meio do segundo tempo e "reinício do servidor": a rodada refeita do registro continua igual.
  for (let i = 0; i < 10; i++) run();
  const saved = live.record();
  const again = open(text);
  const recovered = new LiveRound({ game: again.game, round: again.round, ...saved });
  recovered.last = now;
  const rm = again.round.entries[entry].match;
  assert.equal(rm.tick, match.tick, 'recuperada no mesmo tick');
  assert.equal(JSON.stringify(V2.liveView(rm)), JSON.stringify(V2.liveView(match)), 'mesmo jogo no mesmo ponto');
  const d3 = live.decide(coach, { entry, side, change: { style: Object.keys(V2.humanStyles)[0] } });
  recovered.decisions.push(d3); (recovered.queues[entry] ||= []).push(d3); recovered.seq = d3.seq;

  guard = 0;
  while (!live.done && guard++ < 2000) { run(); recovered.tick(now, here); }
  assert.ok(live.done, 'rodada terminou');
  while (!recovered.done && guard++ < 4000) { now += 1000; recovered.tick(now, here); }
  V2.finishRound(game, round);
  V2.finishRound(again.game, again.round);
  const final = JSON.stringify(game);
  assert.equal(JSON.stringify(again.game), final, 'servidor reiniciado chega ao mesmo estado');
  assert.equal(replay(text, live.decisions), final, 'o aparelho refaz a rodada com o registro e chega ao mesmo estado');
  assert.notEqual(replay(text, []), final, 'as decisões mudaram o jogo');
});

test('auxiliar assume ao perder presença e devolve o comando ao voltar', () => {
  const { game, round } = open(roundWithHumans());
  const live = new LiveRound({ game, round, startedAt:0, participants:[] });
  live.participants = [0,1].filter(i=>live.matchesOf(i).length);
  const coach = live.participants[0], entry = live.matchesOf(coach)[0], side = live.sideOf(coach, entry)[0];
  const match = round.entries[entry].match;
  live.watching = new Set(live.participants);
  V2.liveDecide(match,side,{assistant:false});
  const elsewhere = new Set(live.participants.filter(i=>i!==coach));
  const decisions = live.updatePresence(elsewhere);
  assert.ok(decisions.some(d=>d.entry===entry && d.side===side && d.change.assistant===true));
  assert.equal(live.updatePresence(elsewhere).length,0);
  const returned = live.updatePresence(new Set(live.participants));
  assert.ok(returned.some(d=>d.entry===entry && d.side===side && d.change.assistant===false));
});

test('tempos fixos de 10, 20, 30 e 45s, acréscimos ao vivo, intervalo de 15s e retomada sem espectadores', () => {
  const text = roundWithHumans();
  for (const half of [10,20,30,45]) {
    const {game,round}=open(text);
    const start=1000, here=new Set();
    const live=new LiveRound({game,round,startedAt:start,halfSeconds:half,participants:[0,1],last:start});
    live.tick(start+half*1000-1,here);
    assert.equal(live.brk,null, 'ainda no primeiro tempo');
    live.tick(start+half*1000,here);
    assert.equal(live.brk,null, 'acréscimos: o primeiro tempo continua depois do tempo regulamentar');
    let now=start+half*1000;
    while (!live.brk) { now+=50; live.tick(now,here); }
    // O intervalo começa quando o jogo de maior acréscimo chega nele, no mesmo ritmo do tempo regulamentar.
    const added=Math.max(...live.live().map(([,e])=>e.match.tick))-2700;
    const expected=start+half*1000+added*half*1000/2700;
    assert.ok(Math.abs(live.brk.until-15000-expected)<=half*1000*31/2700+60, 'intervalo no fim dos acréscimos');
    const brkAt=live.brk.until-15000;
    const again=open(text);
    const recovered=new LiveRound({game:again.game,round:again.round,...live.record()});
    recovered.tick(brkAt+14999,here);
    assert.ok(recovered.brk,'intervalo não acaba antes de 15s');
    recovered.tick(brkAt+15000+half*1000+60000,here);
    assert.equal(recovered.done,true,'quadro recuperado fecha a partida sem assistir');
    assert.throws(()=>live.vote(0,8),/configurações/);
    V2.finishRound(again.game,again.round);
    assert.equal(JSON.stringify(again.game),replay(text,recovered.decisions),'resultado oficial idêntico');
  }
});

test('intervalo: com todos os treinadores prontos o segundo tempo começa na hora', () => {
  const text = roundWithHumans();
  const {game,round}=open(text);
  const here=new Set([0,1]);
  const live=new LiveRound({game,round,startedAt:0,halfSeconds:30,participants:[0,1],last:0});
  let now=0; while (!live.brk) { now+=250; live.tick(now,here); }
  for (const i of live.brk.coaches) live.breakReady(i);
  now+=250; live.tick(now,here);
  assert.equal(live.brk,null,'segundo tempo sem esperar os 15 s');
  assert.ok(live.live().every(([,e])=>e.match.phase==='second_half'));
});

test('pausas: no máximo 3 por rodada somando todos os treinadores', () => {
  const text = roundWithHumans();
  const {game,round}=open(text);
  const here=new Set([0,1]);
  const live=new LiveRound({game,round,startedAt:0,halfSeconds:30,participants:[0,1],last:0});
  live.pauseBy(0,0); live.resumeBy(0); live.pauseBy(0,0); live.resumeBy(0);
  live.pauseBy(1,0); live.resumeBy(1);
  assert.throws(()=>live.pauseBy(1,0),/3 pausas/);
  void here;
});

test('trocas confirmadas juntas usam uma parada só; sem paradas, o servidor recusa e avisa', () => {
  const text = roundWithHumans();
  const {game,round}=open(text);
  const here=new Set([0,1]);
  const live=new LiveRound({game,round,startedAt:0,halfSeconds:30,participants:[],last:0});
  live.participants=[0,1].filter(i=>live.matchesOf(i).length);
  const coach=live.participants[0], entry=live.matchesOf(coach)[0], side=live.sideOf(coach,entry)[0], match=round.entries[entry].match;
  let now=0; const run=ms=>{ const end=now+ms; while (now<end) { now+=50; live.tick(now,here); } };
  run(2000);
  const squad=V2.liveSquad(match,side), outs=squad.onPitch.filter(p=>p.slotPos!=='GOL').map(p=>p.id), bench=squad.bench.map(p=>p.id);
  const ds=live.decide(coach,{entry,side,change:{subs:[{out:outs[0],in:bench[0]},{out:outs[1],in:bench[1]}]}});
  assert.equal(ds.length,2); assert.equal(ds[0].tick,ds[1].tick,'mesmo tick');
  run(3000);
  assert.equal(match.teams[side].windows.length,1,'duas trocas, uma parada');
  // Mais duas paradas (uma troca cada, longe uma da outra): a quarta parada é recusada na hora.
  live.decide(coach,{entry,side,change:{sub:{out:outs[2],in:bench[2]}}}); run(3000);
  live.decide(coach,{entry,side,change:{sub:{out:outs[3],in:bench[3]}}}); run(3000);
  assert.equal(match.teams[side].windows.length,3);
  assert.throws(()=>live.decide(coach,{entry,side,change:{sub:{out:outs[4],in:bench[4]}}}),/paradas/);
  while (!live.done) { now+=250; live.tick(now,here); }
  V2.finishRound(game,round);
  assert.equal(replay(text,live.decisions),JSON.stringify(game),'o replay continua idêntico');
});

test('parada médica: lesão no time de quem assiste para o jogo; sem troca, o servidor põe o reserva', () => {
  // Procura uma rodada com lesão num time de treinador.
  let text = roundWithHumans(), found = null;
  for (let tries = 0; tries < 12 && !found; tries++) {
    const {game,round}=open(text);
    const here=new Set([0,1]);
    const live=new LiveRound({game,round,startedAt:0,halfSeconds:30,participants:[],last:0});
    live.participants=[0,1].filter(i=>live.matchesOf(i).length);
    // Treinadores que desligaram o auxiliar de trocas (com ele ligado, a CPU já tira o lesionado).
    const off=[];
    for (const c of live.participants) for (const entry of live.matchesOf(c)) for (const side of live.sideOf(c,entry)) {
      V2.liveDecide(round.entries[entry].match,side,{assistant:false}); off.push({entry,side,change:{assistant:false},tick:0});
    }
    live.initial(off);
    let now=0, stop=null;
    while (!live.done && now < 400000) {
      now+=250; live.tick(now,here);
      if (live.pause?.medical && !stop) stop={ ...live.pause.medical, at: now, until: live.pause.until };
    }
    if (stop) found={ stop, live, game, round, text };
    else { V2.finishRound(game,round); text=JSON.stringify(game); }
  }
  assert.ok(found,'houve lesão num time de treinador');
  const { stop, live, game, round } = found;
  assert.equal(stop.until-stop.at+250 >= 20000-250, true, 'parada de até 20 s');
  const match=round.entries[stop.entry].match;
  const out=match.events.find(e=>e.type==='sub'&&e.other===stop.player&&e.side===stop.side);
  assert.ok(out,'o lesionado saiu');
  assert.ok(live.decisions.some(d=>d.by===-1&&d.change.sub?.out===stop.player),'troca feita pelo servidor');
  V2.finishRound(game,round);
  assert.equal(replay(found.text,live.decisions),JSON.stringify(game),'o replay continua idêntico');
});
