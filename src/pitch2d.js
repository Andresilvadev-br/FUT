/* BRASFC V2 — diretor da partida 2D do celular.
   O motor não tem posições: ele só diz o que aconteceu (finalização, defesa, escanteio, falta, pênalti, gol...).
   Este módulo transforma cada lance numa jogada coreografada: troca de passes até o último terço, cruzamento na área,
   barreira na falta, cobrança de pênalti, comemoração do gol e saída de bola. Entre os lances a bola roda em jogo
   corrido, com quem tem mais posse ficando mais com ela.
   Coordenadas: x = comprimento (0 = gol do mandante, 100 = gol do visitante), y = largura (0..100).
   "u/v" são as mesmas coordenadas vistas pelo time (u = distância do próprio gol). O texto/placar de cada lance só
   aparece quando a animação chega nele (reveal), para o campo e a narração andarem juntos. */
(function () {
  'use strict';
  const MX = 1.05, MY = .68; // metros por unidade
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const rand = (a, b) => a + Math.random() * (b - a);
  const other = side => side === 'home' ? 'away' : 'home';
  const meters = (ax, ay, bx, by) => Math.hypot((bx - ax) * MX, (by - ay) * MY);
  const X = (side, u) => side === 'home' ? u : 100 - u;
  const Y = (side, v) => side === 'home' ? v : 100 - v;
  const U = X, V = Y; // a conversão é a mesma nos dois sentidos
  const CARDS = new Set(['yellow', 'red']);
  const SHOT_OUTCOMES = new Set(['goal', 'shot_saved', 'shot_off', 'shot_blocked', 'penalty_miss', 'goal_disallowed']);
  // Velocidades já "aceleradas" para caber no ritmo da partida (m/s).
  const RUN = 11, JOG = 6.5, PASS = 30, LOFT = 23, SHOT = 44, TOP = RUN * 1.4;
  const FINALE = 19; // segundos de festa do campeão (troféu + volta olímpica) depois do apito final

  function weighted(list, weight) {
    let total = 0;
    const w = list.map(item => { const value = Math.max(0, weight(item)); total += value; return value; });
    if (total <= 0) return list[Math.floor(Math.random() * list.length)];
    let roll = Math.random() * total;
    for (let i = 0; i < list.length; i++) if ((roll -= w[i]) < 0) return list[i];
    return list[list.length - 1];
  }

  // Relógio 2.5D: 9 ticks a cada 250 ms em 1x, repartidos por quadro.
  // O crédito é limitado: depois de uma interrupção não dispara uma rajada de cálculos.
  function tickCredit(credit, elapsed, speed, pressure = 1) {
    const rate = 36 * Math.max(1, speed) * Math.max(0, Math.min(1, pressure));
    return Math.min(Math.max(2, rate * .12), Math.max(0, credit || 0) + Math.min(50, Math.max(0, elapsed)) * rate / 1000);
  }
  // Reduz o ritmo da simulação de forma contínua antes de a fila visual ficar enorme.
  function visualPressure(lag, backlog) {
    const load = Math.max(0, (lag - 65) / 155, (backlog - 5) / 20);
    return Math.max(.12, 1 - Math.min(.88, load));
  }
  // Física visual não deve receber um salto de vários décimos de segundo em 8x.
  function visualDelta(elapsed, scale) {
    return Math.min(.12, Math.max(0, elapsed) / 1000 * Math.max(0, Math.min(6, scale)));
  }
  function create() {
    const d = {
      players: new Map(), ball: { x: 50, y: 50, z: 0 }, owner: null, poss: 'home', flight: null,
      queue: [], steps: [], step: null, stepT: 0, over: null, pace: 1, drib: null, press: true,
      mark: null, net: null, t: 0, share: .5, running: true, hidden: { home: 0, away: 0 }, seen: -1, started: false,
      kickSide: 'home', pendingShot: null, ended: null,
      tac: { home: null, away: null }, lost: null, won: null,
      // Árbitro (botão preto, sem número), spray da barreira e atendimento médico.
      ref: { id: '__ref', ref: true, x: 50, y: 42, vx: 0, vy: 0, to: null, toUntil: 0, show: '', showUntil: 0, pose: '', poseUntil: 0 },
      spray: null, medics: null,
    };
    const P = id => id != null ? d.players.get(id) : undefined;
    const team = side => [...d.players.values()].filter(p => p.side === side && !p.stretcher); // quem sai de maca não joga mais o lance
    const field = side => team(side).filter(p => !p.keeper);
    const keeper = side => team(side).find(p => p.keeper);
    const ownerP = () => P(d.owner);
    const ballU = side => U(side, d.ball.x);
    const nearest = (list, x, y, skip) => { let best = null, dist = Infinity; for (const p of list) { if (p === skip) continue; const m = meters(p.x, p.y, x, y); if (m < dist) { dist = m; best = p; } } return best; };
    const forwardMost = side => field(side).sort((a, b) => b.f - a.f)[0];
    const fire = ev => { if (ev && !ev.fired) { ev.fired = true; try { ev.reveal?.(); } catch (error) { console.error(error); } } };
    // marca do lance: um ícone desenhado pelo renderizador (sem emoji) e um rótulo opcional
    const mark = (x, y, icon, dur = 1.4, label = '') => { d.mark = { x, y, icon, label, until: d.t + dur, id: (d.mark?.id || 0) + 1 }; };
    const pose = (p, name, dur) => { if (p) { p.pose = name; p.poseUntil = d.t + dur; } };

    // ---------- tática ----------
    // Instruções do motor (as mesmas da tela de tática) viram comportamento no campo. Sem instruções: tudo neutro.
    const NEUTRAL = { construcao: 2, ritmo: 3, distancia: 3, amplitude: 3, corredor: 2, laterais: 2, passe: 2, abordagem: 2, profundidade: 3, presencaArea: 3,
      linha: 3, pressao: 3, bloco: 2, compactacao: 3, marcacao: 'zona', agressividade: 3, aoRecuperar: 'equilibrado', aposPerder: 'equilibrado' };
    const T = side => d.tac[side] || NEUTRAL;
    const wideMan = p => Math.abs(p.bv - 50) > 26; // joga aberto (lateral ou ponta)
    const fullback = p => !p.keeper && wideMan(p) && p.f < .34;

    // ---------- forma dos times ----------
    function shape(p) {
      const side = p.side, attacking = d.poss === side, bu = ballU(side), bv = V(side, d.ball.y), t = T(side);
      let u, v;
      if (p.keeper) { u = clamp(2.5 + Math.max(0, bu) * .085 + (t.linha - 3) * 1.5, 2.5, 16); v = 50 + (bv - 50) * .22; }
      else if (attacking) {
        // amplitude abre o time; corredor pelos lados joga mais aberto; laterais apoiando sobem; profundidade estica os da frente.
        const spread = 1 + (t.amplitude - 1) * .085 + (t.corredor - 2) * .06 - (t.distancia - 3) * .03;
        u = p.bu + clamp(bu - 32, -10, 52) * (.42 + .42 * p.f) + 3 + (t.linha - 3) * 2;
        if (fullback(p)) u += (t.laterais - 2) * 11;
        if (p.f > .7) u += (t.profundidade - 3) * 3.2;
        // jogo curto: todo mundo perto de quem tem a bola; longo: time espaçado
        u += (bu - u) * (t.distancia < 3 ? (3 - t.distancia) * .09 : 0);
        v = 50 + (p.bv - 50) * spread + (bv - 50) * (.14 + (3 - t.distancia) * .05);
      } else {
        // bloco/linha: altura sem a bola; compactação fecha espaços; recompor recua; pressão sobe junto da bola.
        const lift = (t.bloco - 2) * 7 + (t.linha - 3) * 3.5 + (t.aposPerder === 'recompor' && d.lost?.side === side && d.t - d.lost.t < 3 ? -6 : 0);
        u = p.bu * .92 + clamp(bu - 28, -12, 50) * (.3 + .26 * p.f) + lift;
        v = 50 + (p.bv - 50) * (.78 - (t.compactacao - 3) * .08) + (bv - 50) * (.3 + (t.compactacao - 3) * .05);
        if (t.marcacao === 'individual' && !p.keeper) {
          const foe = nearest(field(other(side)), X(side, u), Y(side, v));
          if (foe) { const fu = U(side, foe.x), fv = V(side, foe.y); if (fu < u + 14) { u = u + (fu - 2.5 - u) * .55; v = v + (fv - v) * .55; } }
        }
      }
      // Inteligência sem bola: em jogo corrido cada um tem uma intenção (apoio, infiltração, ultrapassagem, cobertura,
      // acompanhar quem infiltra) que puxa a posição da forma do time. Lance coreografado do motor manda (d.over).
      const fi = d.ended == null && !d.intro && !p.keeper ? intent(p, attacking) : null;
      if (fi) { u += (fi.u - u) * fi.w; v += (fi.v - v) * fi.w; }
      u += Math.sin(d.t * .9 + p.seed) * 1.1; v += Math.cos(d.t * .7 + p.seed * 1.7) * 1.4;
      // Sem impedimento à toa: com a bola, ninguém fica além do último defensor (impedimento só quando o motor manda).
      if (attacking && !p.keeper && !d.offsideOk) u = Math.min(u, onsideLine(side) - .8);
      return [X(side, clamp(u, 1.5, 95)), Y(side, clamp(v, 4, 96))];
    }
    // ---------- Football Intelligence ----------
    // Intenção de cada jogador sem bola, revista a cada ~1 s (ou quando a bola muda de dono). Tudo no referencial do time
    // (u = profundidade 0–100 rumo ao gol adversário, v = largura 0–100). Devolve { u, v, w } (w = quanto puxa da forma).
    const KM = 1 / MX, KV = 1 / MY; // metros → unidades do campo
    function intent(p, attacking) {
      const own = ownerP(), side = p.side;
      if (!own || d.flight || p.id === d.owner) { p.fi = null; return null; }
      const ou = U(side, own.x), ov = V(side, own.y), foes = field(other(side));
      const now = p.fi;
      if (now && now.until > d.t && now.owner === d.owner) return refresh(p, now, ou, ov);
      const t = T(side), r = (p.seed * 7.3 + Math.floor(d.t * 1.3)) % 1; // sorteio estável no segundo
      let fi = null;
      if (attacking) {
        const mates = field(side).filter(q => q !== own).sort((a, b) => meters(a.x, a.y, own.x, own.y) - meters(b.x, b.y, own.x, own.y));
        const rank = mates.indexOf(p);
        const flankOwn = Math.sign(ov - 50), flankP = Math.sign(p.bv - 50);
        if (fullback(p) && t.laterais >= 2 && wideMan(own) && flankOwn === flankP && ou > 52 && own.f > .45 && r < .35 + (t.laterais - 2) * .25)
          fi = { kind: 'overlap', w: .85, dur: 2.6 };
        else if (p.f > .62 && ou > 28 && rank > 0 && r < .2 + (t.profundidade - 3) * .07 + (ou > 55 ? .12 : 0))
          fi = { kind: 'run', w: .9, dur: 2.2, lane: (p.bv < 50 ? -1 : 1) * (8 + (p.seed % 1) * 10) };
        else if (rank >= 0 && rank < 2) fi = { kind: 'support', w: .85, dur: 1.2, slot: rank };
        else if (wideMan(p) && flankP !== flankOwn && flankOwn) fi = { kind: 'width', w: .5, dur: 1.6 };
      } else {
        const order = field(side).sort((a, b) => meters(a.x, a.y, own.x, own.y) - meters(b.x, b.y, own.x, own.y));
        const pressN = d.pressCount || 1, rank = order.indexOf(p);
        if (rank === pressN) fi = { kind: 'cover', w: .8, dur: .9 };
        else if (p.f >= .3) fi = { kind: 'track', w: t.marcacao === 'individual' ? .6 : .4, dur: 1.1 };
        else fi = { kind: 'line', w: .7, dur: .8 };
      }
      if (!fi) { p.fi = null; return null; }
      fi.owner = d.owner; fi.until = d.t + fi.dur * (.8 + (p.seed % 1) * .4);
      p.fi = fi;
      return refresh(p, fi, ou, ov, foes);
    }
    // Ponto da intenção (recalculado todo quadro: acompanha a bola e os adversários).
    function refresh(p, fi, ou, ov, foes = field(other(p.side))) {
      const side = p.side, own = ownerP();
      switch (fi.kind) {
        case 'support': {
          // Apoio em diagonal: o melhor de alguns pontos em volta de quem tem a bola (longe dos adversários e com a
          // linha de passe limpa). O primeiro oferece na frente, o segundo por trás ou do lado.
          const spots = fi.slot === 0 ? [[9, 11], [9, -11], [13, 4], [13, -4], [5, 14], [5, -14]] : [[-7, 12], [-7, -12], [-11, 0], [2, 16], [2, -16]];
          let best = null, score = -Infinity;
          for (const [du, dv] of spots) {
            const su = clamp(ou + du * KM, 3, 94), sv = clamp(ov + dv * KV, 5, 95);
            const sx = X(side, su), sy = Y(side, sv);
            let free = 30, lane = 30;
            for (const o of foes) {
              free = Math.min(free, meters(o.x, o.y, sx, sy));
              const ax = (sx - own.x) * MX, ay = (sy - own.y) * MY, bx = (o.x - own.x) * MX, by = (o.y - own.y) * MY, tt = clamp((ax * bx + ay * by) / (ax * ax + ay * ay || 1), 0, 1);
              lane = Math.min(lane, Math.hypot(bx - ax * tt, by - ay * tt));
            }
            const sc = Math.min(free, 9) + Math.min(lane, 5) * 1.6 - meters(p.x, p.y, sx, sy) * .12 + (fi.v != null && Math.abs(sv - fi.v) < 4 ? 1.5 : 0);
            if (sc > score) { score = sc; best = [su, sv]; }
          }
          fi.u = best[0]; fi.v = best[1];
          break;
        }
        case 'run': { // infiltração: na última linha (sem passar dela), entre o zagueiro e o lateral
          // procura o buraco entre dois defensores da última linha mais perto do corredor escolhido
          const want = clamp(50 + fi.lane * KV * .9 + (ov - 50) * .2, 8, 92), line = onsideLine(side);
          const backs = foes.filter(o => U(side, o.x) > line - 12).map(o => V(side, o.y)).sort((a, b) => a - b);
          let gv = want;
          if (backs.length) {
            const edges = [4, ...backs, 96]; let bestGap = Infinity;
            for (let i = 0; i < edges.length - 1; i++) { if (edges[i + 1] - edges[i] < 7 * KV) continue; const mid = (edges[i] + edges[i + 1]) / 2, dd = Math.abs(mid - want); if (dd < bestGap) { bestGap = dd; gv = mid; } }
          }
          fi.u = Math.max(ou + 6, line - 1.2); fi.v = gv; break;
        }
        case 'overlap': { // ultrapassagem: o lateral passa por fora de quem tem a bola, colado na linha
          const fl = Math.sign(ov - 50) || 1; fi.u = clamp(ou + 7 * KM, 3, 92); fi.v = clamp(ov + fl * 7 * KV, 4, 96); break;
        }
        case 'width': { const fl = Math.sign(p.bv - 50); fi.u = clamp(ou - 4, 10, 88); fi.v = 50 + fl * 42; break; }
        case 'cover': { // cobertura: entre a bola e o próprio gol, uns 7 m atrás de quem pressiona
          const ownU = U(side, own.x), ownV = V(side, own.y), gu = 0, gv = 50, len = Math.hypot((ownU - gu) * MX, (ownV - gv) * MY) || 1;
          fi.u = clamp(ownU - (ownU - gu) * MX / len * 7 * KM, 3, 95); fi.v = clamp(ownV - (ownV - gv) * MY / len * 7 * KV, 5, 95); break;
        }
        case 'track': { // acompanha o atacante mais perto da sua zona pelo lado do gol (sem largar a zona)
          let best = null, dist = 14;
          for (const o of field(other(side))) { if (o.id === d.owner) continue; const m = meters(o.x, o.y, p.x, p.y); if (m < dist) { dist = m; best = o; } }
          if (!best) { fi.w = 0; fi.u = 0; fi.v = 0; break; }
          fi.w = (best.fi?.kind === 'run' ? .75 : fi.kind === 'track' && T(side).marcacao === 'individual' ? .6 : .4);
          // fica a uns 2,5–3 m, pelo lado do gol e um pouco para o lado da bola (fecha a linha de passe sem colar)
          const bu = U(side, best.x), bv = V(side, best.y), toBall = Math.sign(V(side, own.y) - bv) || 1;
          fi.u = clamp(bu - 3 * KM, 3, 95); fi.v = clamp(bv + toBall * 1.6 * KV + (50 - bv) * .08, 4, 96); break;
        }
        case 'line': { // última linha: recua quando alguém infiltra, sobe quando a bola volta
          const att = other(side), runner = field(att).find(o => o.fi?.kind === 'run');
          const base = d.lineU?.[side] ?? null;
          if (base == null) { fi.w = 0; fi.u = 0; fi.v = 0; break; }
          fi.u = base - (runner ? 3.5 : 0) + (ou < 40 ? 4 : 0) * 0; fi.v = V(side, p.y); fi.w = .55; break;
        }
      }
      return fi;
    }
    // Linha de impedimento de quem ataca (no referencial dele): o último defensor de linha ou a bola, nunca antes do meio.
    // Grande área de quem ataca (16,5 m de fundo × 40,3 m de largura), com folga para o tamanho do botão.
    function inArea(side, x, y) { return U(side, x) > 100 - 17.5 / MX && Math.abs(V(side, y) - 50) < 21.2 / MY; }
    function onsideLine(side) {
      if (d.lineAt?.t === d.t && d.lineAt.side === side) return d.lineAt.u;
      let last = 50;
      for (const q of d.players.values()) if (q.side !== side && !q.keeper) last = Math.max(last, U(side, q.x));
      const u = Math.max(last, ballU(side));
      d.lineAt = { t: d.t, side, u };
      return u;
    }
    // Saída de bola: cada um na sua metade.
    function kickoffSpot(p, side) {
      if (p.keeper) return [X(p.side, 3), 50];
      let u = Math.min(46, p.bu * .62 + 4), v = p.bv;
      if (p.side === side && p === forwardMost(side)) { u = 49.4; v = 50; }
      return [X(p.side, u), Y(p.side, v)];
    }
    // Fim de jogo: depois do apito todos param um instante e saem andando para o túnel, na lateral do meio-campo,
    // cada um no seu tempo (uns cumprimentam, outros vão direto).
    // Invasão: no protesto todo mundo corre para o túnel na hora; na festa o time da casa fica comemorando com a torcida
    // e o visitante sai de cabeça baixa.
    function exitSpot(p) {
      const inv = d.invasion;
      if (inv?.kind === 'festa' && p.side === 'home' && d.t - inv.t < 7.2) {
        if (p.pose !== 'celebrate' || p.poseUntil < d.t + .2) { p.pose = 'celebrate'; p.poseUntil = d.t + 1; }
        return [50 + Math.sin(p.seed * 5) * 14, 50 + Math.cos(p.seed * 3) * 12];
      }
      if (inv?.kind === 'festa' && p.side === 'away' && !p.pose) { p.pose = 'sad'; p.poseUntil = d.t + 6; }
      const since = d.t - d.ended, fin = d.finale;
      if (!inv && fin && since < FINALE) {
        if (p.side === fin.champion) {
          // Título: o capitão ergue o troféu no meio-campo com o time em volta e depois vem a volta olímpica, em fila,
          // acenando para a torcida.
          const cap = p.id === fin.captain;
          if (since < 5) {
            if (!p.pose || p.poseUntil < d.t + .2) pose(p, cap ? 'trophy' : 'celebrate', 1);
            const a = p.seed * 3;
            return cap ? [50, 50] : [50 + Math.cos(a) * 4.2, 50 + Math.sin(a) * 6.2];
          }
          if (!p.pose || p.poseUntil < d.t + .2) pose(p, cap ? 'trophy' : 'wave', 1);
          const ang = (since - 5) * .2 - (cap ? 0 : .1 + (p.seed % 1) * .45) + Math.PI / 2;
          return [50 + Math.cos(ang) * 40, 50 + Math.sin(ang) * 43];
        }
        if (!p.pose || p.poseUntil < d.t) pose(p, (p.seed * 5.1) % 1 < .5 ? 'down' : 'sad', 6);
        if (since < 6 + (p.seed % 1) * 2) return [p.x, p.y];
        return [50 + (p.side === 'home' ? -3 : 3) + Math.sin(p.seed * 3) * 2.5, 112];
      }
      // Apito final: quem venceu vibra e acena para a torcida, quem perdeu senta no gramado ou põe as mãos na cabeça.
      const res = d.endResult;
      if (!inv && res && since < .3 && !p.endPose) {
        p.endPose = true;
        if (res.winner === p.side) pose(p, (p.seed * 3.7) % 1 < .5 ? 'celebrate' : 'wave', 2.4);
        else if (res.winner) pose(p, (p.seed * 5.1) % 1 < .35 ? 'down' : (p.seed * 5.1) % 1 < .6 ? 'head' : 'sad', 2.6);
      }
      const wait = inv?.kind === 'protesto' ? .1 + (p.seed % 1) * .3 : .8 + (p.seed % 1) * 1.2 + (res?.winner ? 1.2 : 0);
      if (d.t - d.ended < wait) return [p.x, p.y];
      return [50 + (p.side === 'home' ? -3 : 3) + Math.sin(p.seed * 3) * 2.5, 112];
    }
    function target(p) {
      if (d.ended != null) return exitSpot(p);
      const forced = d.over?.(p);
      if (forced) return forced;
      if (p.id === d.owner) {
        if (meters(p.x, p.y, d.ball.x, d.ball.y) > 2.2) return [d.ball.x, d.ball.y];
        if (d.drib) return [d.drib.x, d.drib.y];
        return [p.x, p.y];
      }
      if (d.flight?.to === p.id) return [d.flight.tx, d.flight.ty];
      if (d.runTo && p === d.runner) return d.runTo;
      return shape(p);
    }

    // ---------- bola ----------
    function kick(tx, ty, opts = {}) {
      const dist = meters(d.ball.x, d.ball.y, tx, ty), loft = opts.loft || 0;
      const speed = opts.speed || (loft ? LOFT : PASS);
      d.flight = { fx: d.ball.x, fy: d.ball.y, tx, ty, t: 0, dur: Math.max(.18, dist / speed, opts.minDur || 0), loft, to: opts.to ?? null, side: opts.side || d.poss,
        z0: opts.z0 ?? d.ball.z ?? 0, z1: opts.z1 || 0, shot: Boolean(opts.shot) };
      d.owner = null; d.drib = null;
      return d.flight.dur;
    }
    // Bola recolocada (bola parada, saída): ninguém fica "grudado" nela de onde estava.
    // A bola nunca some de um lugar e aparece em outro: de onde estava (fora do campo, no fundo da rede) até o ponto da
    // cobrança ela volta pelo ar, como a reposição do gandula ou o toque de um jogador (só o desenho; a jogada usa o ponto).
    function place(x, y, glide = true) {
      const far = meters(d.ball.x, d.ball.y, x, y);
      d.glide = glide && far > 1.2 && d.ended == null ? { fx: d.ball.x, fy: d.ball.y, fz: d.ball.z || 0, t: 0, dur: clamp(.25 + far / 26, .3, 1.2), h: Math.min(3.6, .4 + far / 8) } : null;
      d.ball.x = x; d.ball.y = y; d.ball.z = 0; d.flight = null; d.owner = null; d.drib = null;
    }
    function giveTo(p) {
      if (!p) return;
      // Goleiro só fica com a bola dentro da área dele; fora dela quem pega é o jogador de linha mais perto.
      if (p.keeper && (U(p.side, d.ball.x) > 17 || d.ball.y < 20 || d.ball.y > 80)) p = nearest(field(p.side), d.ball.x, d.ball.y) || p;
      p.fi = null; // quem recebe deixa a intenção sem bola
      if (d.poss !== p.side) { d.lost = { side: d.poss, t: d.t }; d.won = { side: p.side, t: d.t }; d.offsideOk = false; }
      d.owner = p.id; d.poss = p.side; d.drib = null; d.flight = null; d.ball.z = 0;
    }
    // Quem tem a bola precisa estar com ela no pé antes de tocar: senão corre até ela primeiro.
    const atBall = p => p && meters(p.x, p.y, d.ball.x, d.ball.y) < 2.2;
    const reach = (p, max = 1.6) => S(max, null, { pace: 1, over: q => q === p ? [d.ball.x, d.ball.y] : null, done: () => atBall(p) });

    // ---------- passos ----------
    // Um passo dura `dur` segundos (de animação); begin() prepara bola e alvos; over(p) força o alvo de alguém.
    const S = (dur, begin, extra = {}) => ({ dur, begin, ...extra });
    const lazy = make => ({ expand: make });
    const wait = (dur, over, pace = .35) => S(dur, null, { over, pace });
    // Bola parada: todo mundo corre para o lugar e a cobrança só sai quando estão posicionados (até `max` segundos).
    const arrived = over => { for (const p of d.players.values()) { const t = over(p); if (t && meters(p.x, p.y, t[0], t[1]) > 2.2) return false; } return true; };
    // O teto de velocidade (TOP) vale para todos: quem está longe chega um pouco depois, sem voar pelo campo.
    const setPiece = (max, begin, over, min = .7) => S(max * 1.45, begin, { pace: 2.3, over, done: () => d.stepT > min && arrived(over) });

    // Bola dividida: o mais perto do time escolhido vai nela.
    function collect(side) {
      return S(1.1, () => { d.owner = null; d.poss = side; }, {
        over: p => p === nearest(field(side), d.ball.x, d.ball.y) ? [d.ball.x, d.ball.y] : null,
        done: () => { const p = nearest(field(side), d.ball.x, d.ball.y); if (p && meters(p.x, p.y, d.ball.x, d.ball.y) < 1.6) { giveTo(p); return true; } return false; },
        end: () => { if (!d.owner) giveTo(nearest(field(side), d.ball.x, d.ball.y)); },
      });
    }
    // Desarme/interceptação: o adversário mais perto chega na bola e sai jogando.
    function winBall(side) {
      return lazy(() => {
        const own = ownerP();
        if (own && own.side === side) return [];
        const thief = nearest(field(side), d.ball.x, d.ball.y);
        if (!thief) return [];
        // Como a bola é roubada: carrinho, bote em pé ou só a pressão (mais carrinho e bote com pressão alta).
        const victim = own && own.side !== side ? own : null, press = T(side).pressao || 3;
        // Sorteio próprio (não consome o aleatório da coreografia).
        const roll = Math.abs(Math.sin(d.t * 91.7 + thief.seed * 13.1) * 43758.5453) % 1, roll2 = (roll * 7.31) % 1;
        const slideP = (.35 + press * .08) / 3.2, tackleP = 1 / 3.2;
        const style = !victim ? 'loose' : roll < slideP ? 'slide' : roll < slideP + tackleP ? 'tackle' : 'press';
        return [S(.5, () => { d.press = true; }, { over: p => p === thief ? [d.ball.x, d.ball.y] : null, done: () => meters(thief.x, thief.y, d.ball.x, d.ball.y) < 1.4, end: () => {
          giveTo(thief);
          if (style === 'slide') { pose(thief, 'slide', .55); if (roll2 < .45) pose(victim, 'down', .7); }
          else if (style === 'tackle') pose(thief, 'block', .35);
        } })];
      });
    }
    function dribble(p, du = rand(5, 11), dv = rand(-9, 9), dur = rand(.7, 1.2), over = null) {
      return S(dur, () => {
        if (d.owner !== p.id) giveTo(p);
        d.drib = { x: X(p.side, clamp(U(p.side, p.x) + du, 3, 88)), y: Y(p.side, clamp(V(p.side, p.y) + dv, 5, 95)) };
      }, { pace: .8, over, end: () => { d.drib = null; } });
    }
    // Passe para `to` (ou para um ponto). A bola vai para onde o recebedor consegue chegar e leva o tempo que ele
    // precisa para chegar lá: o recebedor corre e domina, a bola nunca "procura" o jogador sozinha.
    function passTo(to, point, opts = {}) {
      return lazy(() => {
        const from = ownerP();
        if (!to || !d.players.has(to.id)) return [];
        if (from && !atBall(from)) return [reach(from), passTo(to, point, opts)];
        // Domina antes de tocar (um toque de primeira de vez em quando, mais com ritmo alto).
        if (from && d.ctrl > d.t && !opts.first && Math.random() > .12 + (T(from.side).ritmo - 3) * .06) return [S(d.ctrl - d.t, null, { pace: .6 }), passTo(to, point, { ...opts, first: true })];
        const t = T(to.side);
        let tx, ty;
        if (point) [tx, ty] = point();
        else {
          // Bola nas costas: atacante que corre ganha o passe na frente dele (mais com profundidade alta).
          const through = opts.through ?? (to.f > .6 && U(to.side, to.x) > 55 && Math.random() < .15 + (t.profundidade - 3) * .08);
          const lead = through ? 7 + t.profundidade * 1.5 : 1.2;
          tx = X(to.side, clamp(U(to.side, to.x) + lead, 2, 94)); ty = to.y + (to.vy || 0) * .2;
        }
        tx = clamp(tx, 1, 99); ty = clamp(ty, 3, 97);
        const dist = meters(d.ball.x, d.ball.y, tx, ty);
        let loft = opts.loft ?? (dist > 30 || (T(d.poss).passe === 3 && dist > 22) ? 4 + dist / 10 : 0);
        // Física: bola levantada de longe sobe de verdade (um lançamento de 70 m não viaja a 3 m de altura) e passe
        // rasteiro de mais de 45 m vira lançamento.
        if (loft > 0 && dist > 30) loft = Math.max(loft, 3 + dist / 11);
        else if (!loft && dist > 45) loft = 3 + dist / 11;
        // Ritmo: passe mais forte com ritmo alto, mais calmo com ritmo baixo.
        const speed = opts.speed || (loft ? LOFT : PASS * (.82 + T(to.side).ritmo * .06));
        // Tempo que o recebedor leva até o ponto (arrancada incluída).
        const run = meters(to.x, to.y, tx, ty) / (RUN * .95) + (meters(to.x, to.y, tx, ty) > 3 ? .22 : 0), natural = dist / speed;
        // Companheiro ainda longe: quem tem a bola segura (protege, olha) enquanto ele ataca o espaço, e só então toca
        // na velocidade normal. Nada de bola rolando devagar com todo mundo esperando o recebedor chegar.
        if (from && !opts.held && run > natural + .3) {
          const goal = [tx, ty], hold = Math.min(2.2, run - natural - .15);
          // Enquanto segura, o recebedor se posiciona sem passar da linha do último defensor (o passo do movimento
          // limita); o passe sai quando ele chega perto do ponto ou já está colado na linha, pronto para arrancar.
          const ready = () => meters(to.x, to.y, tx, ty) / (RUN * .95) <= natural + .2 || (d.offsideOk ? false : U(to.side, to.x) > onsideLine(to.side) - 2.5 && U(to.side, tx) > onsideLine(to.side));
          return [S(hold, () => { d.drib = null; }, { pace: 1, over: p => p === to ? goal : opts.over?.(p), done: () => d.stepT > .25 && ready() }),
            passTo(to, () => goal, { ...opts, held: true, first: true })];
        }
        // Ainda longe depois de segurar: o encontro vem para o caminho dele (onde ele chega junto com a bola).
        if (from && opts.held && run > natural * 1.4 + .1) {
          let k = 1;
          for (let i = 0; i < 8; i++) {
            const px = to.x + (tx - to.x) * k, py = to.y + (ty - to.y) * k;
            const r = meters(to.x, to.y, px, py) / (RUN * .95) + .22, n = meters(d.ball.x, d.ball.y, px, py) / speed;
            if (r <= n * 1.4 + .05) break;
            k *= .8;
          }
          tx = to.x + (tx - to.x) * k; ty = to.y + (ty - to.y) * k;
          return [S(0, () => { kick(tx, ty, { loft, to: to.id, side: to.side, speed, minDur: Math.min(meters(to.x, to.y, tx, ty) / (RUN * .95) + .22, meters(d.ball.x, d.ball.y, tx, ty) / speed * 1.4) }); pose(from, 'kick', .25); },
            { flight: true, over: p => p === to ? [tx, ty] : opts.over?.(p) })];
        }
        // Se ainda faltar um pouco, a bola anda no máximo 40% mais devagar que o normal (nunca "se arrastando").
        const minDur = from ? Math.min(run, natural * 1.4) : run;
        return [S(0, () => { kick(tx, ty, { loft, to: to.id, side: to.side, speed, minDur }); if (from) pose(from, 'kick', .25); }, { flight: true, over: opts.over })];
      });
    }
    // Escolhe o companheiro do passe pela tática: curto/longo, centro/lados, para frente ou para trás.
    function choosePass(own, back) {
      const ou = U(own.side, own.x), t = T(own.side);
      const mates = field(own.side).filter(p => p !== own);
      if (!mates.length) return null;
      const ideal = (t.passe === 1 ? 11 : t.passe === 3 ? 33 : 19) + (t.distancia - 3) * 2;
      return weighted(mates, p => {
        const gain = U(p.side, p.x) - ou, m = meters(own.x, own.y, p.x, p.y);
        // posse (abordagem 1) aceita tocar de lado/para trás; transição rápida só quer frente
        const forward = (t.abordagem === 1 ? 26 : t.abordagem === 3 ? 11 : 16);
        let w = back ? (gain < 0 ? 1.4 : .25) : Math.exp(clamp(gain, -25, 30) / forward);
        w *= Math.exp(-Math.pow((m - ideal) / (ideal * .55), 2));
        if (m < 5) w *= .1;
        // Quem ficou adiantado (voltando depois de perder a bola) não recebe: seria impedimento.
        if (U(p.side, p.x) > onsideLine(own.side) + .5) w *= .001;
        if (t.corredor === 3 && wideMan(p)) w *= 4.6; else if (t.corredor === 1 && !wideMan(p)) w *= 2.2;
        // marcado de perto: passe arriscado
        const foe = nearest(field(other(own.side)), p.x, p.y);
        if (foe && meters(foe.x, foe.y, p.x, p.y) < 3) w *= .35;
        return w;
      });
    }
    function openPlay() {
      const own = ownerP();
      if (!own || own.side !== d.poss) return [collect(d.poss)];
      if (!atBall(own)) return [reach(own)];
      const side = own.side, t = T(side), opp = T(other(side));
      const u = U(side, own.x);
      const theirShare = side === 'home' ? 1 - d.share : d.share;
      // Acabou de recuperar: contra-ataque lança logo para a frente; "reter" segura e toca de lado.
      if (d.won?.side === side && d.t - d.won.t < 1.2) {
        d.won = null;
        if (t.aoRecuperar === 'contra-ataque' || t.abordagem === 3) {
          const runner = forwardMost(side);
          if (runner && runner !== own) { noteFamily('saida-rapida', true); return [passTo(runner, null, { through: true })]; }
        }
        if (t.aoRecuperar === 'reter') { const safe = choosePass(own, true); if (safe) return [passTo(safe)]; }
      }
      // Pressão do adversário rouba mais bolas.
      if (Math.random() < .17 * theirShare / .5 * (.7 + opp.pressao * .1)) return [winBall(other(side))];
      // Saída direta (construção 3) ou bola longa: do campo de defesa direto para os da frente.
      if (u < 30 && (t.construcao === 3 || (t.passe === 3 && Math.random() < .5))) {
        const target = weighted(field(side).filter(p => U(side, p.x) > 55), p => p.f + .2);
        if (target) { noteFamily('ligacao-direta', true); return [passTo(target, null, { loft: 9 })]; }
      }
      const steps = [];
      // Ritmo cadenciado: segura a bola, olha, e só então toca.
      if (t.ritmo <= 2 && Math.random() < .55) steps.push(S((3 - t.ritmo) * .35 + .25, null, { pace: .45 }));
      const variety = special(own, side, t, u);
      if (variety) { steps.push(...variety); return steps; }
      const dribbleChance = .3 + (t.corredor === 3 && wideMan(own) ? .14 : 0) - (t.passe === 1 ? .1 : 0) + (t.ritmo - 3) * .03;
      if (Math.random() < dribbleChance && u < 78) {
        const wing = t.corredor === 3 && wideMan(own) ? Math.sign(V(side, own.y) - 50) * rand(2, 8) : rand(-9, 9);
        steps.push(dribble(own, rand(5, 11), wing));
        return steps;
      }
      const mate = choosePass(own, u > 74);
      steps.push(mate ? passTo(mate) : dribble(own));
      return steps;
    }
    // Jogadas de ligação com a cara da tática (só entre os lances do motor; não mudam nenhum resultado):
    // tabela (toca e corre para receber de volta), inversão de lado e recuo ao goleiro sob pressão.
    // A mesma jogada não se repete em seguida.
    function special(own, side, t, u) {
      const mates = field(side).filter(p => p !== own), list = [];
      const near = mates.filter(p => { const m = meters(own.x, own.y, p.x, p.y); return m > 6 && m < 18 && U(side, p.x) > U(side, own.x) - 4; });
      if (near.length && u > 25 && u < 80) list.push(['tabela', .16 + (t.passe === 1 ? .1 : 0) + (t.abordagem === 1 ? .05 : 0)]);
      const flank = Math.sign(V(side, own.y) - 50);
      const far = Math.abs(V(side, own.y) - 50) > 18 ? mates.filter(p => wideMan(p) && Math.sign(V(side, p.y) - 50) === -flank && Math.abs(U(side, p.x) - u) < 20) : [];
      if (far.length && u > 30 && u < 85) list.push(['inversao', .12 + (t.amplitude >= 4 ? .1 : 0) + (t.corredor === 3 ? .05 : 0)]);
      const gk = keeper(side), pressed = field(other(side)).some(p => meters(p.x, p.y, own.x, own.y) < 6);
      if (gk && gk !== own && u < 30 && u > 8 && pressed) list.push(['recuo', .22 + (t.construcao === 1 ? .15 : 0)]);
      const foes = field(other(side)), free = q => !foes.some(f => meters(f.x, f.y, q.x, q.y) < 5);
      // Zagueiro com espaço conduz até o meio-campo.
      if (own.f < .3 && u < 45 && !foes.some(f => meters(f.x, f.y, own.x, own.y) < 9)) list.push(['conducao', .1 + (t.construcao === 1 ? .05 : 0)]);
      // Parede: o atacante vem buscar de costas e devolve de primeira para quem está de frente.
      const wall = mates.filter(p => p.f > .6 && U(side, p.x) - u > 6 && meters(own.x, own.y, p.x, p.y) < 24);
      if (wall.length && u > 30 && u < 70) list.push(['parede', .09 + (t.passe === 1 ? .04 : 0)]);
      // Entre linhas: passe vertical para o meia livre nas costas dos volantes, que gira e avança.
      const pocket = mates.filter(p => p.f > .4 && p.f < .8 && Math.abs(V(side, p.y) - 50) < 24 && U(side, p.x) - u > 8 && U(side, p.x) - u < 26 && U(side, p.x) < onsideLine(side) - 2 && free(p));
      if (pocket.length && u > 28 && u < 72) list.push(['entre-linhas', .09 + (t.passe === 3 ? .04 : 0)]);
      // Apoio pelo lado: o ponta segura e o lateral passa por fora para receber na frente.
      const wing = wideMan(own) && own.f > .45 ? mates.find(p => wideMan(p) && p.f < .4 && Math.sign(p.bv - 50) === Math.sign(own.bv - 50) && U(side, p.x) < u) : null;
      if (wing && u > 40 && u < 74) list.push(['apoio-lateral', .1 + (t.corredor === 3 ? .06 : 0)]);
      // Pressionado de perto no meio: protege a bola de costas e toca para trás.
      const tight = foes.some(f => meters(f.x, f.y, own.x, own.y) < 3.5);
      if (tight && u > 30 && u < 80) list.push(['protecao', .08]);
      let roll = Math.random();
      for (const [kind, chance] of list) {
        if (kind === d.lastPlay) continue;
        if ((roll -= chance) >= 0) continue;
        d.lastPlay = kind; noteFamily(kind, true);
        if (kind === 'tabela') {
          const mate = near[Math.floor(Math.random() * near.length)];
          const runTo = [X(side, clamp(u + rand(9, 14), 5, 90)), clamp(own.y + rand(-5, 5), 6, 94)], run = p => p === own ? runTo : null;
          return [passTo(mate, null, { over: run }), passTo(own, () => runTo, { over: run, first: true })];
        }
        if (kind === 'inversao') return [passTo(far[Math.floor(Math.random() * far.length)], null, { loft: 8 })];
        if (kind === 'conducao') return [dribble(own, rand(12, 17), (50 - V(side, own.y)) * .15, rand(.9, 1.2))];
        if (kind === 'parede') {
          const fwd = wall[Math.floor(Math.random() * wall.length)];
          const meet = [X(side, clamp(U(side, fwd.x) - rand(3, 5), 20, onsideLine(side) - 1)), fwd.y];
          const step = [X(side, clamp(u + rand(5, 8), 5, onsideLine(side) - 2)), clamp(own.y + rand(-4, 4), 6, 94)];
          return [passTo(fwd, () => meet, { over: p => p === fwd ? meet : null }), passTo(own, () => step, { first: true, over: p => p === own ? step : null })];
        }
        if (kind === 'entre-linhas') {
          const mate = pocket[Math.floor(Math.random() * pocket.length)];
          return [passTo(mate, null, { speed: PASS * 1.12, loft: 0 }), lazy(() => [dribble(mate, rand(5, 8), (50 - V(side, mate.y)) * .1, .55)])];
        }
        if (kind === 'apoio-lateral') {
          const lane = () => [X(side, Math.min(onsideLine(side) - 1, u + 12)), wing.y + (Y(side, V(side, own.y) < 50 ? 6 : 94) - wing.y) * .7];
          return [S(1, () => { d.drib = null; }, { pace: 1, over: p => p === wing ? lane() : p === own ? [own.x, own.y] : null, done: () => d.stepT > .4 && U(side, wing.x) > U(side, own.x) }),
            passTo(wing, null, { through: true })];
        }
        if (kind === 'protecao') {
          const back = choosePass(own, true);
          return [S(.6, () => { d.drib = null; pose(own, 'block', .5); }, { pace: .6, over: p => p === own ? [own.x, own.y] : null }), ...(back ? [passTo(back)] : [])];
        }
        return [passTo(gk)];
      }
      d.lastPlay = null;
      return null;
    }
    // Leva a bola até o último terço com passes (no máximo `left` passes), do jeito que a tática manda.
    function progress(side, until, left) {
      return lazy(() => {
        const own = ownerP();
        if (!own || own.side !== side) return [winBall(side), progress(side, until, left)];
        if (!atBall(own)) return [reach(own), progress(side, until, left)];
        if (ballU(side) >= until || left <= 0) return [];
        const t = T(side), ou = U(side, own.x);
        // posse: às vezes roda a bola de lado antes de avançar
        if (t.abordagem === 1 && Math.random() < .3) { const side2 = choosePass(own, true); if (side2) return [passTo(side2), progress(side, until, left - 1)]; }
        if (left > 1) { const v = special(own, side, t, ou); if (v) return [...v, progress(side, until, left - 2)]; }
        const ahead = field(side).filter(p => p !== own && U(side, p.x) > ou + 6);
        if (!ahead.length || Math.random() < .22 + (t.passe === 1 ? -.07 : 0)) return [dribble(own, rand(8, 14), rand(-6, 6), rand(.6, .9)), progress(side, until, left - 1)];
        const ideal = t.passe === 1 ? 12 : t.passe === 3 ? 34 : 21;
        const mate = weighted(ahead, p => {
          const m = meters(own.x, own.y, p.x, p.y);
          let w = (1 + p.f) * Math.exp(-Math.pow((m - ideal) / (ideal * .8), 2));
          if (t.corredor === 3 && wideMan(p)) w *= 4.6; else if (t.corredor === 1 && !wideMan(p)) w *= 2.2;
          return w;
        });
        return [passTo(mate), progress(side, until, left - 1)];
      });
    }

    // ---------- finalizações ----------
    function goalMouth(side) { return X(side, 100); }
    // Gol: traves em v = 44,6 e 55,4 (7,32 m), travessão a 2,44 m (2,7 na escala de altura da bola), rede 2 de fundo.
    const POST = 5.4, BAR = 2.7;
    // Altura da bola quando ela cruza a linha do gol numa trajetória de u0 até u1.
    const heightAtLine = (u0, u1, z0, z1, loft) => { const k = clamp((100 - u0) / Math.max(.1, u1 - u0), 0, 1); return z0 * (1 - k) + z1 * k + loft * 4 * k * (1 - k); };
    // Onde a bola cruza a linha (v) numa trajetória reta de (u0, v0) até (u1, v1).
    // A animação segue o que o motor decidiu: gol entra inteiro na rede; defesa termina na mão do goleiro;
    // para fora passa por fora da trave ou por cima do travessão; trave bate no poste e sai.
    function strike(side, shooter, outcome, opts = {}) {
      const def = other(side), gk = keeper(def);
      return lazy(() => {
        const ev = outcome, data = { ...(opts.shot?.data || {}), ...(ev?.data || {}) };
        const type = ev?.type || 'shot_off';
        const header = Boolean(data.header), penalty = Boolean(opts.penalty || data.penalty);
        const steps = [];
        let plan = null;
        // O finalizador chega na bola antes de chutar (nada de bola indo sozinha até ele). Cabeceio: a bola vem do alto.
        // Enquanto ele chega, a defesa não espera: o mais perto fecha a linha do chute e o goleiro diminui o ângulo.
        let closer = null;
        steps.push(S(1.4, () => {
          d.drib = null; d.runner = null; d.runTo = null;
          if (!penalty && !atBall(shooter)) closer = nearest(field(def), (d.ball.x + goalMouth(side)) / 2, d.ball.y);
        }, { pace: .9, over: p => {
          if (p === shooter) return [d.ball.x, d.ball.y];
          if (p === closer) { const k = 1.6 / Math.max(1, meters(d.ball.x, d.ball.y, goalMouth(side), 50)); return [d.ball.x + (goalMouth(side) - d.ball.x) * k, d.ball.y + (50 - d.ball.y) * k]; }
          return opts.over?.(p);
        }, done: () => d.stepT > .2 && atBall(shooter), end: () => { giveTo(shooter); if (closer && meters(closer.x, closer.y, d.ball.x, d.ball.y) < 3.5) pose(closer, 'block', .4); } }));
        steps.push(S(0, () => {
          const u0 = U(side, d.ball.x), v0 = V(side, d.ball.y), z0 = header ? rand(1.6, 2.2) : 0;
          const gkv = gk ? V(side, gk.y) : 50, gku = gk ? U(side, gk.x) : 99;
          const sideOf = () => Math.random() < .5 ? 1 : -1;
          if (type === 'goal' || type === 'goal_disallowed') {
            // Canto longe do goleiro; às vezes no alto (ângulo), às vezes rasteiro, às vezes por cobertura.
            const dir = Math.abs(gkv - 50) > 1 ? -Math.sign(gkv - 50) : sideOf();
            // O canto escolhido é onde a bola cruza a linha; o fundo da rede vem do prolongamento (ângulo fechado incluído).
            const vl = 50 + dir * rand(1.8, POST - .7);
            let u1 = rand(101, 101.7), v1 = v0 + (vl - v0) * (u1 - u0) / Math.max(.5, 100 - u0);
            if (Math.abs(v1 - 50) > POST - .3) { const lim = 50 + Math.sign(v1 - 50) * (POST - .3); u1 = 100 + (u1 - 100) * (lim - vl) / (v1 - vl); v1 = lim; }
            const style = header ? 'header' : penalty ? (Math.random() < .3 ? 'high' : 'low') : weighted(['low', 'high', 'mid', 'chip'], s => ({ low: 3, high: 2, mid: 3, chip: u0 < 82 && gku < 96 ? .8 : 0 })[s]);
            const z1 = style === 'high' ? rand(1.7, 2.2) : style === 'mid' ? rand(.6, 1.3) : 0;
            let loft = style === 'chip' ? 3.2 : style === 'header' ? .4 : 0;
            if (heightAtLine(u0, u1, z0, z1, loft) > BAR - .4) loft = 0;
            plan = { u1, v1, z0, z1: Math.min(z1, BAR - .5), loft, speed: style === 'chip' ? 26 : SHOT,
              gk: [gku > 97 ? gku : 98.6, clamp(50 + (v1 - 50) * .3 - dir * rand(1.5, 3.5), 47, 53)], dive: Math.random() < .75 };
          } else if (type === 'shot_saved') {
            // Defesa: a bola termina onde o goleiro alcança (ele chega lá antes dela).
            const v1 = clamp(gkv + rand(-2.6, 2.6), 50 - POST + .8, 50 + POST - .8), u1 = clamp(Math.max(gku, 98.4), 98.4, 99.4);
            const z1 = header ? rand(.6, 2) : Math.random() < .35 ? rand(.8, 1.9) : 0;
            plan = { u1, v1, z0, z1, loft: 0, speed: SHOT * .9, gk: [u1, v1], dive: Math.abs(v1 - gkv) > 1.2 || Math.random() < .3, save: data.save || 'hold' };
          } else if (type === 'shot_blocked') {
            const blocker = P(ev.player) || nearest(field(def), (d.ball.x + goalMouth(side)) / 2, d.ball.y);
            plan = { u1: blocker ? U(side, blocker.x) : u0 + 4, v1: blocker ? V(side, blocker.y) : v0, z0, z1: .4, loft: 0, speed: SHOT * .8, blocker, rebound: data.rebound };
          } else {
            // Para fora: por cima (bola alta) ou rente à trave (por fora), às vezes no poste.
            // Trave: a tela da partida decide antes (para a câmera lenta saber); sem isso, sorteio local.
            const post = data.post != null ? Boolean(data.post) && !penalty : !penalty && !header && Math.random() < (Number(data.xg) > .15 ? .16 : .07);
            const high = !post && (header ? Math.random() < .55 : Math.random() < .4);
            const u1 = rand(103.5, 106);
            if (post) {
              const side1 = sideOf();
              plan = { u1: 100, v1: 50 + side1 * (POST + .15), z0, z1: rand(.3, 2), loft: 0, speed: SHOT, post: side1 };
            } else if (high) {
              const v1 = 50 + rand(-POST + .5, POST - .5);
              let loft = 2.5;
              // Garante que a bola passe acima do travessão.
              for (let i = 0; i < 12 && heightAtLine(u0, u1, z0, 0, loft) < BAR + .9; i++) loft += .8;
              plan = { u1, v1, z0, z1: 0, loft, speed: SHOT * .9 };
            } else {
              const dir = sideOf();
              // O ponto onde a bola cruza a linha de fundo é escolhido direto (fora da trave, com folga) e o alvo fica um
              // pouco além dele, na mesma direção: de ângulo fechado, mirar "além da trave" lá atrás ainda cruzava a linha
              // dentro do gol.
              const cross = 50 + dir * rand(POST + 1.6, POST + 7), du = Math.max(.3, 100 - u0), dv = cross - v0, len = Math.hypot(du, dv), ext = u1 - 100;
              plan = { u1: 100 + du / len * ext, v1: cross + dv / len * ext, z0, z1: 0, loft: Math.random() < .3 ? 1.2 : 0, speed: SHOT };
            }
          }
          plan.shooter = shooter; plan.xg = Number(data.xg) || 0;
          d.shotPlan = plan;
          // O goleiro precisa chegar no ponto da defesa antes da bola.
          const gkTo = plan.gk ? [X(side, plan.gk[0]), Y(side, plan.gk[1])] : null;
          const gkRun = gk && gkTo ? meters(gk.x, gk.y, gkTo[0], gkTo[1]) / (RUN * 1.5) + .08 : 0;
          kick(X(side, plan.u1), Y(side, plan.v1), { loft: plan.loft, speed: plan.speed, side, shot: true, z0: plan.z0, z1: plan.z1, minDur: type === 'shot_saved' ? gkRun : 0 });
          pose(shooter, header ? 'header' : 'kick', .35);
          if (gk && gkTo) { gk.dash = gkTo; if (plan.dive) pose(gk, 'dive', .9); }
          else if (gk && type !== 'shot_blocked') pose(gk, 'dive', .7);
        }, { flight: true, pace: 1.4, over: p => p === gk && gk.dash ? gk.dash : opts.over?.(p), end: () => { if (gk) gk.dash = null; } }));
        // Depois do chute (o plano da trajetória já existe): gol, anulado, defesa, bloqueio ou fora.
        steps.push(lazy(() => type === 'goal' ? goalPlay(side, ev) : type === 'goal_disallowed' ? disallowed(side, ev) :
          type === 'shot_saved' ? saved(def, ev, side) : type === 'shot_blocked' ? blocked(def, ev, side) : wide(def, ev, side)));
        return steps;
      });
    }
    // Bola entra na rede, perde força e cai no fundo do gol.
    function inNet(side) {
      return S(0, () => { const z = d.ball.z; kick(X(side, 101.9), clamp(d.ball.y + rand(-.6, .6), 45, 55), { speed: 6, z0: z, z1: 0, side, shot: true }); d.net = { side: X(side, 100) > 50 ? 'r' : 'l', until: d.t + 1.6 }; }, { flight: true });
    }
    function goalPlay(side, ev) {
      const scorer = P(ev.data?.ownGoal ? null : ev.player) || ownerP();
      const def = other(side);
      let flag = null, goalT = d.t;
      // Comemoração: o autor corre para a bandeirinha e desliza de joelhos (ou vai para a torcida, ou abre os braços);
      // os companheiros chegam cada um no seu tempo e fazem o montinho; quem levou o gol fica cabisbaixo.
      // O placar (dos gols já mostrados) decide o tom: quem ainda perde busca a bola no gol e volta correndo; quem
      // empata ou vira explode; goleada é comemoração contida.
      const sc = d.score ||= { home: 0, away: 0 }, mine = sc[side] + 1, theirs = sc[def];
      const tone = ev.data?.ownGoal ? 'normal' : mine < theirs ? 'fetch' : mine - theirs >= 3 ? 'calm' : mine - theirs <= 1 ? 'intense' : 'normal';
      const assist = P(ev.data?.assist || ev.other);
      const helper = assist && assist !== scorer && assist.side === side ? assist : null;
      // Biblioteca de comemorações (Ultra Celebration): o tom do placar pesa na escolha e a mesma não se repete em seguida.
      const W = tone === 'calm' ? { arms: 2, badge: 2, heart: 1.2, assist: helper ? 1.5 : 0 }
        : tone === 'intense' ? { slide: 3, crowd: 2.5, bench: 1.6, airplane: 1.5, flip: 1, knees: 1.5, shush: side === 'away' ? 1.4 : 0, dance: 1, pile: 1.6, arms: .7, badge: .7, heart: .6, cradle: .5, assist: helper ? 1 : 0 }
        : { slide: 2, crowd: 1.5, arms: 1.4, bench: 1, badge: 1.4, airplane: 1.2, knees: 1, dance: 1.2, heart: 1, cradle: .8, assist: helper ? 1.3 : 0, flip: .6, pile: .8, shush: side === 'away' ? .5 : 0 };
      const style = tone === 'fetch' ? 'fetch' : weighted(Object.keys(W), k => W[k] * (k === d.lastCeleb ? .2 : 1));
      d.lastCeleb = style; (d.celebs ||= {})[style] = (d.celebs[style] || 0) + 1;
      d.celebration = { style, side, scorer: scorer?.id || null, t: d.t };
      const party = tone === 'intense' ? 3.2 : tone === 'fetch' ? 1.9 : tone === 'calm' ? 1.8 : 2.6;
      const crew = scorer ? field(side).filter(p => p !== scorer).sort((a, b) => meters(a.x, a.y, scorer.x, scorer.y) - meters(b.x, b.y, scorer.x, scorer.y)).slice(0, 2) : [];
      let sad = new Set(), head = new Set(), floor = null;
      return [
        inNet(side),
        S(.35, () => { sc[side]++; fire(ev); goalT = d.t; }, { pace: .5 }),
        S(party, () => {
          const corner = scorer && scorer.y < 50 ? 6 : 94;
          const stand = corner < 50 ? 2 : 98;
          flag = style === 'crowd' || style === 'shush' ? [X(side, rand(80, 90)), stand] : style === 'bench' ? [50 + (side === 'home' ? 17 : -17), 99] :
            style === 'heart' ? [X(side, rand(70, 80)), stand] : style === 'arms' || style === 'badge' || style === 'flip' ? [X(side, 86), 50 + rand(-12, 12)] :
            style === 'fetch' ? [X(side, 99.4), 50] : style === 'assist' && helper ? [helper.x, helper.y] : style === 'pile' ? [X(side, 88), 50 + rand(-10, 10)] : [X(side, 97), corner];
          if (scorer && style !== 'fetch') {
            const own = { badge: ['badge', party], airplane: ['airplane', party], shush: ['shush', party], heart: ['heart', party], cradle: ['cradle', party], dance: ['dance', party] }[style];
            pose(scorer, own ? own[0] : 'celebrate', own ? own[1] : 1.5);
          }
          if (helper) pose(helper, style === 'cradle' ? 'cradle' : 'celebrate', style === 'cradle' ? party : 2.6);
          if (style === 'dance') for (const p of crew) pose(p, 'dance', party);
          const gk = keeper(side); if (gk) pose(gk, 'celebrate', 2.6);
          const beaten = keeper(def); if (beaten) pose(beaten, 'down', 1.2);
          // Quem sofreu: o mais perto do gol senta no gramado, dois põem as mãos na cabeça, o resto fica cabisbaixo.
          const backs = field(def).sort((a, b) => meters(a.x, a.y, X(side, 100), 50) - meters(b.x, b.y, X(side, 100), 50));
          floor = backs[0] || null; if (floor) pose(floor, 'down', 2.2);
          head = new Set(backs.slice(1).filter(p => (p.seed * 7.3) % 1 < .45).slice(0, 2));
          for (const p of backs.slice(1)) { if (head.has(p)) pose(p, 'head', 2.8); else { sad.add(p); pose(p, 'sad', 3.4); } }
          d.party = { side, until: d.t + party, style };
        }, {
          pace: 1.9,
          over: p => {
            if (p.side === def) return p.keeper ? [X(def, 2), 50] : [p.x, p.y];
            if (style === 'fetch') {
              // Busca a bola dentro do gol e volta correndo com ela para o meio; os outros já voltam para as posições.
              if (p !== scorer) return p.keeper ? [X(side, 3), 50] : null;
              if (d.owner !== p.id && Math.abs(p.x - flag[0]) < 1.6 && Math.abs(p.y - 50) < 3) { d.owner = p.id; d.ball.z = 0; }
              return d.owner === p.id ? [50, 50] : flag;
            }
            if (p === scorer) {
              if (style === 'slide' && d.stepT > 1.5 && p.pose !== 'slide') pose(p, 'slide', 1.1);
              if (style === 'arms' && d.stepT > 1) pose(p, 'wave', 1);
              if (style === 'knees' && d.stepT > 1.3 && p.pose !== 'knees') pose(p, 'knees', party);
              if (style === 'flip' && d.stepT > .7 && d.stepT < .8 && p.pose !== 'flip') pose(p, 'flip', .75);
              if (style === 'assist' && helper && meters(p.x, p.y, helper.x, helper.y) < 3 && p.pose !== 'point') { pose(p, 'point', 1.2); pose(helper, 'celebrate', 2); }
              if (style === 'pile' && d.stepT > 1.1 && p.pose !== 'down') pose(p, 'down', party);
              // Aviãozinho: abre os braços e faz curvas até a bandeirinha.
              if (style === 'airplane' && d.stepT < party * .7) return [flag[0] + (X(side, 84) - flag[0]) * (1 - d.stepT / party), flag[1] + Math.sin(d.stepT * 3.2) * 9];
              if (style === 'assist' && helper) return [helper.x, helper.y];
              return flag;
            }
            if (p.keeper) return [X(side, 14), 50];
            if (style === 'cradle' && p === helper && scorer) return [scorer.x + (side === 'home' ? -2 : 2), scorer.y];
            if (style === 'dance' && crew.includes(p) && scorer) { const i = crew.indexOf(p) + 1; return [flag[0] - (side === 'home' ? 1 : -1) * i * 2.4, flag[1] + (flag[1] > 50 ? -1 : 1) * i * 1.2]; }
            if (style === 'assist' && p === helper) return null;
            if (!scorer || d.stepT < (p.seed % 1) * .7) return null;
            if (style === 'pile' && meters(p.x, p.y, scorer.x, scorer.y) < 2.4 && p.pose !== 'celebrate') pose(p, 'celebrate', party);
            const a = p.seed * 3, ring = style === 'pile' ? .9 : 1;
            return [scorer.x + Math.cos(a) * 3.2 * ring * (style === 'pile' ? .35 : 1), scorer.y + Math.sin(a) * 4.5 * ring * (style === 'pile' ? .35 : 1)];
          },
        }),
        // O capitão de quem sofreu bate palmas e chama o time para a saída de bola.
        S(.01, () => { const cap = field(def).filter(p => p.f > .3 && p.f < .8).sort((a, b) => (b.seed % 1) - (a.seed % 1))[0]; if (cap) pose(cap, 'clap', 1.6); }),
        S(.01, () => { d.party = null; }),
        replayStep(side, scorer, goalT, def, ev),
        ...kickoff(def, 1.3),
      ];
    }
    // Gol anulado: a bola entra, o bandeirinha levanta a bandeira e o motivo aparece em cima do lance.
    function disallowed(side, ev) {
      const def = other(side);
      const reason = String(ev.data?.reason || 'impedimento');
      const label = { impedimento: 'Impedimento', falta: 'Falta no ataque', mao: 'Toque de mão' }[reason] || reason;
      return [
        inNet(side),
        S(.4, null, { pace: .5 }),
        S(1.5, () => { d.offsideOk = false; mark(d.ball.x, d.ball.y < 50 ? 4 : 96, 'flag', 1.6, label); fire(ev); }, { pace: .3 }),
        S(.6, () => { place(X(def, 6), 50); giveTo(keeper(def)); }, { pace: .8 }),
        lazy(() => { const mate = choosePass(ownerP() || keeper(def), false); return mate ? [passTo(mate)] : []; }),
      ];
    }
    function saved(def, ev, side) {
      const gk = keeper(def), plan = d.shotPlan || {};
      const save = plan.save || ev.data?.save || 'hold';
      const out = [];
      // Grande defesa: o atacante não acredita.
      if (plan.xg >= .2) out.push(S(0, () => pose(plan.shooter, 'sad', 1.3)));
      if (save === 'corner') {
        // Espalma por cima ou pela linha de fundo: a bola sai e o escanteio (próximo lance) começa dali.
        out.push(S(0, () => {
          fire(ev); mark(d.ball.x, d.ball.y, 'glove', 1);
          // Espalma por cima do travessão (a bola sobe antes da linha e cai atrás do gol, perto da bandeira).
          const u0 = U(side, d.ball.x), u1 = rand(103.5, 106), dir = V(side, d.ball.y) < 50 ? -1 : 1;
          let loft = 2;
          for (let i = 0; i < 20 && heightAtLine(u0, u1, d.ball.z, 0, loft) < BAR + .7; i++) loft += .6;
          kick(X(side, u1), Y(side, 50 + dir * rand(POST + 2, POST + 10)), { speed: 16, loft, side, shot: true });
          if (gk) pose(gk, 'dive', .8);
        }, { flight: true }));
        out.push(S(.4, null, { pace: .4 }));
        return out;
      }
      if (save === 'rebound') {
        // Espalma para a frente: rebote na área, quem chegar primeiro fica com ela.
        out.push(S(0, () => { fire(ev); mark(d.ball.x, d.ball.y, 'glove', 1); kick(X(side, rand(86, 92)), Y(side, rand(30, 70)), { speed: 18, side, shot: true }); if (gk) pose(gk, 'down', 1.2); }, { flight: true }));
        out.push(Math.random() < .55 ? collect(side) : collect(def));
        return out;
      }
      out.push(S(.7, () => { if (gk) { giveTo(gk); pose(gk, 'catch', .7); } fire(ev); }, { pace: .4 }));
      out.push(lazy(() => {
        const holder = ownerP() || gk;
        if (!holder) return [];
        const mates = field(def).filter(p => U(def, p.x) > 14);
        const mate = mates.length ? weighted(mates, p => 1 / (1 + Math.abs(U(def, p.x) - 30))) : null;
        // Reposição: com a mão para perto ou chutão para o meio.
        return mate ? [passTo(mate, null, { loft: Math.random() < .5 ? 0 : 9 })] : [];
      }));
      return out;
    }
    function blocked(def, ev, side) {
      const plan = d.shotPlan || {};
      if (plan.blocker) pose(plan.blocker, 'block', .6);
      const corner = (plan.rebound || ev.data?.rebound) === 'corner';
      return [
        S(.1, () => { fire(ev); }),
        corner ? S(0, () => { const dir = d.ball.y < 50 ? -1 : 1; kick(X(side, 103), Y(side, 50 + dir * rand(8, 20)), { speed: 18, loft: 2, side }); }, { flight: true }) :
          S(0, () => { kick(clamp(d.ball.x + rand(-12, 12), 3, 97), clamp(d.ball.y + rand(-14, 14), 4, 96), { speed: 18, side: def }); }, { flight: true }),
        ...(corner ? [S(.3, null)] : [Math.random() < .55 ? collect(def) : collect(other(def))]),
      ];
    }
    function wide(def, ev, side) {
      const plan = d.shotPlan || {};
      const out = [];
      if (plan.post) {
        // Na trave: barulho no poste e a bola espirra para fora.
        out.push(S(0, () => { mark(d.ball.x, d.ball.y, 'post', 1.2, 'Trave'); d.woodwork = { until: d.t + .5 }; kick(X(side, rand(102, 105)), Y(side, 50 + plan.post * rand(POST + 3, POST + 10)), { speed: 20, loft: 1, side, shot: true }); }, { flight: true }));
        if (ev) ev.post = true;
      }
      // O finalizador lamenta (mãos na cabeça); chance clara perdida pesa mais.
      out.push(S(.5, () => { fire(ev); pose(plan.shooter, 'sad', plan.xg >= .25 || plan.post ? 1.6 : .9); }, { pace: .35 }));
      out.push(...goalKick(def));
      return out;
    }
    function goalKick(def) {
      const gk = keeper(def);
      return [
        S(1, () => { place(X(def, 5.5), Math.random() < .5 ? 40 : 60); d.poss = def; d.owner = null; }, { pace: 1.2, over: p => p === gk ? [d.ball.x - (def === 'home' ? 1 : -1), d.ball.y] : null, done: () => d.stepT > .5 && gk && meters(gk.x, gk.y, d.ball.x, d.ball.y) < 2.5 }),
        lazy(() => {
          if (gk) giveTo(gk); else d.poss = def;
          const mates = field(def).filter(p => U(def, p.x) > 35);
          const mate = mates.length ? weighted(mates, p => p.f + .2) : null;
          return mate ? [passTo(mate, null, { loft: 12 })] : [];
        }),
      ];
    }
    // Entrada pelo túnel: os dois times saem em fila da lateral de cá, param lado a lado no meio-campo,
    // acenam para a torcida e só então vão para a saída de bola.
    function entrance(side, opening = 0) {
      const order = new Map();
      const lineup = s => [...d.players.values()].filter(p => p.side === s).sort((a, b) => (b.keeper ? 1 : 0) - (a.keeper ? 1 : 0) || a.bu - b.bu);
      // Fila de frente para a câmera, paralela à lateral: o primeiro a sair vai mais longe do meio.
      const spot = p => { const n = Math.max(1, team(p.side).length), i = order.get(p.id) ?? 5; return [50 + (p.side === 'home' ? -1 : 1) * (3 + (n - 1 - i) * 3.1), 62]; };
      return [
        S(.01, () => {
          place(50, 50, false); d.owner = null; d.drib = null; d.flight = null; d.intro = true;
          for (const s of ['home', 'away']) lineup(s).forEach((p, i) => { order.set(p.id, i); p.x = 50 + (s === 'home' ? -1.4 : 1.4); p.y = 104 + i * 2.2; p.vx = p.vy = 0; });
          if (opening > 0) d.opening = { dur: opening, t0: d.t, skip: false };
        }),
        // Abertura da transmissão (opcional): vista aérea do estádio e do entorno, chegada das delegações.
        // Os jogadores seguem no vestiário; um toque na tela pula.
        ...(opening > 0 ? [S(opening, null, { pace: .2, over: p => [p.x, p.y], done: () => d.opening?.skip, end: () => { d.opening = null; } })] : []),
        S(9, null, { pace: .5, over: spot, done: () => d.stepT > 2 && arrived(spot) }),
        S(1.8, () => { for (const p of d.players.values()) pose(p, 'wave', 1.8); }, { pace: .3, over: spot }),
        S(.01, () => { d.intro = false; }),
        ...kickoff(side, 1.4),
      ];
    }
    function kickoff(side, dur = 1) {
      return [
        setPiece(dur + 1.6, () => { place(50, 50); d.poss = side; d.owner = null; d.drib = null; }, p => kickoffSpot(p, side), dur),
        lazy(() => {
          const taker = forwardMost(side);
          if (taker) giveTo(taker);
          const mates = field(side).filter(p => p !== taker && U(side, p.x) < 46);
          const mate = mates.length ? weighted(mates, p => 1 / (1 + meters(p.x, p.y, 50, 50))) : null;
          return mate ? [S(.25, null, { over: p => kickoffSpot(p, side) }), passTo(mate)] : [];
        }),
      ];
    }
    // Chute (com troca de passes antes). A construção vem do motor (`buildup`): os mesmos passes, o cruzamento,
    // o drible, o contra-ataque ou a tabelinha que levaram à finalização. Sem construção: jogada montada pela tática.
    function shotPlay(shot, outcome) {
      const side = shot?.side || outcome.side && (outcome.type === 'shot_saved' ? other(outcome.side) : outcome.side);
      const penalty = Boolean(shot?.data?.penalty || outcome?.data?.penalty);
      const shooter = P(shot?.player) || P(outcome.type === 'shot_saved' ? outcome.other : outcome.player) || forwardMost(side);
      if (!shooter) return [S(.2, () => { fire(shot); fire(outcome); })];
      d.shotTick = outcome.tick;
      if (penalty) { d.penaltyShot = shot; return [S(0, () => fire(shot)), ...penaltyPlay(side, shooter, outcome)]; }
      const assist = outcome.type === 'goal' ? P(outcome.data?.assist || outcome.other) : null;
      const header = Boolean(shot?.data?.header || outcome?.data?.header);
      const build = shot?.data?.buildup || outcome?.data?.buildup || null;
      const steps = [];
      const target = build?.at ? shotSpot(side, header, false, build.at) : null;
      // Bola já no último terço: só finaliza direto se o ponto do motor for respeitado.
      const ready = () => d.poss === side && ballU(side) >= 62 && ownerP()?.side === side;
      steps.push(S(0, () => fire(shot)));
      // Gol anulado por impedimento: a jogada mostra o finalizador recebendo à frente da linha da zaga.
      const offside = outcome?.type === 'goal_disallowed' && String(outcome.data?.reason || 'impedimento') === 'impedimento';
      steps.push(lazy(() => {
        if (offside) return offsideBuild(side, shooter, header);
        if (ready()) {
          const own = ownerP();
          if (own === shooter) return [];
          return [passTo(shooter, () => target || [shooter.x, shooter.y], { speed: 34, loft: header ? 6 : 0 })];
        }
        return buildPlay(side, shooter, assist, header, build);
      }));
      if (!offside && target) steps.push(lazy(() => {
        // Não transforma uma chance de dentro da área em um chute de 25 metros.
        // O atacante conduz até o ponto, sem teleportar bola/jogador nem congelar a defesa.
        const carry = lazy(() => {
          const distance = meters(shooter.x, shooter.y, target[0], target[1]);
          if (distance < 1.2 && atBall(shooter)) return [];
          return [reach(shooter), S(Math.max(.65, distance / 6 + .7), () => { giveTo(shooter); d.drib = { x: target[0], y: target[1] }; }, {
            pace: 1.2, done: () => d.stepT > .15 && meters(shooter.x, shooter.y, target[0], target[1]) < .8, end: () => { d.drib = null; }
          })];
        });
        if (ownerP() === shooter) return [carry];
        if (ownerP()?.side === side) return [passTo(shooter, () => target, { speed: 34, loft: header ? 6 : 0 }), carry];
        return [winBall(side), lazy(() => ownerP() === shooter ? [carry] : [passTo(shooter, () => target, { speed: 34 }), carry])];
      }));
      steps.push(strike(side, shooter, outcome, { shot }));
      return steps;
    }
    // Impedimento de verdade antes do gol anulado: a zaga segura a linha, o finalizador fica uns metros à frente do
    // último defensor e só então sai o passe (dá para ver na animação que ele estava adiantado).
    function offsideBuild(side, shooter, header) {
      const def = other(side);
      const hold = p => p.side === def && !p.keeper ? [p.x, p.y] : null;
      let spot = null, line = 0;
      return [
        winBall(side),
        progress(side, 56, 2),
        // Bola já colada na área (zaga recuada na pequena área): toca para trás e a linha sobe antes do lançamento.
        lazy(() => {
          const own = ownerP();
          if (!own || ballU(side) < 74) return [];
          const back = field(side).filter(p => p !== own && p !== shooter && U(side, p.x) < 68).sort((a, b) => U(side, b.x) - U(side, a.x))[0];
          return back ? [passTo(back, () => [back.x, back.y], { speed: 30 }), S(1.6, null, { pace: 1.1, done: () => d.stepT > .6 && onsideLine(side) < 84 })] : [];
        }),
        lazy(() => {
          const own = ownerP();
          if (own !== shooter) return [];
          const mate = field(side).filter(p => p !== shooter).sort((a, b) => meters(a.x, a.y, own.x, own.y) - meters(b.x, b.y, own.x, own.y))[0];
          return mate ? [passTo(mate, null, { speed: 30 })] : [];
        }),
        lazy(() => {
          d.offsideOk = true;
          line = onsideLine(side);
          spot = [X(side, clamp(line + rand(3, 4.5), 70, 94)), Y(side, header ? rand(40, 60) : rand(32, 68))];
          const own = ownerP();
          return [S(3.5, () => { d.drib = null; }, { pace: 1, over: p => p === shooter ? spot : p === own ? [p.x, p.y] : hold(p),
            done: () => d.stepT > .3 && U(side, shooter.x) > Math.max(line, onsideLine(side)) + 2 })];
        }),
        lazy(() => {
          // Ainda não passou da linha (lance apertado): o passe só sai quando ele estiver adiantado.
          if (U(side, shooter.x) < onsideLine(side) + 1.5) { spot = [X(side, clamp(onsideLine(side) + 3, 70, 92)), shooter.y]; return [S(2, null, { pace: 1.1, over: p => p === shooter ? spot : hold(p), done: () => U(side, shooter.x) > onsideLine(side) + 1.8 }), lazy(() => [offsidePass()])]; }
          return [offsidePass()];
        }),
      ];
      function offsidePass() {
          const to = [X(side, clamp(U(side, shooter.x) + 2.5, 70, 92)), spot[1]];
          return passTo(shooter, () => to, { held: true, speed: 34, loft: header ? 6 : 0, over: p => p === shooter ? to : hold(p) });
      }
    }
    // Ponto de finalização: cabeceio na pequena área/marca do pênalti; chute de fora às vezes.
    function shotSpot(side, header, far = false, at = null) {
      // Ponto real do chute no motor (dentro de limites seguros para a trajetória).
      if (at) {
        // Coordenadas percentuais do campo de 105 × 68 m. A área começa em 84,29%.
        const rawU = U(side, at[0]), rawV = V(side, at[1]);
        const boxU = 100 - 16.5 / 105 * 100, boxV = 40.32 / 68 * 50;
        const inside = rawU >= boxU && Math.abs(rawV - 50) <= boxV;
        const u = clamp(rawU, inside ? boxU + 2 : 64, 95), v = clamp(rawV, inside ? 50 - boxV + 2 : 5, inside ? 50 + boxV - 2 : 95);
        return [X(side, !inside && Math.abs(v - 50) <= boxV ? Math.min(u, boxU - 2) : u), Y(side, v)];
      }
      return header ? [X(side, rand(87, 93)), Y(side, rand(40, 60))] : far ? [X(side, rand(73, 79)), Y(side, rand(36, 64))] : [X(side, rand(80, 89)), Y(side, rand(33, 67))];
    }
    // Football Motion: cada construção do motor (cruzamento, infiltração, contra-ataque...) tem várias famílias de
    // jogada. A família só muda o desenho (de onde vem o passe, quem corre, se o cruzamento é antecipado ou da linha de
    // fundo); finalizador, garçom, cruzador, driblado e o ponto do chute continuam os do motor.
    function noteFamily(fam, link = false) { (d.plays ||= {})[fam] = (d.plays[fam] || 0) + 1; if (!link) { d.family = fam; d.familyT = d.t; } }
    function familyOf(kind, side, shooter, giver, crosser, header, at, far, chain) {
      const t = T(side), su = at ? U(side, at[0]) : null, opts = [];
      const add = (fam, w) => { if (w > 0) opts.push([fam, w * (fam === d.lastFamily ? .3 : 1)]); };
      if (kind === 'counter') { add('contra-ataque', 2); add('contra-lancamento', 1 + (t.passe === 3 ? 1 : 0)); add('contra-conducao', 1.1); }
      else if (kind === 'cross') {
        add('cruzamento-fundo', 2.2); add('cruzamento-antecipado', header ? 1.4 : .7);
        if (!header && (su == null || su < 88)) add('cruzamento-recuado', 1.4);
        if (switchMate(side, crosser, shooter)) add('inversao-cruzamento', .8 + (t.amplitude >= 4 ? .5 : 0));
        if (overlapHolder(side, crosser, shooter)) add('ultrapassagem', 1 + (crosser.f < .35 ? 1 : 0));
      } else if (kind === 'solo') { add('drible-corte', 2); add('arrancada', 1.2 + (wideMan(shooter) ? .6 : 0)); add('giro', shooter.f > .6 ? 1.2 : .5); }
      else if (kind === 'onetwo') { add('tabelinha', 2); add('tabela-dupla', 1 + (t.passe === 1 ? .6 : 0)); }
      else if (kind === 'through') { add('enfiada', 2); add('cobertura', 1 + (t.passe === 3 ? .6 : 0)); add('diagonal', field(side).some(p => p !== shooter && wideMan(p)) ? 1.2 : 0); }
      else if (kind === 'tiki') { add('toque-toque', 2); add('triangulacao', 1.5); }
      else if (far) { add('chute-de-fora', 2); if (giver && giver.f > shooter.f && !header) add('pivo', 1.3); }
      else {
        add('construcao', 2.2);
        if (giver && chain.some(p => p !== shooter && p !== giver)) add('terceiro-homem', 1.3);
        if (!giver && !header) add('sobra', .9);
      }
      const pick = opts.length ? weighted(opts, o => o[1])[0] : 'construcao';
      d.lastFamily = pick;
      return pick;
    }
    // Ponta do lado oposto ao cruzador (para a inversão antes do cruzamento) e companheiro aberto à frente do cruzador
    // no mesmo lado (ele segura a bola enquanto o lateral passa por fora).
    function switchMate(side, crosser, shooter) {
      if (!crosser) return null;
      return field(side).find(p => p !== crosser && p !== shooter && wideMan(p) && Math.sign(p.bv - 50) === -Math.sign(crosser.bv - 50) && p.f > .3) || null;
    }
    function overlapHolder(side, crosser, shooter) {
      if (!crosser || !wideMan(crosser)) return null;
      return field(side).filter(p => p !== crosser && p !== shooter && wideMan(p) && Math.sign(p.bv - 50) === Math.sign(crosser.bv - 50) && p.f > crosser.f + .1).sort((a, b) => b.f - a.f)[0] || null;
    }
    function buildPlay(side, shooter, assist, header, build) {
      const t = T(side), at = build?.at || null;
      let kind = build?.kind || pickKind(side, shooter, assist, header);
      const chain = (build?.passes || []).map(P).filter(p => p && p.side === side).slice(-4);
      const crosser = P(build?.crosser) || (kind === 'cross' ? (assist && wideMan(assist) ? assist : weighted(field(side).filter(p => p !== shooter && wideMan(p)), p => p.f + .3)) : null);
      const giver = assist && assist !== shooter ? assist : null;
      if (kind === 'cross' && !crosser) kind = 'build';
      if (kind === 'onetwo' && !giver) kind = 'build';
      // Construção normal: às vezes o chute é de fora da área (o ponto real do motor decide quando existe).
      const far = kind === 'build' && (at ? U(side, at[0]) < 80 : !giver && !header && Math.random() < .25);
      const fam = familyOf(kind, side, shooter, giver, crosser, header, at, far, chain);
      noteFamily(fam);
      const out = [winBall(side)];
      const relay = (list, opts = {}) => list.map(p => lazy(() => ownerP() === p ? [] : [passTo(p, null, opts)]));
      const toward = (p, spot, dur, extra = 0) => lazy(() => [dribble(p, clamp(U(side, spot[0]) - U(side, p.x), 2, 16), clamp(V(side, spot[1]) - V(side, p.y), -12, 12) + extra, dur)]);
      if (kind === 'counter') {
        // Contra-ataque: recupera e acelera em dois, três toques verticais até o atacante.
        const runners = chain.length ? chain : [forwardMost(side)].filter(Boolean);
        const spot = shotSpot(side, false, false, at);
        const run = p => p === shooter ? spot : null;
        out.unshift(S(.01, () => mark(d.ball.x, d.ball.y, 'spark', .9)));
        if (fam === 'contra-lancamento') {
          // Recuperou atrás e lança direto nas costas da zaga; o atacante domina em velocidade e leva até o chute.
          out.push(lazy(() => {
            if (ownerP() === shooter) return [toward(shooter, spot, .7)];
            const land = [X(side, clamp(U(side, spot[0]) - rand(8, 12), 58, 80)), clamp(spot[1] + (shooter.y - spot[1]) * .4, 15, 85)];
            return [passTo(shooter, () => land, { through: true, loft: rand(7, 9), over: run }), toward(shooter, spot, .6)];
          }));
          return out;
        }
        if (fam === 'contra-conducao') {
          // Quem roubou arranca com a bola pelo meio, atrai a marcação e solta no atacante.
          out.push(lazy(() => {
            const own = ownerP();
            if (!own) return [];
            if (own === shooter) return [dribble(shooter, rand(10, 14), (50 - V(side, shooter.y)) * .2, .7), toward(shooter, spot, .55)];
            return [dribble(own, rand(12, 17), (50 - V(side, own.y)) * .25, .85, run), passTo(shooter, () => spot, { through: true, speed: 34, over: run })];
          }));
          return out;
        }
        out.push(...relay(runners.filter(p => p !== shooter).slice(-2), { through: true, speed: 36 }));
        out.push(lazy(() => ownerP() === shooter ? [dribble(shooter, rand(8, 14), rand(-5, 5), .6)] : [passTo(shooter, () => spot, { through: true, speed: 36, over: run })]));
        return out;
      }
      out.push(progress(side, kind === 'tiki' ? 70 : 60, kind === 'tiki' ? 7 : 3 + (t.abordagem === 1 ? 2 : 0) - (t.abordagem === 3 ? 1 : 0)));
      // Se os passes da tática acabaram com a bola ainda no campo de defesa, ela avança mais um pouco antes do último
      // passe: nada de bola saindo da própria área direto para a área adversária.
      out.push(progress(side, 48, 4));
      if (chain.length && fam !== 'terceiro-homem') out.push(...relay(chain.filter(p => p !== shooter && p !== crosser && p !== giver).slice(-2)));
      if (kind === 'cross') {
        // Cruzamento: o ponta leva até perto da linha de fundo e cruza (alto para o cabeceio, rasteiro para o chute).
        const flankV = V(side, crosser.y) < 50 ? rand(5, 12) : rand(88, 95), flank = Y(side, flankV);
        let spot = shotSpot(side, header, false, at);
        if (fam === 'cruzamento-recuado' && !at) spot = [X(side, rand(80, 85)), Y(side, rand(40, 60))];
        const runIn = p => p === shooter ? spot : null;
        const ball = (extra = {}) => passTo(shooter, () => spot, { loft: header ? rand(5.5, 8) : build?.low === false ? 4 : rand(0, 1), speed: header ? LOFT : 33, over: runIn, ...extra });
        const attack = S(.01, () => { d.runner = shooter; d.runTo = spot; });
        if (fam === 'ultrapassagem') {
          // O ponta segura aberto, o lateral passa por fora em velocidade e recebe na frente para cruzar.
          const holder = overlapHolder(side, crosser, shooter);
          out.push(lazy(() => ownerP() === holder ? [] : [passTo(holder, () => [X(side, rand(62, 68)), Y(side, flankV < 50 ? flankV + 9 : flankV - 9)])]));
          out.push(lazy(() => {
            const lane = () => [X(side, Math.min(onsideLine(side) - 1, 80)), flank];
            return [S(1.1, () => { d.drib = null; }, { pace: 1, over: p => p === crosser ? lane() : p === holder ? [holder.x, holder.y] : null,
              done: () => d.stepT > .45 && U(side, crosser.x) > U(side, holder.x) + 1.5 })];
          }));
          out.push(lazy(() => [passTo(crosser, () => [X(side, clamp(U(side, crosser.x) + rand(6, 9), 70, 86)), flank], { through: true, speed: 30 })]));
          out.push(attack, lazy(() => [dribble(crosser, rand(3, 6), 0, .45)]), lazy(() => [ball()]));
          return out;
        }
        if (fam === 'inversao-cruzamento') {
          // Inverte o lado: a bola vai para o ponta do lado contrário, que lança na diagonal para o cruzador.
          const far = switchMate(side, crosser, shooter);
          out.push(lazy(() => ownerP() === far ? [] : [passTo(far)]));
          out.push(lazy(() => [passTo(crosser, () => [X(side, rand(68, 76)), flank], { loft: 8 })]));
          out.push(attack, lazy(() => [dribble(crosser, rand(4, 8), 0, .55)]), lazy(() => [ball()]));
          return out;
        }
        if (fam === 'cruzamento-antecipado') {
          // Cruzamento antecipado: o ponta recebe na intermediária e já manda para a área (sem ir à linha de fundo).
          out.push(lazy(() => ownerP() === crosser ? [] : [passTo(crosser, () => [X(side, rand(62, 70)), flank])]));
          out.push(attack, lazy(() => [ball(header ? { loft: rand(7, 9.5) } : { loft: 1.5, speed: 31 })]));
          return out;
        }
        if (fam === 'cruzamento-recuado') {
          // Vai até a linha de fundo, entra na área pela ponta e toca para trás, rasteiro, para quem chega de frente.
          out.push(lazy(() => ownerP() === crosser ? [] : [passTo(crosser, () => [X(side, rand(74, 80)), flank], { through: true })]));
          out.push(attack);
          out.push(lazy(() => [dribble(crosser, 88 - U(side, crosser.x), (flankV < 50 ? 22 : 78) - V(side, crosser.y), .8)]));
          out.push(lazy(() => [ball({ loft: 0, speed: 30 })]));
          return out;
        }
        out.push(lazy(() => ownerP() === crosser ? [] : [passTo(crosser, () => [X(side, rand(70, 78)), flank], { through: Math.random() < .5 })]));
        // O finalizador começa a atacar o espaço enquanto o ponta leva a bola (vindo de trás, sai mais cedo).
        out.push(attack);
        out.push(lazy(() => [dribble(crosser, rand(8, 14), 0, .7)]));
        out.push(lazy(() => [ball()]));
        return out;
      }
      if (kind === 'solo') {
        const foe = P(build?.dribbled) || null;
        out.push(lazy(() => ownerP() === shooter ? [] : [passTo(shooter)]));
        if (fam === 'arrancada') {
          // Arrancada: passa por dois marcadores em velocidade e chega na cara do gol.
          out.push(lazy(() => {
            const first = foe || nearest(field(other(side)), shooter.x, shooter.y);
            const cut = V(side, shooter.y) < 50 ? 1 : -1;
            let second = null;
            return [
              dribble(shooter, rand(7, 10), cut * rand(2, 5), .55),
              S(.3, () => { if (first) pose(first, 'slide', .6); }, { pace: 1, over: p => p === first ? [shooter.x, shooter.y] : null }),
              dribble(shooter, rand(6, 9), -cut * rand(3, 6), .5),
              lazy(() => { second = nearest(field(other(side)).filter(p => p !== first), shooter.x, shooter.y); return [S(.3, () => { if (second) pose(second, 'block', .5); }, { pace: 1, over: p => p === second ? [shooter.x + (side === 'home' ? 1.2 : -1.2), shooter.y] : null })]; }),
              dribble(shooter, rand(4, 7), cut * rand(2, 5), .45),
              S(.01, () => { if (first) pose(first, 'down', .8); }),
            ];
          }));
          return out;
        }
        if (fam === 'giro') {
          // De costas para o gol: o zagueiro encosta, ele gira para o outro lado e finaliza.
          out.push(lazy(() => {
            const marker = foe || nearest(field(other(side)), shooter.x, shooter.y);
            const turn = V(side, shooter.y) < 50 ? 1 : -1;
            return [
              S(.4, null, { pace: 1, over: p => p === marker ? [shooter.x - (side === 'home' ? 1.1 : -1.1), shooter.y] : p === shooter ? [shooter.x, shooter.y] : null }),
              S(.01, () => { if (marker) pose(marker, 'block', .5); }),
              dribble(shooter, rand(2, 3.5), turn * rand(6, 9), .4),
              dribble(shooter, rand(3, 5), 0, .35),
            ];
          }));
          return out;
        }
        // Jogada individual: recebe, encara o marcador, corta e finaliza.
        out.push(lazy(() => {
          const marker = foe || nearest(field(other(side)), shooter.x, shooter.y);
          const cut = V(side, shooter.y) < 50 ? rand(4, 9) : -rand(4, 9);
          return [
            dribble(shooter, rand(4, 7), 0, .45),
            S(.35, () => { if (marker) pose(marker, Math.random() < .5 ? 'slide' : 'block', .6); }, { pace: 1, over: p => p === marker ? [shooter.x + (side === 'home' ? 1.5 : -1.5), shooter.y] : null }),
            dribble(shooter, rand(5, 8), cut, .55),
            S(.01, () => { if (marker) pose(marker, 'down', .8); }),
          ];
        }));
        return out;
      }
      if (kind === 'onetwo') {
        // Tabelinha: toca no companheiro, passa pelo marcador e recebe de volta na frente (na dupla, duas vezes).
        const spot = shotSpot(side, false, false, at);
        out.push(lazy(() => ownerP() === shooter ? [] : [passTo(shooter)]));
        if (fam === 'tabela-dupla') {
          out.push(lazy(() => [passTo(giver, null, { speed: 32 })]));
          out.push(lazy(() => { const mid = [X(side, clamp(U(side, shooter.x) + rand(5, 8), 30, onsideLine(side) - 1)), clamp(shooter.y + rand(-4, 4), 8, 92)]; return [passTo(shooter, () => mid, { first: true, speed: 32, over: p => p === shooter ? mid : null })]; }));
          out.push(lazy(() => [passTo(giver, null, { first: true, speed: 32 })]));
        } else out.push(lazy(() => [passTo(giver, null, { speed: 32 })]));
        out.push(lazy(() => [passTo(shooter, () => spot, { first: true, speed: 34, over: p => p === shooter ? spot : null })]));
        return out;
      }
      if (kind === 'through') {
        // Infiltração: passe nas costas da defesa e o atacante sai na cara do gol (rasteiro, por cobertura ou em diagonal).
        const spot = at ? shotSpot(side, false, false, at) : [X(side, rand(84, 90)), Y(side, rand(38, 62))];
        const run = p => p === shooter ? spot : null;
        if (fam === 'diagonal') {
          const wide = giver && wideMan(giver) ? giver : weighted(field(side).filter(p => p !== shooter && wideMan(p)), p => p.f + .2);
          if (wide) out.push(lazy(() => ownerP() === wide ? [] : [passTo(wide)]));
          out.push(lazy(() => [passTo(shooter, () => spot, { through: true, loft: rand(1.5, 3), speed: 30, over: run })]));
          return out;
        }
        if (fam === 'cobertura') { out.push(lazy(() => [passTo(shooter, () => spot, { through: true, loft: rand(5, 7), speed: 25, over: run })])); return out; }
        out.push(lazy(() => [passTo(shooter, () => spot, { through: true, loft: 0, speed: 31, over: run })]));
        return out;
      }
      if (fam === 'triangulacao') {
        // Triangulação perto da área: três toques de primeira entre três jogadores antes do último passe.
        out.push(lazy(() => {
          const own = ownerP();
          if (!own) return [];
          const near = field(side).filter(p => p !== own && p !== shooter && meters(p.x, p.y, own.x, own.y) < 20).sort((a, b) => meters(a.x, a.y, own.x, own.y) - meters(b.x, b.y, own.x, own.y));
          if (near.length < 2) return [];
          return [passTo(near[0], null, { first: true, speed: 30 }), passTo(near[1], null, { first: true, speed: 30 }), passTo(near[0], null, { first: true, speed: 30 })];
        }));
      }
      const spot = shotSpot(side, header, far, at);
      const runIn = p => p === shooter ? spot : null;
      if (fam === 'pivo') {
        // Pivô: o centroavante vem buscar de costas, escora de primeira e quem chega de frente bate de fora.
        out.push(lazy(() => ownerP() === shooter ? [] : [passTo(shooter)]));
        out.push(lazy(() => { const wall = [X(side, clamp(U(side, spot[0]) + rand(4, 7), 60, onsideLine(side) - 1)), clamp(spot[1] + rand(-6, 6), 15, 85)]; return [passTo(giver, () => wall, { speed: 30, over: p => p === giver ? wall : null })]; }));
        out.push(lazy(() => [passTo(shooter, () => spot, { first: true, speed: 24, over: runIn })]));
        return out;
      }
      if (fam === 'terceiro-homem') {
        // Terceiro homem: A toca para B e o finalizador já arranca; B devolve de primeira no espaço.
        const third = chain.filter(p => p !== shooter && p !== giver).slice(-1)[0];
        if (third) out.push(lazy(() => ownerP() === third ? [] : [passTo(third)]));
        out.push(lazy(() => ownerP() === giver ? [] : [passTo(giver, null, { over: runIn })]));
        out.push(lazy(() => [passTo(shooter, () => spot, { first: true, over: runIn })]));
        return out;
      }
      if (fam === 'sobra') {
        // Sobra: bola levantada na área, o zagueiro afasta de cabeça e ela cai para quem chega de frente.
        out.push(lazy(() => {
          const own = ownerP(), def = other(side);
          const head = nearest(field(def), X(side, 90), 50);
          if (!own || own === shooter || !head) return [passTo(shooter, () => spot, { over: runIn })];
          const drop = [X(side, rand(88, 92)), clamp(head.y + rand(-3, 3), 36, 64)];
          const lob = S(0, () => { kick(drop[0], drop[1], { loft: 7, side, z1: 1.9 }); pose(own, 'kick', .25); }, { flight: true, over: p => p === head ? drop : p === shooter ? spot : null });
          const clear = S(0, () => { pose(head, 'header', .4); kick(spot[0], spot[1], { loft: 3.5, to: shooter.id, side, z0: 1.9, speed: LOFT, minDur: Math.min(meters(d.ball.x, d.ball.y, spot[0], spot[1]) / 15, meters(shooter.x, shooter.y, spot[0], spot[1]) / (RUN * .95) + .1) }); }, { flight: true, over: runIn });
          // Quem levanta espera o finalizador se aproximar da entrada da área antes de cruzar.
          const look = S(1.8, () => { d.drib = null; }, { pace: 1, over: p => p === own ? [own.x, own.y] : p === shooter ? spot : null, done: () => d.stepT > .2 && meters(shooter.x, shooter.y, spot[0], spot[1]) < 12 });
          return [look, lob, clear];
        }));
        return out;
      }
      // Construção normal: o garçom de verdade dá o último passe.
      if (giver) out.push(lazy(() => ownerP() === giver ? [] : [passTo(giver)]));
      out.push(lazy(() => {
        const now = ownerP();
        if (now === shooter) return [dribble(shooter, far ? 4 : 6, 0, .5)];
        return [passTo(shooter, () => spot, { over: runIn, loft: header ? 6 : Math.random() < .2 ? 3 : 0 })];
      }));
      return out;
    }
    // Sem construção do motor (partida antiga): escolhe uma jogada pela tática e pelo lance.
    function pickKind(side, shooter, assist, header) {
      const t = T(side);
      if (header) return 'cross';
      return weighted(['build', 'cross', 'solo', 'onetwo', 'through', 'tiki', 'counter'], k => ({
        build: 3, cross: t.corredor === 3 ? 2.6 : 1, solo: .9 + (t.passe === 3 ? .3 : 0), onetwo: assist ? 1.2 : 0,
        through: .6 + (t.profundidade - 3) * .4, tiki: t.passe === 1 || t.abordagem === 1 ? 1.6 : .2, counter: t.aoRecuperar === 'contra-ataque' || t.abordagem === 3 ? 1 : .25,
      })[k]);
    }
    function penaltyPlay(side, shooter, outcome) {
      const def = other(side), gk = keeper(def), spotX = X(side, 89.5);
      let order = null;
      const outside = p => {
        if (p === shooter) return [X(side, 86.5), 50];
        if (p === gk) return [X(side, 99.6), 50];
        if (p.keeper) return null;
        if (!order) order = [...d.players.values()].filter(q => !q.keeper && q !== shooter).sort((a, b) => a.y - b.y);
        const i = order.indexOf(p), n = Math.max(1, order.length - 1);
        return [X(side, 73 + (i % 3) * 3.2 + (p.seed % 1) * 1.5), 16 + i / n * 68];
      };
      return [
        // Goleiro cobrador (só quando o motor escolhe um goleiro batedor): ele sai da área dele para bater.
        setPiece(shooter.keeper ? 6 : 3.2, () => { place(spotX, 50); d.poss = side; d.owner = null; mark(spotX, 50, 'spot', 1.2, 'Pênalti'); d.freeKeeper = shooter.keeper ? shooter.id : null; }, outside, 1.1),
        S(.5, null, { pace: .4, over: outside }),
        S(.55, null, { pace: .9, over: p => p === shooter ? [spotX - (side === 'home' ? 1 : -1), 50] : outside(p) }),
        strike(side, shooter, outcome, { penalty: true, shot: d.penaltyShot, over: p => p === shooter ? null : outside(p) }),
      ];
    }

    // ---------- bolas paradas ----------
    // Escanteio só nasce de um lance de ataque de quem vai cobrar: se a bola não está lá, o time chega ao último terço
    // e um defensor desvia (cruzamento ou chute travado) pela própria linha de fundo. Nunca o próprio time "chuta para trás".
    function cornerPlay(ev, next) {
      const side = ev.side, def = other(side);
      const lead = lazy(() => {
        const near = U(side, d.ball.x) > 97 || (d.flight && U(side, d.flight.tx) > 99);
        if (near) return [];
        return [
          winBall(side),
          progress(side, 78, 3),
          lazy(() => {
            const own = ownerP();
            if (!own || own.side !== side) return [];
            const top = V(side, own.y) < 50;
            const flank = top ? rand(18, 34) : rand(66, 82);
            return [
              dribble(own, rand(4, 8), (flank - V(side, own.y)) * .25, .55),
              // Escanteio só sai com a bola tocando em quem defende: o zagueiro trava o cruzamento/chute e ela sai pela
              // linha de fundo, ou o goleiro espalma para fora. Atacante nunca chuta sozinho para fora e ganha escanteio.
              lazy(() => {
                const gk = keeper(def), shooter = ownerP();
                const byKeeper = gk && U(side, d.ball.x) > 70 && Math.random() < .4;
                const outTo = () => [X(side, rand(101.5, 103.5)), Y(side, top ? rand(4, 22) : rand(78, 96))];
                if (byKeeper) {
                  // Chute no canto; o goleiro voa e espalma para a linha de fundo.
                  const sv = top ? rand(43, 46) : rand(54, 57), save = [X(side, 98.6), Y(side, sv)];
                  return [
                    S(0, () => { if (shooter) pose(shooter, 'kick', .3); gk.dash = save; pose(gk, 'dive', .8); kick(save[0], save[1], { speed: SHOT * .9, side, shot: true, z0: 0, z1: rand(.4, 1.6), minDur: meters(gk.x, gk.y, save[0], save[1]) / (RUN * 1.5) + .08 }); },
                      { flight: true, pace: 1.4, over: p => p === gk ? gk.dash : null, end: () => { gk.dash = null; } }),
                    S(0, () => { mark(d.ball.x, d.ball.y, 'glove', 1); const [x, y] = outTo(); kick(x, y, { speed: 16, loft: 1.5, side: def, z0: d.ball.z || .8 }); }, { flight: true }),
                    S(.3, null, { pace: .5 }),
                  ];
                }
                const blocker = nearest(field(def), d.ball.x + (side === 'home' ? 3 : -3), d.ball.y);
                if (!blocker) return [];
                // O defensor fecha a linha; a bola bate nele e desvia para fora.
                const meet = () => [d.ball.x + (side === 'home' ? 2.2 : -2.2), d.ball.y + (V(side, d.ball.y) < 50 ? -.6 : .6)];
                let at = null;
                return [
                  S(.5, () => { at = meet(); }, { pace: 1, over: p => p === blocker ? at : null, done: () => d.stepT > .15 && meters(blocker.x, blocker.y, at[0], at[1]) < 1.2 }),
                  S(0, () => {
                    const own = ownerP();
                    if (own) pose(own, 'kick', .3);
                    kick(blocker.x, blocker.y, { speed: 26, side });
                  }, { flight: true, over: p => p === blocker ? [blocker.x, blocker.y] : null }),
                  S(0, () => {
                    pose(blocker, Math.random() < .5 ? 'block' : 'slide', .6);
                    mark(d.ball.x, d.ball.y, 'spark', .6);
                    const [x, y] = outTo(); kick(x, y, { speed: 15, loft: rand(0, 1.5), side: def });
                  }, { flight: true }),
                  S(.3, null, { pace: .5 }),
                ];
              }),
            ];
          }),
        ];
      });
      return [lead, lazy(() => cornerCore(ev, next))];
    }
    function cornerCore(ev, next) {
      const side = ev.side, def = other(side);
      const header = next && next.type === 'shot' && next.side === side && !next.data?.penalty ? P(next.player) : null;
      const taker = P(ev.player) && P(ev.player) !== header ? P(ev.player) : field(side).sort((a, b) => a.f - b.f)[Math.floor(field(side).length / 2)];
      const top = d.ball.y < 50;
      const fx = X(side, 99.2), fy = top ? 1.6 : 98.4;
      let spots = null;
      const setup = p => {
        if (!spots) {
          spots = new Map();
          const att = field(side).filter(q => q !== taker).sort((a, b) => b.f - a.f);
          if (header && !att.slice(0, 5).includes(header)) { att.splice(att.indexOf(header), 1); att.unshift(header); }
          att.forEach((q, i) => {
            if (i < 5) spots.set(q.id, [X(side, rand(87, 95)), Y(side, 38 + i * 6 + rand(-2, 2))]);
            else if (i < 7) spots.set(q.id, [X(side, 76), Y(side, i === 5 ? 34 : 66)]);
            else spots.set(q.id, [X(side, 50 + i * 1.5), Y(side, 30 + (i % 3) * 20)]);
          });
          const mark5 = att.slice(0, 5);
          field(def).sort((a, b) => a.f - b.f).forEach((q, i) => {
            if (i < mark5.length) { const s = spots.get(mark5[i].id); spots.set(q.id, [s[0] + (side === 'home' ? 1.6 : -1.6), s[1] + rand(-1.5, 1.5)]); }
            else if (i < 8) spots.set(q.id, [X(side, i === 5 ? 98 : i === 6 ? 92 : 84), Y(side, i === 5 ? (top ? 44 : 56) : 50 + (i - 6) * 10)]);
            else spots.set(q.id, [X(side, 70), Y(side, 50)]);
          });
        }
        if (p === taker) return [fx + (side === 'home' ? .8 : -.8), top ? fy - .2 : fy + .2];
        if (p.keeper) return p.side === def ? [X(side, 99.2), 50] : null;
        return spots.get(p.id) || null;
      };
      const steps = [
        setPiece(3.2, () => { place(fx, fy); d.poss = side; d.owner = null; fire(ev); mark(fx, top ? 4 : 96, 'corner', 1.4); }, setup, 1),
        S(.35, () => { if (taker) giveTo(taker); }, { over: setup, pace: .6 }),
      ];
      const aimX = X(side, rand(89, 94)), aimY = Y(side, rand(42, 58));
      if (header) {
        steps.push(lazy(() => [passTo(header, () => [aimX, aimY], { loft: 9, speed: 24, over: p => p === header ? [aimX, aimY] : setup(p) })]));
      } else {
        const clearer = () => nearest(field(def), aimX, aimY);
        steps.push(lazy(() => { const c = clearer(); return c ? [passTo(c, () => [aimX, aimY], { loft: 9, speed: 24, over: p => p === c ? [aimX, aimY] : setup(p) })] : []; }));
        steps.push(lazy(() => {
          const c = ownerP();
          if (!c) return [collect(def)];
          return [S(0, () => { kick(X(def, rand(40, 58)), rand(15, 85), { loft: 10, side: def }); pose(c, 'kick', .3); }, { flight: true }), collect(Math.random() < d.share ? 'home' : 'away')];
        }));
      }
      return steps;
    }
    function freeKickWall(attSide, kicker) {
      const def = other(attSide), gx = X(attSide, 100), gy = 50;
      const bx = d.ball.x, by = d.ball.y;
      const dist = meters(bx, by, gx, gy) || 1, ux = (gx - bx) * MX / dist, uy = (gy - by) * MY / dist;
      const wx = bx + ux * 9.15 / MX, wy = by + uy * 9.15 / MY;
      const wall = field(def).sort((a, b) => meters(a.x, a.y, wx, wy) - meters(b.x, b.y, wx, wy)).slice(0, 4);
      const box = field(attSide).filter(p => p !== kicker).sort((a, b) => b.f - a.f).slice(0, 4);
      const fn = p => {
        const w = wall.indexOf(p);
        if (w >= 0) return [wx - uy * (w - 1.5) * .9 / MX, wy + ux * (w - 1.5) * .9 / MY];
        if (p === kicker) return [bx - ux * 2.2 / MX, by - uy * 2.2 / MY];
        const b = box.indexOf(p);
        if (b >= 0) return [X(attSide, 87 + (b % 2) * 3), Y(attSide, 38 + b * 8)];
        if (p.keeper && p.side === def) return [X(attSide, 99.3), 50 + (by - 50) * .12];
        return null;
      };
      // Spray: linha da barreira a 9,15 m e a marca da bola.
      fn.spray = { ball: [bx, by], a: [wx - uy * 2.6 / MX, wy + ux * 2.6 / MY], b: [wx + uy * 2.6 / MX, wy - ux * 2.6 / MY] };
      return fn;
    }
    function foulPlay(ev, next) {
      const side = ev.side, victimSide = other(side);
      // Cartões logo depois da falta saem no mesmo apito.
      const cards = [];
      while (d.queue.length && CARDS.has(d.queue[0].type)) cards.push(d.queue.shift());
      const penalty = next && next.type === 'shot' && next.side === victimSide && next.data?.penalty;
      const freeShot = next && next.type === 'shot' && next.side === victimSide && !penalty ? P(next.player) : null;
      let victim = null, fouler = null, setup = null;
      const steps = [winBall(victimSide)];
      // Pênalti: a jogada chega na área antes da falta. Falta seguida de chute: falta perigosa, perto da área.
      if (penalty || freeShot) steps.push(progress(victimSide, penalty ? 70 : 64, 4));
      if (penalty || freeShot) steps.push(lazy(() => {
        const own = ownerP();
        if (!own) return [];
        const spot = penalty ? { x: X(victimSide, rand(87, 91)), y: Y(victimSide, rand(38, 62)) } : { x: X(victimSide, rand(70, 76)), y: Y(victimSide, rand(30, 70)) };
        return [S(2.6, () => { d.drib = spot; }, { pace: 1.35, done: () => meters(own.x, own.y, spot.x, spot.y) < 2, end: () => { d.drib = null; } })];
      }));
      steps.push(lazy(() => {
        victim = ownerP() || nearest(field(victimSide), d.ball.x, d.ball.y);
        fouler = nearest(field(side), d.ball.x, d.ball.y);
        // Falta comum (sem pênalti no motor) nunca acontece dentro da grande área de quem sofre: lá seria pênalti.
        // Se a bola está na área, quem a conduz sai dela e a falta é na entrada da área.
        const edge = 100 - 19.5 / MX;
        const goTo = () => {
          if (!victim) return null;
          let u = clamp(U(victimSide, victim.x) + 3, 3, 95), y = victim.y;
          if (!penalty && (inArea(victimSide, X(victimSide, u), y) || inArea(victimSide, victim.x, victim.y))) u = Math.min(u, edge);
          return { x: X(victimSide, u), y };
        };
        const out = !penalty && victim && inArea(victimSide, d.ball.x, d.ball.y)
          ? [S(1.4, () => { d.drib = goTo(); }, { pace: .9, done: () => !inArea(victimSide, d.ball.x, d.ball.y) && d.stepT > .2 })] : [];
        return [...out, S(.6, () => { if (victim) d.drib = goTo(); }, {
          pace: .6, over: p => p === fouler && victim ? [victim.x, victim.y] : null,
          done: () => fouler && victim && meters(fouler.x, fouler.y, victim.x, victim.y) < 1.5,
        })];
      }));
      steps.push(S(1.05, () => {
        d.drib = null; d.owner = null;
        // Garantia: falta sem pênalti é marcada fora da área (a bola vai para a entrada da área se ainda estiver nela).
        if (!penalty && inArea(victimSide, d.ball.x, d.ball.y)) place(X(victimSide, 100 - 19.5 / MX), d.ball.y);
        pose(victim, 'down', 1.4 + cards.length * .9);
        refTo(d.ball.x + (d.ball.x > 50 ? -2.5 : 2.5), d.ball.y + (d.ball.y < 50 ? 3.5 : -3.5), 1.6 + cards.length * 1.2); d.ref.pose = 'point'; d.ref.poseUntil = d.t + 1;
        mark(d.ball.x, d.ball.y, penalty ? 'spot' : 'hand', 1.2, penalty ? 'Pênalti!' : '');
        fire(ev);
      }, { pace: .3 }));
      for (const card of cards) steps.push(...cardPlay(card));
      if (penalty) return steps;
      steps.push(lazy(() => {
        const bu = ballU(victimSide);
        const kicker = freeShot || victim || nearest(field(victimSide), d.ball.x, d.ball.y);
        if (bu >= 64 && kicker) {
          setup = freeKickWall(victimSide, kicker);
          return [setPiece(3, () => { d.poss = victimSide; pose(victim, '', 0); d.spray = { ...setup.spray, t0: d.t + .7, until: d.t + 16 }; refTo(setup.spray.a[0], setup.spray.a[1] + 1.2, 2.6); d.ref.pose = 'spray'; d.ref.poseUntil = d.t + 2.2; }, p => setup(p), .9),
            S(.45, () => giveTo(kicker), { pace: .5, over: p => p === kicker ? null : setup(p) }),
            ...(freeShot ? [] : [lazy(() => {
              const mates = field(victimSide).filter(p => p !== kicker && U(victimSide, p.x) > 80);
              const mate = mates.length ? mates[Math.floor(Math.random() * mates.length)] : null;
              const clear = nearest(field(side), X(victimSide, 92), 50);
              if (!mate || !clear) return [];
              return [passTo(clear, () => [X(victimSide, 91), Y(victimSide, rand(42, 58))], { loft: 8 }), lazy(() => [S(0, () => { kick(X(side, rand(40, 55)), rand(20, 80), { loft: 9, side }); }, { flight: true }), collect(Math.random() < .5 ? side : victimSide)])];
            })]),
          ];
        }
        return [S(.45, () => { if (kicker) giveTo(kicker); }, { pace: .8 })];
      }));
      return steps;
    }
    function offsidePlay(ev) {
      const side = ev.side, def = other(side);
      let runner = null;
      return [
        winBall(side),
        lazy(() => {
          const own = ownerP();
          runner = field(side).filter(p => p !== own).sort((a, b) => U(side, b.x) - U(side, a.x))[0];
          if (!runner || !own) return [];
          const line = Math.max(...field(def).map(p => U(side, p.x)), 70);
          const spotU = clamp(line + 3, 72, 94), spotV = clamp(V(side, runner.y), 20, 80);
          // Impedimento de verdade (mandado pelo motor): aqui o atacante pode estar à frente da linha no passe.
          d.offsideOk = true;
          return [passTo(runner, () => [X(side, spotU), Y(side, spotV)], { over: p => p === runner ? [X(side, spotU), Y(side, spotV)] : null })];
        }),
        S(.95, () => { d.offsideOk = false; d.owner = null; mark(d.ball.x, d.ball.y < 50 ? 3 : 97, 'flag', 1.2); fire(ev); }, { pace: .3 }),
        lazy(() => { const taker = nearest(field(def), d.ball.x, d.ball.y); return taker ? [S(.6, () => { d.poss = def; }, { over: p => p === taker ? [d.ball.x, d.ball.y] : null, end: () => giveTo(taker) })] : []; }),
      ];
    }
    function cardPlay(ev) {
      const p = P(ev.player);
      return [S(.95, () => {
        d.owner = null; d.drib = null;
        if (p) { p.card = ev.type === 'red' ? 'r' : 'y'; p.cardUntil = d.t + 1.8; refTo(p.x + (p.x > 50 ? -2 : 2), p.y + (p.y < 50 ? 2.5 : -2.5), 1.8); }
        d.ref.show = ev.type === 'red' ? 'r' : 'y'; d.ref.showUntil = d.t + 1.6;
        if (p) mark(p.x, p.y, ev.type === 'red' ? 'red' : 'yellow', 1.3);
        fire(ev);
      }, { pace: .3 })];
    }
    function injuryPlay(ev) {
      const p = P(ev.player);
      if (!p) return [S(1.2, () => { d.owner = null; d.drib = null; fire(ev); }, { pace: .25 })];
      // Substituição dele já na fila (CPU troca o lesionado na hora): sai de maca. Senão é atendido e continua.
      const out = d.queue.some(q => q.type === 'sub' && q.other === ev.player);
      const bench = p.side === 'home' ? 67 : 33;
      const hold = q => q.keeper ? null : [q.x, q.y];
      return [
        S(1.2, () => {
          d.owner = null; d.drib = null; pose(p, 'down', 60); mark(p.x, p.y, 'medic', 1.2); fire(ev);
          refTo(p.x + (p.x > 50 ? -2.5 : 2.5), p.y + (p.y < 50 ? 2.5 : -2.5), 8);
          d.medics = { pid: p.id, side: p.side, bench, phase: 'in', stretcher: out, list: [{ x: bench - 1.4, y: 103.4 }, { x: bench + 1.4, y: 103.4 }] };
        }, { pace: .25, over: hold }),
        S(14, null, { pace: .2, over: hold, done: () => d.medics?.phase !== 'in' }), // espera os médicos chegarem
        S(1.6, null, { pace: .2, over: hold }),
        ...(out ? [
          S(.2, () => { p.stretcher = true; if (d.medics) d.medics.phase = 'carry'; }, { pace: .2, over: hold }),
          S(4, null, { pace: .25, over: hold, done: () => !d.medics || d.medics.phase !== 'carry' }),
        ] : [S(.7, () => { pose(p, '', 0); if (d.medics) d.medics.phase = 'back'; }, { pace: .3 })]),
      ];
    }
    function whistle(ev, pace = .25) {
      return [S(1, () => { d.owner = null; d.drib = null; mark(50, 50, 'whistle', 1.2); fire(ev); }, { pace, over: p => p.keeper ? null : [p.x, p.y] })];
    }

    // ---------- fila ----------
    function playFor(ev, next) {
      switch (ev.type) {
        case 'shot': {
          // A finalização só anda junto com o resultado (gol, defesa, fora...).
          if (next && SHOT_OUTCOMES.has(next.type)) { d.queue.splice(d.queue.indexOf(next), 1); return shotPlay(ev, next); }
          return [S(.05, () => fire(ev))];
        }
        case 'penalty_miss':
          // O motor manda "pênalti perdido" junto com a defesa/chute para fora do mesmo lance: não é outro chute.
          if (ev.tick === d.shotTick) return [S(.05, () => fire(ev))];
          return shotPlay(null, ev);
        case 'goal': case 'shot_saved': case 'shot_off': case 'shot_blocked': case 'goal_disallowed':
          return shotPlay(null, ev);
        case 'corner': return cornerPlay(ev, next);
        case 'foul': return foulPlay(ev, next);
        case 'offside': return offsidePlay(ev);
        case 'yellow': case 'red': return cardPlay(ev);
        case 'injury': return injuryPlay(ev);
        case 'kickoff': return [S(.05, () => fire(ev)), ...kickoff(ev.side || 'home', .8)];
        case 'second_half': return [S(.05, () => fire(ev)), ...kickoff(ev.side || other(d.kickSide), 1)];
        case 'half_time': case 'extra_half': return whistle(ev);
        case 'full_time': return [...whistle(ev), S(.05, () => {
          d.ended = d.t; d.owner = null; d.drib = null; d.flight = null; place(50, 50, false);
          const sc = d.score || { home: 0, away: 0 };
          d.endResult = { winner: sc.home > sc.away ? 'home' : sc.away > sc.home ? 'away' : null };
          for (const p of d.players.values()) p.endPose = false;
        })];
        default: return [S(.05, () => fire(ev))];
      }
    }
    // Lances menores além do limite viram só texto (na sua vez); finalizações, desfechos, pênaltis, substituições,
    // expulsões e apitos nunca são pulados.
    function compact(max) {
      let animated = 0;
      for (const item of d.queue) if (!item.textOnly) animated++;
      if (animated > max) for (const item of d.queue) {
        if (!item.textOnly && !['shot', 'penalty_miss', 'half_time', 'full_time', 'sub', 'red', 'extra_half', 'second_half'].includes(item.type) && !SHOT_OUTCOMES.has(item.type)) {
          item.textOnly = true;
          if (--animated <= max) break;
        }
      }
    }
    function nextStep() {
      for (let guard = 0; guard < 40; guard++) {
        if (!d.steps.length) {
          // Lance pulado (só texto): um instante com o relógio no minuto dele, sem animação.
          if (d.queue.length) { const ev = d.queue.shift(); d.playTick = ev.tick; d.inPlay = true; d.freeKeeper = null; d.runner = null; d.runTo = null; d.steps = ev.textOnly ? [S(.2, () => fire(ev))] : playFor(ev, d.queue.find(item => !CARDS.has(item.type))); }
          else if (d.running && d.ended == null) { d.inPlay = false; d.freeKeeper = null; d.steps = openPlay(); }
          else { d.inPlay = false; d.steps = [S(.4, null, { pace: d.ended != null ? .6 : .35 })]; }
        }
        const step = d.steps.shift();
        if (!step) continue;
        if (step.expand) { d.steps.unshift(...step.expand()); continue; }
        d.step = step; d.stepT = 0; d.over = step.over || null; d.pace = step.pace ?? 1;
        step.begin?.();
        return;
      }
      d.step = S(.3, null);
    }
    const gview = { x: 0, y: 0, z: 0 };
    function glided() {
      const g = d.glide, k = clamp(g.t / g.dur, 0, 1), e = k * k * (3 - 2 * k);
      gview.x = g.fx + (d.ball.x - g.fx) * e; gview.y = g.fy + (d.ball.y - g.fy) * e; gview.z = g.fz * (1 - k) + g.h * 4 * k * (1 - k);
      return gview;
    }
    function finishStep() { const step = d.step; d.step = null; d.over = null; step?.end?.(); }

    // ---------- quadro ----------
    function update(dt, ctx = {}) {
      d.running = ctx.running !== false;
      if (ctx.share != null) d.share = ctx.share;
      if (dt <= 0) return;
      d.t += dt;
      if (!d.step) nextStep();
      // Ritmo dos jogadores muda suave entre as etapas do lance (sem todo mundo frear ou arrancar no mesmo quadro).
      d.paceS = d.paceS == null ? d.pace : d.paceS + (d.pace - d.paceS) * Math.min(1, dt * 5);
      const step = d.step;
      if (step) {
        d.stepT += dt;
        const flying = step.flight && d.flight;
        if (!flying && (d.stepT >= step.dur || step.done?.())) { finishStep(); nextStep(); }
      }
      // Bola no ar / rolando.
      const ball = d.ball;
      if (d.flight) {
        const f = d.flight;
        f.t = Math.min(f.dur, f.t + dt);
        // Chute: velocidade quase constante (a bola não "freia" antes da linha). Passe rasteiro: perde força no fim.
        const k = f.t / f.dur, e = f.loft || f.shot ? k : 1 - (1 - k) * (1 - k) * .55 - (1 - k) * .45 * (1 - k);
        ball.x = f.fx + (f.tx - f.fx) * e; ball.y = f.fy + (f.ty - f.fy) * e; ball.z = f.z0 * (1 - k) + f.z1 * k + f.loft * 4 * k * (1 - k);
        if (f.t >= f.dur) {
          d.flight = null; ball.z = f.z1;
          const to = P(f.to);
          // Só domina quem chegou na bola; senão ela fica solta e o mais perto vai buscar.
          if (to && meters(to.x, to.y, ball.x, ball.y) < 2.6) { giveTo(to); d.ctrl = d.t + rand(.22, .42) + (3 - T(to.side).ritmo) * .08; }
          else if (to) { d.owner = null; d.drib = null; d.poss = to.side; }
          if (d.step?.flight) { finishStep(); nextStep(); }
        }
      }
      // Jogadores: correm até o alvo com aceleração (nada de teletransporte).
      const owner = ownerP();
      // Pressão: quantos vão na bola depende da tática de quem defende (e da altura da bola no campo);
      // logo depois de perder a bola, quem "pressiona após perder" fecha em três.
      const pressers = d.presserSet || (d.presserSet = new Set());
      pressers.clear();
      // Também durante uma jogada coreografada: quem não tem papel no lance continua marcando.
      if (d.press && owner && d.ended == null) {
        const def = other(owner.side), t = T(def), deep = U(def, ball.x);
        let n = t.pressao >= 5 ? 3 : t.pressao >= 4 ? 2 : 1;
        if (t.pressao <= 2 && deep > 55) n = 0; // bloco baixo não sai para pressionar lá na frente
        if (t.aposPerder === 'pressionar' && d.lost?.side === def && d.t - d.lost.t < 2.5) n = Math.max(n, 3);
        const order = field(def).filter(p => !d.over?.(p)).sort((a, b) => meters(a.x, a.y, ball.x, ball.y) - meters(b.x, b.y, ball.x, ball.y));
        for (const p of order.slice(0, n)) pressers.add(p);
        d.pressCount = n;
      }
      // altura da última linha de quem defende: média dos zagueiros e laterais (para a linha subir e descer junta)
      d.lineU ||= { home: null, away: null }; d.lineU.home = d.lineU.away = null;
      if (owner) { const def = other(owner.side), backs = field(def).filter(p => p.f < .3 && !d.over?.(p)); if (backs.length >= 2) d.lineU[def] = backs.reduce((sum, p) => sum + U(def, p.x), 0) / backs.length; }
      const loose = !owner && !d.flight && d.ended == null;
      const chaser = loose && !d.over ? nearest(field(d.poss), ball.x, ball.y) : null;
      // Defesa viva: no lançamento, o defensor mais perto de onde a bola vai cair corre para disputar (entre a bola e o
      // próprio gol); com a bola dominada no ataque, alguém sempre vem fechar o portador.
      let contester = null, contestAt = null, jockey = null;
      if (d.ended == null && !d.intro) {
        const f = d.flight;
        if (f && f.to && !f.shot && meters(f.fx, f.fy, f.tx, f.ty) > 12) {
          const def = other(f.side), free = field(def).filter(p => !pressers.has(p) && !d.over?.(p));
          contester = nearest(free, f.tx, f.ty);
          if (contester) contestAt = [X(def, clamp(U(def, f.tx) - 1.8, 2, 98)), clamp(f.ty + (50 - f.ty) * .06, 3, 97)];
        } else if (owner && !d.flight && !pressers.size && U(owner.side, ball.x) > 40) {
          const def = other(owner.side), free = field(def).filter(p => !d.over?.(p));
          jockey = nearest(free, ball.x, ball.y);
        }
      }
      // Bola cruzada para a área: cada defensor perto da área acompanha o atacante mais perto (fica entre ele e o gol).
      const marks = new Map();
      if (d.ended == null && !d.intro && d.flight && !d.flight.shot && d.flight.to) {
        const f = d.flight, att = f.side, def = other(att);
        if (U(att, f.tx) > 74) {
          const runners = field(att).filter(q => U(att, q.x) > 66);
          const used = new Set();
          for (const q of field(def)) {
            if (q === contester || pressers.has(q) || d.over?.(q) || U(att, q.x) < 58) continue;
            let best = null, dist = Infinity;
            for (const r of runners) { if (used.has(r)) continue; const m = meters(q.x, q.y, r.x, r.y); if (m < dist) { dist = m; best = r; } }
            if (!best || dist > 22) continue;
            used.add(best);
            marks.set(q, [X(att, clamp(U(att, best.x) + 1.6, 2, 98.5)), best.y + (50 - best.y) * .06 + (best.vy || 0) * .05]);
          }
        }
        // Lançamento em profundidade: a última linha vira e corre junto com o atacante (fica entre ele e o gol), em vez
        // de ficar parada vendo ele passar — senão quem recebe aparece metros à frente da zaga, com cara de impedimento.
        const r = P(f.to);
        if (r && r.side === att && !d.offsideOk && U(att, f.tx) > 45 && U(att, f.tx) - U(att, f.fx) > 6) {
          const ru = U(att, r.x);
          for (const q of field(def)) {
            if (q === contester || pressers.has(q) || marks.has(q) || d.over?.(q)) continue;
            const qu = U(att, q.x);
            if (qu < ru - 16 || qu > ru + 9) continue;
            marks.set(q, [X(att, clamp(Math.max(qu, ru + 1.5 + (q.seed % 1) * 1.5), 2, 97)), q.y + (r.y - q.y) * .15]);
          }
        }
      }
      let k = 0;
      for (const p of d.players.values()) {
        if (p.stretcher) continue; // posição vem da maca
        let tx, ty;
        if (pressers.has(p)) { const off = k++ * 2.2; [tx, ty] = [ball.x + (owner.side === 'home' ? 2.4 + off : -2.4 - off), ball.y + (k > 1 ? (k % 2 ? 3 : -3) : 0)]; }
        else if (p === chaser) [tx, ty] = [ball.x, ball.y];
        else if (p === contester) [tx, ty] = contestAt;
        else if (marks.has(p)) [tx, ty] = marks.get(p);
        else if (p === jockey) [tx, ty] = [X(p.side, clamp(U(p.side, ball.x) - 3.5, 2, 98)), ball.y + (50 - ball.y) * .08];
        else [tx, ty] = target(p);
        // Sem impedimento falso: com a bola no pé de um companheiro, ninguém do time que ataca passa da linha do último
        // defensor, nem quem vai receber o lançamento (ele arranca quando a bola sai). Impedimento só quando o motor manda.
        if (owner && owner.side === p.side && p !== owner && !p.keeper && !d.flight && !d.offsideOk && d.ended == null && !d.intro) {
          const line = onsideLine(p.side) - .8;
          if (U(p.side, tx) > line) tx = X(p.side, line);
        }
        // Goleiro não abandona o gol: fica dentro da área (só sai dela na entrada, no fim do jogo ou na invasão).
        if (p.keeper && d.ended == null && !d.intro && p.id !== d.freeKeeper) { tx = X(p.side, clamp(U(p.side, tx), 0, 16.5)); ty = clamp(ty, 21, 79); }
        if (p.pose === 'down' && p.poseUntil > d.t) { tx = p.x; ty = p.y; }
        const dxm = (tx - p.x) * MX, dym = (ty - p.y) * MY, dist = Math.hypot(dxm, dym);
        // Disputa de bola, quem vai receber o passe e goleiro voltando: em velocidade máxima (sem frear no meio do lance).
        const sprint = p === contester || marks.has(p) || (d.flight?.to === p.id && !d.flight.shot) || p === d.runner || (p.keeper && U(p.side, p.x) > 17 && p.id !== d.freeKeeper) || ((p.fi?.kind === 'run' || p.fi?.kind === 'overlap') && !d.over);
        const top = (p.id === d.owner ? RUN * .82 : d.flight?.to === p.id || pressers.has(p) || p === chaser || sprint ? RUN : p === jockey ? JOG * 1.15 : JOG + (RUN - JOG) * Math.min(1, dist / 14)) *
          (sprint ? Math.max(1, d.paceS) : d.paceS) * (p.pose === 'dive' && p.poseUntil > d.t ? 2.2 : 1);
        const hurry = d.invasion?.kind === 'protesto' && d.ended != null ? RUN / Math.max(.01, top) : // protesto: saem correndo
          d.finale && d.ended != null && p.side === d.finale.champion && d.t - d.ended < FINALE ? RUN * .72 / Math.max(.01, top) : 1; // volta olímpica em trote
        // Ninguém corre mais que um arranque de verdade (o ritmo das bolas paradas não vira jogador voando); só o mergulho
        // do goleiro passa disso.
        const want = Math.min(Math.min(top * Math.max(1, hurry), p.pose === 'dive' && p.poseUntil > d.t ? TOP * 2 : TOP), dist * 2.6);
        const wx = dist > .01 ? dxm / dist * want : 0, wy = dist > .01 ? dym / dist * want : 0;
        const a = Math.min(1, dt * 7);
        p.vx += (wx - p.vx) * a; p.vy += (wy - p.vy) * a;
        p.x = clamp(p.x + p.vx * dt / MX, -2, 102); p.y = clamp(p.y + p.vy * dt / MY, -2, d.ended != null ? 114 : 102);
        if (p.pose && p.poseUntil <= d.t) p.pose = '';
        if (p.card && p.cardUntil <= d.t) p.card = '';
      }
      // Bola solta: rola devagar até parar; o mais perto domina quando chega.
      if (loose && chaser && meters(chaser.x, chaser.y, ball.x, ball.y) < 1.5) giveTo(chaser);
      if (owner && !d.flight && meters(owner.x, owner.y, ball.x, ball.y) > 3) {
        // dono ainda longe (lance que trocou a posse): ele vai até a bola, que não se mexe sozinha
      } else if (owner && !d.flight) {
        const dir = owner.side === 'home' ? 1 : -1;
        const lead = Math.hypot(owner.vx, owner.vy) > .5 ? 1.2 : .9;
        const vx = owner.vx / MX, vy = owner.vy / MY, sp = Math.hypot(vx, vy) || 1;
        const hx = Math.hypot(owner.vx, owner.vy) > .5 ? vx / sp : dir, hy = Math.hypot(owner.vx, owner.vy) > .5 ? vy / sp : 0;
        const k = Math.min(1, dt * 14);
        ball.x += (owner.x + hx * lead - ball.x) * k; ball.y += (owner.y + hy * lead * 1.4 - ball.y) * k; ball.z = 0;
      }
      separate(dt);
      if (d.glide) {
        const g = d.glide; g.t += dt;
        if (g.t >= g.dur || d.flight || d.owner) d.glide = null;
      }
      if (d.mark && d.mark.until <= d.t) d.mark = null;
      if (d.net && d.net.until <= d.t) d.net = null;
      if (d.spray && d.spray.until <= d.t) d.spray = null;
      refUpdate(dt);
      medicsUpdate(dt);
      highlightsUpdate();
      record();
    }
    // Botões não se empilham: companheiros que mirariam o mesmo lugar se afastam (até ~1,5 m) e adversários não se
    // atravessam (até ~0,9 m). Comemoração, abraço, fila do túnel, maca e quem disputa a bola ficam de fora.
    const SEP_MATE = 1.5, SEP_RIVAL = 1.1;
    function separate(dt) {
      if (d.intro || d.ended != null) return;
      const list = d.separateList || (d.separateList = []); list.length = 0;
      for (const p of d.players.values()) if (!p.stretcher && !(p.pose && p.poseUntil > d.t) && p.id !== d.owner && p.id !== d.flight?.to) list.push(p);
      const k = Math.min(1, dt * 6);
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j], want = a.side === b.side ? SEP_MATE : SEP_RIVAL;
        const dx = (b.x - a.x) * MX, dy = (b.y - a.y) * MY;
        const d2 = dx * dx + dy * dy;
        if (d2 >= want * want) continue;
        const dist = Math.sqrt(d2);
        const nx = dist > .01 ? dx / dist : Math.cos(a.seed - b.seed), ny = dist > .01 ? dy / dist : Math.sin(a.seed - b.seed);
        const push = (want - dist) * .5 * k, wa = a.keeper ? .2 : 1, wb = b.keeper ? .2 : 1, tot = wa + wb;
        a.x -= nx * push * 2 * wa / tot / MX; a.y -= ny * push * 2 * wa / tot / MY;
        b.x += nx * push * 2 * wb / tot / MX; b.y += ny * push * 2 * wb / tot / MY;
      }
    }
    // Melhores momentos: jogo encerrado na tela (e os times já saindo), os gols gravados passam em sequência até a
    // tela fechar — no MultiView, enquanto os outros jogos ainda rolam. Um toque passa para o próximo.
    function highlightsUpdate() {
      const clips = d.clips;
      if (!d.hlOn || d.ended == null || !clips?.length || d.t - d.ended < (d.finale ? FINALE : 6.5)) { if (d.replay?.hl != null) d.replay = null; return; }
      const r = d.replay;
      if (r && !d.replaySkip && d.t - r.start < (r.t1 - r.t0) / r.rate + 1.3) return;
      const i = r?.hl != null ? (r.hl + 1) % clips.length : 0, c = clips[i];
      d.replaySkip = false;
      d.replay = { t0: c.t0, t1: c.t1, start: d.t, rate: .8, side: c.side, scorer: c.scorer, frames: c.frames, hl: i, total: clips.length, tick: c.tick };
    }
    // ---------- replay ----------
    // Os últimos ~10 s da animação ficam gravados (20 quadros por segundo). Depois do gol, a reprise mostra a jogada de
    // novo, mais devagar, enquanto os times voltam para o meio: só a tela, nada do motor ou do resultado muda.
    function record() {
      if (d.replay || d.intro || d.ended != null || d.t - (d.recT || 0) < .05) return;
      d.recT = d.t;
      const rec = d.rec ||= [];
      const players = [];
      for (const p of d.players.values()) players.push({ ...p });
      rec.push({ t: d.t, ball: { x: d.ball.x, y: d.ball.y, z: d.ball.z || 0 }, players, ref: { ...d.ref }, owner: d.owner, net: d.net ? { ...d.net } : null });
      while (rec.length && rec[0].t < d.t - 10) rec.shift();
    }
    function replayFrame() {
      const r = d.replay, rec = r?.frames || d.rec;
      if (!r || !rec?.length) return null;
      const at = Math.min(r.t1, r.t0 + (d.t - r.start) * r.rate);
      // Busca binária do quadro gravado, preservando a interpolação e a ordem dos frames.
      let lo = 0, hi = rec.length; while (lo < hi) { const mid = (lo + hi) >>> 1; if (rec[mid].t > at) hi = mid; else lo = mid + 1; }
      const i = Math.min(lo, rec.length - 1);
      const b = rec[i], a = rec[Math.max(0, i - 1)], k = b.t > a.t ? clamp((at - a.t) / (b.t - a.t), 0, 1) : 1;
      const lerp = (u, w) => u + (w - u) * k, players = new Map(), before = new Map(a.players.map(p => [p.id, p]));
      for (const q of b.players) { const o = before.get(q.id) || q; players.set(q.id, { ...q, x: lerp(o.x, q.x), y: lerp(o.y, q.y) }); }
      return { t: lerp(a.t, b.t), progress: clamp((at - r.t0) / Math.max(.1, r.t1 - r.t0), 0, 1), side: r.side, scorer: r.scorer,
        ball: { x: lerp(a.ball.x, b.ball.x), y: lerp(a.ball.y, b.ball.y), z: lerp(a.ball.z, b.ball.z) }, players,
        ref: { ...b.ref, x: lerp(a.ref.x, b.ref.x), y: lerp(a.ref.y, b.ref.y) }, owner: b.owner, net: b.net, hl: r.hl ?? null, total: r.total || 0, tick: r.tick ?? null };
    }
    function replayStep(side, scorer, goalT, def, ev) {
      return lazy(() => {
        const rec = d.rec || [];
        // Cada gol fica guardado (mesmo sem replay, em 8x) para os melhores momentos do fim de jogo.
        if (rec.length) {
          const c0 = Math.max(rec[0].t, goalT - 5.2), c1 = Math.min(rec[rec.length - 1].t, goalT + .9);
          if (c1 - c0 > 1.5) { (d.clips ||= []).push({ frames: rec.filter(f => f.t >= c0 - .1 && f.t <= c1 + .1), t0: c0, t1: c1, side, scorer: scorer?.id || null, tick: ev?.tick ?? null }); if (d.clips.length > 12) d.clips.shift(); }
        }
        // Sem replay quando atrapalharia o ritmo: desligado nas opções, velocidade alta (8x), animação já atrasada
        // (lances esperando na fila) ou intervalo/fim de jogo chegando. Em 4x e com vários jogos na tela, replay curto.
        const mode = d.replays === false ? 'off' : d.replayMode || 'full';
        const behind = d.queue.filter(q => !q.textOnly).length >= 3;
        const breakNext = d.queue.some(q => ['half_time', 'full_time', 'extra_half', 'second_half'].includes(q.type));
        if (mode === 'off' || behind || breakNext || !rec.length) return [];
        const span = mode === 'short' ? 2.8 : 5.2;
        const t0 = Math.max(rec[0].t, goalT - span), t1 = Math.min(rec[rec.length - 1].t, goalT + .9), rate = .72;
        if (t1 - t0 < 1.5) return [];
        return [S((t1 - t0) / rate + .5, () => { d.replay = { t0, t1, start: d.t, rate, side, scorer: scorer?.id || null }; d.replaySkip = false; d.owner = null; place(50, 50, false); },
          { pace: 1.4, over: p => kickoffSpot(p, def), done: () => d.replaySkip, end: () => { d.replay = null; d.replaySkip = false; d.replayN = (d.replayN || 0) + 1; } })];
      });
    }
    // Árbitro: corre na diagonal acompanhando o lance, a uns 12-18 m da bola, sem ficar na linha do passe.
    // Vai até a falta, aponta e mostra o cartão; no fim do jogo sai pelo túnel.
    function refUpdate(dt) {
      const r = d.ref, ball = d.ball;
      let tx, ty;
      if (d.ended != null) [tx, ty] = [50, 112];
      else if (r.to && d.t < r.toUntil) [tx, ty] = r.to;
      else {
        tx = clamp(ball.x - (d.poss === 'home' ? 1 : -1) * 8, 10, 90); // um pouco atrás do lance
        ty = clamp(ball.y + (ball.y < 52 ? 17 : -17), 8, 92);
        if (d.intro) [tx, ty] = [50, 44];
      }
      const dxm = (tx - r.x) * MX, dym = (ty - r.y) * MY, dist = Math.hypot(dxm, dym);
      const want = Math.min((dist > 12 ? RUN * .92 : JOG) * Math.max(.6, d.paceS || 1), dist * 2.2), a = Math.min(1, dt * 5);
      r.vx += ((dist > .01 ? dxm / dist * want : 0) - r.vx) * a; r.vy += ((dist > .01 ? dym / dist * want : 0) - r.vy) * a;
      r.x = clamp(r.x + r.vx * dt / MX, -2, 102); r.y = clamp(r.y + r.vy * dt / MY, -2, 114);
      if (r.show && r.showUntil <= d.t) r.show = '';
      if (r.pose && r.poseUntil <= d.t) r.pose = '';
    }
    const refTo = (x, y, dur) => { d.ref.to = [clamp(x, 2, 98), clamp(y, 2, 98)]; d.ref.toUntil = d.t + dur; };
    // Atendimento: dois médicos saem do banco do time (x 67 mandante, 33 visitante, como na beira do campo), atendem
    // e voltam; se a substituição desse jogador já está na fila, ele sai de maca até a lateral.
    function medicsUpdate(dt) {
      const m = d.medics;
      if (!m) return;
      const p = P(m.pid), home = [m.bench, 103.2];
      let at = home;
      if (m.phase === 'in' || m.phase === 'treat') at = p ? [p.x, p.y] : home;
      else if (m.phase === 'carry') at = [m.bench + (m.bench > 50 ? -4 : 4), 101.4];
      m.list.forEach((q, i) => {
        const off = (i ? 1 : -1) * (m.phase === 'carry' || m.phase === 'treat' ? 1.1 : 1.6);
        const tx = at[0] + off, ty = at[1] + (m.phase === 'treat' ? .9 : 0);
        const dxm = (tx - q.x) * MX, dym = (ty - q.y) * MY, dist = Math.hypot(dxm, dym);
        const sp = Math.min((m.phase === 'carry' ? JOG * .75 : m.phase === 'in' ? RUN * .85 : JOG) * Math.max(1, d.paceS || 1), dist * 3);
        q.moving = dist > .25;
        if (dist > .01) { q.x += dxm / dist * sp * dt / MX; q.y += dym / dist * sp * dt / MY; }
        q.ph = (q.ph || 0) + dt * (q.moving ? 9 : 0);
      });
      const near = m.list.every(q => Math.hypot((q.x - at[0]) * MX, (q.y - at[1]) * MY) < 2.4);
      if (m.phase === 'in' && near) m.phase = 'treat';
      if (m.phase === 'carry' && p) { p.x = (m.list[0].x + m.list[1].x) / 2; p.y = (m.list[0].y + m.list[1].y) / 2; p.vx = p.vy = 0; if (near) m.phase = 'gone'; }
      if ((m.phase === 'back' || m.phase === 'gone') && near) d.medics = null;
    }

    // ---------- interface ----------
    const api = {
      get ball() { return d.glide ? glided() : d.ball; }, get gliding() { return Boolean(d.glide); }, get players() { return d.players; }, get owner() { return d.owner; },
      get mark() { return d.mark; }, get ref() { return d.ref; }, get score() { return d.score || null; }, get plays() { return d.plays || null; }, get celebs() { return d.celebs || null; }, get celebration() { return d.celebration || null; },
      get trophy() { return d.finale && d.ended != null && d.t - d.ended < FINALE ? d.finale.captain : d.finale && d.ended == null ? null : null; },
      // Final decidida neste jogo: o time campeão ergue a taça e dá a volta olímpica depois do apito.
      finale(info) {
        const side = info?.champion;
        if (side !== 'home' && side !== 'away') { d.finale = null; return; }
        const list = field(side), cap = list.find(p => p.id === info.captain) || list.filter(p => p.f > .3 && p.f < .8).sort((a, b) => (b.seed % 1) - (a.seed % 1))[0] || list[0] || keeper(side);
        d.finale = { champion: side, captain: cap?.id || null, t: d.t };
      }, get family() { return d.family || null; }, get familyT() { return d.familyT ?? null; }, get offsideOk() { return Boolean(d.offsideOk); }, get spray() { return d.spray; }, get medics() { return d.medics; }, get ended() { return d.ended != null; }, get woodwork() { return d.woodwork; }, get t() { return d.t; },
      // Instante (do motor) do lance mais antigo que ainda não terminou de ser mostrado.
      get lagTick() { return d.inPlay && (d.steps.length || d.step) ? d.playTick : d.queue[0]?.tick ?? null; },
      // Substituição/expulsão ainda não mostrada: o elenco em campo só muda quando a animação chega nela.
      // Instante usado para acelerar quando a animação fica para trás (o lance mais antigo ainda na fila).
      get paceTick() { return d.queue[0]?.tick ?? (d.steps.length || d.step ? d.playTick : null); },
      // A tela já mostrou tudo o que o motor mandou (nenhum lance na fila nem sendo animado).
      get caughtUp() { return !d.queue.length && !d.inPlay; },
      get rosterHold() {
        if (!d.roster) return false;
        for (const ev of d.roster) if (ev.fired) d.roster.delete(ev);
        return d.roster.size > 0;
      }, get net() { return d.net; }, get backlog() { return d.queue.length; },
      hidden: d.hidden,
      get seen() { return d.seen; }, set seen(value) { d.seen = value; },
      // Elenco em campo. list: [{ id, side, keeper, f, bu, bv, seed }] (bu/bv vistos pelo próprio time).
      sync(list) {
        const ids = new Set();
        for (const item of list) {
          ids.add(item.id);
          let p = d.players.get(item.id);
          if (!p) {
            p = { id: item.id, x: 0, y: 0, vx: 0, vy: 0, pose: '', poseUntil: 0, card: '', cardUntil: 0, seed: item.seed ?? Math.random() * 6.28 };
            d.players.set(item.id, p);
            Object.assign(p, item);
            if (d.started) { p.x = 50; p.y = item.side === 'home' ? 101 : -1; } // entra pela lateral
            else { const [x, y] = shape(p); p.x = x; p.y = y; }
          }
          Object.assign(p, { side: item.side, keeper: item.keeper, f: item.f, bu: item.bu, bv: item.bv });
        }
        for (const id of [...d.players.keys()]) if (!ids.has(id)) {
          d.players.delete(id);
          if (d.owner === id) d.owner = null;
        }
        d.started = true;
      },
      // Lance novo do motor (com reveal(): o que mostrar quando a animação chegar nele).
      push(ev) {
        d.queue.push(ev);
        if (ev.type === 'sub' || ev.type === 'red') (d.roster ||= new Set()).add(ev);
        // Atrasou demais (velocidade alta): lances menores viram só texto. Finalizações e o desfecho delas (gol, defesa,
        // trave, fora), pênaltis, substituições e expulsões nunca são pulados: aparecem quando acontecem na tela.
        // O lance pulado continua na fila na sua vez: o texto só aparece quando a tela chega nele, nunca antes de um
        // lance anterior que ainda está sendo mostrado.
        compact(d.keep ?? 7);
      },
      // Online (relógio do servidor): com a tela atrasada, guarda menos lances animados na fila (os menores viram texto).
      compact(max) { d.keep = max; compact(max); },
      update,
      // O motor já terminou: lances menores da fila viram só texto; gol, pênalti e o apito final ainda são mostrados.
      hurry() {
        for (let i = 0; i < d.queue.length; i++) {
          if (['goal', 'penalty_miss', 'full_time'].includes(d.queue[i].type)) continue;
          fire(d.queue[i]); d.queue.splice(i--, 1);
        }
      },
      // Mostra tudo o que ainda está na fila (fim do jogo, troca de tela).
      flush() { for (const ev of d.queue) fire(ev); d.queue.length = 0; },
      // Coloca todos direto nas posições (ao abrir a tela).
      snap() {
        if (d.intro) return; // na entrada pelo túnel os jogadores ainda estão no vestiário
        for (const p of d.players.values()) { const [x, y] = target(p); p.x = x; p.y = y; p.vx = p.vy = 0; }
        const own = ownerP(); if (own) { d.ball.x = own.x + (own.side === 'home' ? 1 : -1); d.ball.y = own.y; }
      },
      // opts.entrance: os times entram pelo túnel antes da saída de bola.
      // opts.opening: segundos de abertura da transmissão (vista aérea) antes da entrada.
      start(side = 'home', opts = {}) { d.kickSide = side; d.opening = null; d.steps = opts.entrance ? entrance(side, opts.opening || 0) : kickoff(side, .01); d.step = null; d.intro = !!opts.entrance; if (d.intro) nextStep(); },
      get opening() { return d.opening ? { t: d.t - d.opening.t0, dur: d.opening.dur } : null; },
      skipOpening() { if (d.opening) d.opening.skip = true; },
      // Instruções táticas de cada time (as do motor): { home, away }.
      tactics(tac) { d.tac = { home: tac?.home ? { ...NEUTRAL, ...tac.home } : null, away: tac?.away ? { ...NEUTRAL, ...tac.away } : null }; },
      get flight() { return d.flight; },
      get openPlay() { return !d.over && !d.intro && d.ended == null && !d.replay; }, get possession() { return d.poss; },
      // Invasão de campo decidida pelo motor da carreira ('festa' | 'protesto'): muda a saída dos jogadores.
      invasion(kind) { d.invasion = { kind, t: d.t }; if (d.ended == null) d.ended = d.t; },
      get intro() { return !!d.intro; },
      // Replay do gol: quadro gravado (interpolado) para a tela desenhar no lugar do ao vivo; tocar na tela pula.
      get replayActive() { return !!d.replay; }, get replayHighlight() { return d.replay?.hl != null; },
      get replay() {
        if (!d.replay) { d.replayCache = null; return null; }
        if (d.replayCache?.replay !== d.replay || d.replayCache.time !== d.t) {
          d.replayCache = { replay: d.replay, time: d.t, frame: replayFrame() };
        }
        return d.replayCache.frame;
      }, get replayCount() { return d.replayN || 0; },
      skipReplay() { if (d.replay) d.replaySkip = true; }, set replays(on) { d.replays = on !== false; }, set replayMode(m) { d.replayMode = m; }, set highlights(on) { d.hlOn = Boolean(on); }, get clips() { return d.clips?.length || 0; }, get party() { return d.party && d.party.until > d.t ? d.party : null; },
    };
    return api;
  }
  // Famílias de jogada que a animação sabe desenhar (Football Motion): finalizações e jogadas de ligação.
  const FAMILIES = Object.freeze({
    finish: Object.freeze(['construcao', 'chute-de-fora', 'pivo', 'terceiro-homem', 'sobra', 'cruzamento-fundo', 'cruzamento-antecipado', 'cruzamento-recuado', 'inversao-cruzamento', 'ultrapassagem',
      'drible-corte', 'arrancada', 'giro', 'tabelinha', 'tabela-dupla', 'enfiada', 'cobertura', 'diagonal', 'toque-toque', 'triangulacao', 'contra-ataque', 'contra-lancamento', 'contra-conducao']),
    link: Object.freeze(['tabela', 'inversao', 'recuo', 'conducao', 'parede', 'entre-linhas', 'apoio-lateral', 'protecao', 'saida-rapida', 'ligacao-direta']),
  });
  // As 15 comemorações de gol (Ultra Celebration), na ordem em que aparecem em goalPlay.
  const CELEBRATIONS = ['slide', 'crowd', 'arms', 'bench', 'badge', 'fetch', 'airplane', 'flip', 'knees', 'shush', 'dance', 'pile', 'heart', 'cradle', 'assist'];
  window.BrasfcPitch = { create, FAMILIES, CELEBRATIONS, tickCredit, visualPressure, visualDelta };
})();
