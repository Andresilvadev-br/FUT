'use strict';
// Auditoria do Ultra Pitch 2D com o motor real: joga partidas completas da carreira (motor completo), manda cada lance
// para o diretor da animação (src/pitch2d.js) no mesmo ritmo da tela ao vivo e mede o que não pode acontecer:
// teleporte, jogador fora do campo, goleiro longe da área, defesa parada durante cruzamentos e lançamentos, bola
// se arrastando ou deslizando sozinha, jogadores sobrepostos, valores inválidos e lances que nunca aparecem.
// Uso: node tools/audit-ultrapitch.cjs [partidas=6] [velocidades=1,2,4,8] [--json]
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const root = resolve(__dirname, '..');
globalThis.window = globalThis;
require(root + '/src/engine.js');
require(root + '/src/pitch2d.js');

// Mesma construção de jogada que a tela ao vivo manda para o diretor (copiada do app para não divergir).
const app = readFileSync(root + '/src/app.js', 'utf8');
const grab = name => { const at = app.indexOf('  function ' + name + '('); let depth = 0, i = app.indexOf('{', at); for (; i < app.length; i++) { if (app[i] === '{') depth++; else if (app[i] === '}' && --depth === 0) break; } return app.slice(at, i + 1); };
const RESTARTS = new Set(['kickoff', 'goal_kick', 'free_kick', 'throw_in', 'corner', 'goal', 'half_time', 'second_half', 'foul', 'offside']);
const buildupOf = new Function('RESTARTS', grab('buildupOf') + '; return buildupOf;')(RESTARTS);
const postOf = new Function(grab('postOf') + '; return postOf;')();

const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const GAMES = Number(args[0] || 6), SPEEDS = String(args[1] || '1,2,4,8').split(',').map(Number);
const JSON_OUT = process.argv.includes('--json');
const MX = 1.05, MY = .68, FPS = 60, DT = 1 / FPS, TICKS_PER_SEC = 90;
const meters = (a, b) => Math.hypot((a.x - b.x) * MX, (a.y - b.y) * MY);

function seeded(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
function squadOf(match, side) {
  return V2.liveSquad(match, side).onPitch.map(item => {
    const keeper = item.slotPos === 'GOL', f = keeper ? 0 : Math.max(.08, Math.min(1, (100 - item.y) / 90));
    return { id: item.id, side, keeper, f, bu: keeper ? 3 : 8 + f * 38, bv: 10 + Math.max(0, Math.min(100, item.x)) * .8, seed: (String(item.id).split('').reduce((h, c) => h * 31 + c.charCodeAt(0) | 0, 7) >>> 0) % 628 / 100,
      ath: window.BrasfcPitch.athFrom?.(item.player.attributes, { foot: ['D', 'E', 'D', 'A'][item.id.length % 4] }), cond: item.condition };
  });
}

function playMatch(entry, speed, report) {
  const match = entry.match, dir = window.BrasfcPitch.create();
  const roster = () => { const list = [...squadOf(match, 'home'), ...squadOf(match, 'away')]; dir.sync(list); };
  const planOf = side => match.teams[side].instructions;
  dir.tactics({ home: planOf('home'), away: planOf('away') });
  roster(); if (process.env.AUD_ENTRANCE) dir.context?.({ big: true, label: 'Final' }); dir.start('home', { entrance: Boolean(process.env.AUD_ENTRANCE) }); dir.snap();
  dir.replays = speed <= 4; dir.replayMode = speed <= 2 ? 'full' : 'short';
  let tick = 0, pushed = 0, scale = 1, frames = 0;
  const prev = new Map(), near = new Map();
  let flight = null, flightStart = null;
  const outcomes = [], revealed = new Set();
  const M = report.metrics;
  while (frames < FPS * 60 * 30) {
    frames++;
    // Motor: anda no ritmo da velocidade, mas espera a animação quando ela fica mais de 2 minutos atrás.
    const at = dir.lagTick;
    if (!match.finished && !(at != null && match.tick - at > 120)) {
      tick += TICKS_PER_SEC * speed * DT;
      while (!match.finished && match.tick < tick) match.step();
    }
    for (; pushed < match.events.length; pushed++) {
      const event = match.events[pushed];
      if (event.type === 'sub' || event.type === 'red') { /* elenco troca quando a animação chega */ }
      const info = { ...(event.data || {}), ...(event.visual || {}) };
      if (event.type === 'shot_saved' && !info.save) info.save = 'hold';
      if (event.type === 'shot' && !info.penalty) { try { info.buildup = buildupOf(match, event); } catch { /* o diretor monta */ } }
      if (event.type === 'shot_off') { const i = match.events.lastIndexOf(event), shot = match.events[i - 1]?.type === 'shot' ? match.events[i - 1] : null; info.post = postOf(event, i, { ...(shot?.data || {}), ...info }); }
      const key = pushed, type = event.type;
      if (['goal', 'shot_saved', 'shot_off', 'shot_blocked', 'goal_disallowed'].includes(type)) outcomes.push(key);
      dir.push({ type, side: event.side, player: event.player, other: event.other, data: info, tick: event.tick ?? match.tick, reveal() {
        revealed.add(key);
        if (type === 'sub' || type === 'red') roster();
        // AUD_SHOOT=1: força uma disputa de pênaltis no apito final (as partidas de liga da auditoria nunca vão aos pênaltis).
        if (process.env.AUD_SHOOT && type === 'full_time') {
          const takers = side => match.onPitch(side).filter(st => !st.sentOff).map(st => st.id);
          const h = takers('home'), a = takers('away'), kicks = [];
          for (let i = 0; i < 6; i++) { kicks.push({ side: 'home', player: h[(i + 1) % h.length], scored: i !== 2 }); kicks.push({ side: 'away', player: a[(i + 1) % a.length], scored: i !== 1 && i !== 5 }); }
          dir.shootout?.({ kicks, winner: 'home' });
        }
        if (type === 'goal') { const u = event.side === 'home' ? dir.ball.x : 100 - dir.ball.x; if (!(u > 99 && Math.abs(dir.ball.y - 50) < 6)) M.goalOutside++; }
      } });
    }
    const behind = dir.paceTick ?? dir.lagTick, lag = behind == null ? 0 : Math.max(0, match.tick - behind);
    const target = Math.pow(speed, .9) * Math.min(4, 1 + Math.max(0, dir.backlog - 1) * .35 + Math.max(0, lag - 50) / 80) * (match.finished && !dir.ended ? 2.5 : 1);
    scale += (target - scale) * Math.min(1, DT * 2.6);
    const step = DT * scale;
    if (frames % 60 === 0) { const map = new Map(); for (const side of ['home', 'away']) for (const st of match.onPitch(side)) map.set(st.id, st.condition); dir.energy?.(map); if (process.env.AUD_COND && frames % 1200 === 0) console.log('cond', V2.eventClock(match, dir.lagTick ?? match.tick).minute, Math.min(...map.values()).toFixed(0), (([...map.values()].reduce((a, b) => a + b, 0)) / map.size).toFixed(0)); dir.context?.({ minute: V2.eventClock(match, dir.lagTick ?? match.tick).minute, weather: entry.weather || 'limpo', time: 'tarde', hot: !entry.weather, period: match.period || 1, added: match.added || [0, 0] }); }
    const movingBefore = Boolean(dir.flight || dir.gliding || dir.owner);
    dir.update(step, { running: !dir.ended, share: .5 });
    if (dir.replay) { prev.clear(); continue; } // replay: quadro gravado, não é jogo
    const live = !dir.intro && !dir.ended;
    // ---- medições ----
    const ball = dir.ball;
    if (![ball.x, ball.y, ball.z].every(Number.isFinite)) M.nan++;
    const f = dir.flight;
    if (f !== flight) {
      if (flight && flightStart && flight.to && flight.dur > .55) {
        // Defesa durante cruzamento/lançamento: quem defende tem de se mexer enquanto a bola viaja.
        const defSide = dir.players.get(flight.to)?.side === 'home' ? 'away' : 'home';
        const attU = defSide === 'away' ? flight.tx : 100 - flight.tx;
        if (attU > 62) {
          let frozen = 0;
          for (const p of dir.players.values()) if (p.side === defSide && !p.keeper) {
            const s = flightStart.get(p.id); if (!s) continue;
            M.defChecks++; if (meters(s, p) < .25) { M.defFrozen++; frozen++; }
          }
          if (process.env.AUD_FROZEN && frozen >= 3) console.log('defesa parada:', JSON.stringify({ frozen, family: dir.family, dur: +flight.dur.toFixed(2), from: [flight.fx, flight.fy].map(Math.round), to: [flight.tx, flight.ty].map(Math.round), loft: flight.loft, more: dir.stats }));
        }
      }
      flight = f; flightStart = f ? new Map([...dir.players.values()].map(p => [p.id, { x: p.x, y: p.y }])) : null;
      if (f && f.to && !f.shot) {
        const len = Math.hypot((f.tx - f.fx) * MX, (f.ty - f.fy) * MY), v = len / Math.max(.05, f.dur);
        M.passes++; if (len > 8 && v < 12) { M.slowPass++; (M.slowSamples ||= []).length < 8 && M.slowSamples.push({ len: +len.toFixed(1), v: +v.toFixed(1), loft: !!f.loft, shot: !!f.shot, play: dir.family || '', ev: match.events.filter(e => e.tick === dir.lagTick).map(e => e.type).join(',') }); }
        // Bola longa do goleiro ou do terço defensivo (chutão, tiro de meta, reposição) é futebol; gigante é o resto:
        // alçado com mais de 60 m ou rasteiro com mais de 35 m.
        const fside = f.by || f.side || dir.poss, fu0 = fside === 'home' ? f.fx : 100 - f.fx;
        if (len > 50 && (fu0 < 30 || f.byKeeper)) M.longBall = (M.longBall || 0) + 1;
        if ((f.loft > 1.5 && len > 60 && fu0 >= 30 && !f.byKeeper) || (f.loft <= 1.5 && !f.shot && len > 45)) { M.hugePass++; (M.hugeSamples ||= []).length < 12 && M.hugeSamples.push({ len: +len.toFixed(1), loft: !!f.loft, shot: !!f.shot, fu: +fu0.toFixed(0), by: f.by, side: f.side, gk: f.byKeeper, z1: f.z1, from: [+f.fx.toFixed(0), +f.fy.toFixed(0)], to: [+f.tx.toFixed(0), +f.ty.toFixed(0)], play: dir.family || '', ev: match.events.filter(e => e.tick === dir.lagTick).map(e => e.type).join(',') }); }
        // Bola alçada para dentro da área: de onde saiu? (cruzamento tem de vir do lado ou de trás, nunca do nada)
        const tside = dir.players.get(f.to)?.side, tu = tside === 'home' ? f.tx : 100 - f.tx, fu = tside === 'home' ? f.fx : 100 - f.fx;
        if (f.loft && tu > 83 && Math.abs(f.ty - 50) < 22) { M.crosses++; const wide = Math.abs(f.fy - 50); if (wide < 14 && fu > 70) M.crossCentral++; if (fu < 45 && !f.byKeeper) { M.crossDeep++; (M.deepSamples ||= []).length < 10 && M.deepSamples.push({ fu: +fu.toFixed(0), tu: +tu.toFixed(0), by: f.by, side2: tside, gk: f.byKeeper, loft: +f.loft.toFixed(1), step: dir.stepName, fam: dir.family, ev: match.events.filter(e => e.tick === dir.lagTick).map(e => e.type).join(',') }); } if (M.crossSamples.length < 12) M.crossSamples.push({ ev: match.events.filter(e => e.tick === dir.lagTick).map(e => e.type + (e.type === 'shot' ? ':' + (buildupOf(match, e)?.kind || '') : '')).join(','), from: [+fu.toFixed(0), +f.fy.toFixed(0)], to: [+tu.toFixed(0), +f.ty.toFixed(0)], z1: f.z1, loft: +f.loft.toFixed(1) }); }
      }
    }
    for (const p of dir.players.values()) {
      if (![p.x, p.y].every(Number.isFinite)) { M.nan++; continue; }
      const last = prev.get(p.id);
      if (last && live && step > 0) {
        const jump = meters(last, p), v = jump / step; // metros por segundo de animação
        if (!p.stretcher && p.pose !== 'down' && jump > Math.max(Math.hypot(p.vx || 0, p.vy || 0), last.v || 0) * step + 1) { /* salto: andou mais do que a velocidade (antes ou depois do quadro) explica */ M.jump++; if (M.jumpSamples.length < 12) M.jumpSamples.push({ id: p.id, m: +jump.toFixed(1), pose: p.pose || '', own: dir.owner === p.id, step: +step.toFixed(3), fam: dir.family, ev: match.events.filter(e => e.tick === dir.lagTick).map(e => e.type).join(','), from: [+last.x.toFixed(1), +last.y.toFixed(1)], to: [+p.x.toFixed(1), +p.y.toFixed(1)], v: +Math.hypot(p.vx || 0, p.vy || 0).toFixed(1), keeper: p.keeper, nk: p.newKeeper }); }
        if (v > 15.5) { M.teleport++; M.teleportWorst = Math.max(M.teleportWorst, v); if (M.teleportSamples.length < 8) M.teleportSamples.push({ id: p.id, v: +v.toFixed(1), from: [+last.x.toFixed(1), +last.y.toFixed(1)], to: [+p.x.toFixed(1), +p.y.toFixed(1)], pose: p.pose || '', play: dir.plays?.kind || '' }); }
      }
      prev.set(p.id, { x: p.x, y: p.y, v: Math.hypot(p.vx || 0, p.vy || 0) });
      if (!live) continue;
      M.samples++;
      if (p.x < -4 || p.x > 104 || p.y < -6 || p.y > 106) { M.outField++; if (M.outSamples.length < 6) M.outSamples.push({ id: p.id, x: +p.x.toFixed(1), y: +p.y.toFixed(1), pose: p.pose || '' }); }
      if (p.keeper && !p.newKeeper && !dir.ceremony) {
        const u = p.side === 'home' ? p.x : 100 - p.x;
        M.gkSamples++;
        if (!p.raid && (u > 22 || p.y < 14 || p.y > 86)) { M.gkOut += step; if (M.gkOutSamples.length < 6) M.gkOutSamples.push({ id: p.id, u: +u.toFixed(1), y: +p.y.toFixed(1), owner: dir.owner === p.id, fam: dir.family, fi: p.fi?.kind || p.fi || '', pose: p.pose || '', ev: match.events.filter(e => e.tick === dir.lagTick).map(e => e.type).join(','), open: dir.openPlay, flightTo: dir.flight?.to === p.id }); }
      }
    }
    // Football Intelligence (etapa 5): jogo corrido, sem bola parada coreografada.
    if (live && dir.openPlay && step > 0) {
      const own = dir.owner && dir.players.get(dir.owner);
      for (const p of dir.players.values()) {
        if (p.keeper || p.pose) continue;
        const sp = Math.hypot(p.vx || 0, p.vy || 0), k = 'idle|' + p.id;
        const t0 = (near.get(k) || 0) + (sp < .35 ? step : -near.get(k) || 0);
        near.set(k, sp < .35 ? t0 : 0);
        M.fiSamples++; if (sp < .35 && t0 > 1.5) { M.fiIdle++; if (own && p.side !== own.side) M.fiDefIdle++; }
        if (own && p.side !== own.side) M.fiDefSamples++;
      }
      if (own && !f && frames % 6 === 0) {
        const side = own.side, U = x => side === 'home' ? x : 100 - x, ou = U(own.x);
        const mates = [...dir.players.values()].filter(q => q.side === side && q !== own && !q.keeper);
        const foes = [...dir.players.values()].filter(q => q.side !== side);
        let open = 0;
        for (const q of mates) {
          const len = meters(own, q); if (len < 7 || len > 30) continue;
          const blocked = foes.some(o => { const ax = (q.x - own.x) * MX, ay = (q.y - own.y) * MY, bx = (o.x - own.x) * MX, by = (o.y - own.y) * MY, t = Math.max(0, Math.min(1, (ax * bx + ay * by) / (ax * ax + ay * ay))); return Math.hypot(bx - ax * t, by - ay * t) < 2.2; });
          if (!blocked) open++;
        }
        const lastU = Math.max(50, ou, ...foes.filter(o => !o.keeper).map(o => U(o.x)));
        if (!dir.offsideOk) for (const q of mates) { M.fiOffChk++; if (U(q.x) > lastU + 2.5) M.fiOff++; }
        M.fiOwn++; M.fiOpen += open; M.fiPress += Math.min(...foes.filter(o => !o.keeper).map(o => meters(o, own)));
        if (ou > 30) for (const q of mates) if (U(q.x) > ou + 10 && (side === 'home' ? q.vx : -q.vx) > 4) { M.fiRuns++; break; }
        const backs = foes.filter(o => !o.keeper && o.f < .3).map(o => 100 - U(o.x));
        if (backs.length >= 3) { const mean = backs.reduce((a, b) => a + b, 0) / backs.length; M.fiLine += Math.sqrt(backs.reduce((a, b) => a + (b - mean) ** 2, 0) / backs.length) * MX; M.fiLineN++; }
      }
    }
    // Botões sobrepostos (mais de meio segundo colados, fora de bola parada/comemoração).
    if (live && frames % 6 === 0) {
      const list = [...dir.players.values()];
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j], k = a.id + '|' + b.id;
        if (meters(a, b) < .7 && !a.pose && !b.pose) { const n = (near.get(k) || 0) + 6 * step; near.set(k, n); if (n > .5 && n - 6 * step <= .5) { M.overlap++; if (M.overlapSamples.length < 10) M.overlapSamples.push({ fam: dir.family, ev: match.events.filter(e => e.tick === dir.lagTick).map(e => e.type).join(','), open2: dir.openPlay, a: a.id, b: b.id, x: +a.x.toFixed(1), y: +a.y.toFixed(1), own: dir.owner === a.id || dir.owner === b.id, kA: !!a.keeper, kB: !!b.keeper, same: a.side === b.side, fa: a.fi?.kind || "", fb: b.fi?.kind || "", open: dir.openPlay, fl: !!dir.flight }); } }
        else near.delete(k);
      }
    }
    // Bola andando sozinha sem passe nem dono.
    // (o quadro em que o passe/reposição termina não conta: a bola andou o fim do voo)
    if (live && !f && !dir.owner && !dir.gliding && !movingBefore) { const l = prev.get('__ball'); if (l && meters(l, ball) > .5) { M.slide++; const mv = meters(l, ball); M.slideBig += mv > Math.max(2, 45 * step) ? 1 : 0; if (M.slideSamples.length < 10) M.slideSamples.push({ m: +mv.toFixed(1), from: [+l.x.toFixed(1), +l.y.toFixed(1)], to: [+ball.x.toFixed(1), +ball.y.toFixed(1)], z: +ball.z.toFixed(2) }); } }
    prev.set('__ball', { x: ball.x, y: ball.y });
    if (match.finished && dir.caughtUp && dir.ended && !dir.replay) break;
  }
  for (const [k, n] of Object.entries(dir.plays || {})) report.families[k] = (report.families[k] || 0) + n;
  // Realismo: contadores do que a animação mostrou (vantagem, reclamação, desvio, laterais, reposições...).
  report.stats ||= {};
  const st = { ...(dir.stats || {}), ...(dir.extraStats || {}) };
  for (const [k, n] of Object.entries(st)) if (typeof n === 'number') report.stats[k] = (report.stats[k] || 0) + n; else if (n && typeof n === 'object') for (const [k2, n2] of Object.entries(n)) report.stats[k + '.' + k2] = (report.stats[k + '.' + k2] || 0) + n2;
  M.unrevealed += outcomes.filter(k => !revealed.has(k)).length;
  M.outcomes += outcomes.length;
  M.frames += frames;
}

const report = { metrics: { fiOffChk: 0, fiOff: 0, fiSamples: 0, fiIdle: 0, fiDefIdle: 0, fiDefSamples: 0, fiOwn: 0, fiOpen: 0, fiPress: 0, fiRuns: 0, fiLine: 0, fiLineN: 0, frames: 0, samples: 0, nan: 0, jump: 0, jumpSamples: [], teleport: 0, teleportWorst: 0, teleportSamples: [], outField: 0, outSamples: [], gkSamples: 0, gkOut: 0, gkOutSamples: [], defChecks: 0, defFrozen: 0, passes: 0, slowPass: 0, hugePass: 0, overlap: 0, slide: 0, crosses: 0, crossCentral: 0, crossDeep: 0, crossSamples: [], slideBig: 0, slideSamples: [], overlapSamples: [], goalOutside: 0, outcomes: 0, unrevealed: 0 }, games: 0, families: {} };
const catalog = V2.defaultCatalog();
const clubs = Object.keys(catalog.clubs).filter(id => id.startsWith('bra-1-'));
const realRandom = Math.random;
for (let g = 0; g < GAMES; g++) {
  const speed = SPEEDS[g % SPEEDS.length];
  Math.random = seeded(1000 + g * 7919);
  const state = V2.createCareer(catalog, ['BRA'], [{ name: 'Auditor', clubId: clubs[g % clubs.length] }], 'audit-up-' + g);
  const round = V2.beginRound(state);
  const entry = round.entries.find(e => e.match && ['home', 'away'].some(s => e.fixture[s] === clubs[g % clubs.length])) || round.entries.find(e => e.match);
  if (!entry) continue;
  playMatch(entry, speed, report);
  report.games++;
}
Math.random = realRandom;
const m = report.metrics;
const summary = {
  partidas: report.games, quadros: m.frames, amostras: m.samples, passes: m.passes, cruzamentosChecados: m.defChecks,
  saltos: m.jump, corridaIrreal: +(m.teleport / Math.max(1, m.samples)).toFixed(4), piorVelocidade: +m.teleportWorst.toFixed(1),
  foraDoCampo: m.outField, goleiroForaDaArea_s: +m.gkOut.toFixed(2),
  defesaParadaEmCruzamento: m.defChecks ? +(m.defFrozen / m.defChecks).toFixed(3) : 0,
  passesLentos: m.passes ? +(m.slowPass / m.passes).toFixed(3) : 0, passesGigantes: m.hugePass, bolasLongasDeDefesa: m.longBall || 0, bolasAlcadasNaArea: m.crosses, alcadaDoMeio: m.crossCentral, alcadaDeLonge: m.crossDeep,
  bolaDeslizando: m.slide, bolaTeleporte: m.slideBig, sobreposicoes: m.overlap, golRevelado_foraDoGol: m.goalOutside,
  alemDaLinha: +(m.fiOff / Math.max(1, m.fiOffChk)).toFixed(4), parados: +(m.fiIdle / Math.max(1, m.fiSamples)).toFixed(3), defesaParada: +(m.fiDefIdle / Math.max(1, m.fiDefSamples)).toFixed(3), linhasDePasse: +(m.fiOpen / Math.max(1, m.fiOwn)).toFixed(2), pressao_m: +(m.fiPress / Math.max(1, m.fiOwn)).toFixed(1), infiltracoes: +(m.fiRuns / Math.max(1, m.fiOwn) * 100).toFixed(1), linhaDefensiva_m: +(m.fiLine / Math.max(1, m.fiLineN)).toFixed(1),
  familiasDeJogada: Object.keys(report.families).length + '/' + (window.BrasfcPitch.FAMILIES.finish.length + window.BrasfcPitch.FAMILIES.link.length),
  desfechosNaoMostrados: m.unrevealed + '/' + m.outcomes, invalidos: m.nan
};
if (process.env.AUD_SAMPLES) console.log(JSON.stringify({ stats: report.stats, deep: m.deepSamples, gk: m.gkOutSamples, tp: m.teleportSamples?.slice(0, 4), slow: m.slowSamples, huge: m.hugeSamples, slide: m.slideSamples, overlap: m.overlapSamples?.slice(0, 10) }));
if (!JSON_OUT) console.log('realismo:', Object.entries(report.stats || {}).map(([k, n]) => k + ' ' + n).join(', '));
if (JSON_OUT) console.log(JSON.stringify({ summary, families: report.families, samples: { teleport: m.teleportSamples, out: m.outSamples, gk: m.gkOutSamples, overlap: m.overlapSamples } }, null, 1));
else { console.table(summary); if (m.jumpSamples.length) console.log('saltos:', m.jumpSamples); if (m.teleportSamples.length) console.log('corrida irreal:', m.teleportSamples.slice(0, 3)); if (process.argv.includes('--v')) console.log('cruz:', m.crossSamples, 'bola:', m.slideSamples, 'sobreposicao:', m.overlapSamples); console.log('famílias:', Object.entries(report.families).sort((a, b) => b[1] - a[1]).map(([k, n]) => k + ' ' + n).join(', ')); if (m.outSamples.length) console.log('fora:', m.outSamples); if (m.gkOutSamples.length) console.log('goleiro:', m.gkOutSamples); }
