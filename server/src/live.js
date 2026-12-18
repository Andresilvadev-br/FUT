// Ultra Pitch Online (Fase 06): a rodada dos treinadores é jogada ao vivo no servidor.
//
// O motor é determinístico e cada partida só depende da sua semente e das decisões dos treinadores, aplicadas no
// tick exato (o mesmo contrato do V2.resumeRound). O relógio não muda o jogo, só o momento em que ele aparece. Então:
// - o servidor dita o "horizonte" (até que tick as partidas podem andar) e o anuncia a cada 250 ms;
// - os aparelhos rodam o mesmo motor localmente, no máximo até horizonte + LEAD, e desenham o Ultra Pitch;
// - cada decisão (substituição, tática, troca de posição) é validada aqui e marcada para valer no tick
//   horizonte + LEAD, que nenhum aparelho ainda passou: todos aplicam no mesmo ponto do jogo;
// - no fim, a rodada fecha com V2.finishRound aqui, e o aparelho confere o hash do estado com o servidor.
import { V2 } from './engine.generated.js';

export const TICKS_PER_SECOND = 90;     // 1x: 90 segundos de jogo por segundo real (o mesmo ritmo do jogo local)
export const LEAD = 30;                 // folga, em ticks, entre o horizonte anunciado e o tick de uma decisão
export const SPEEDS = [1, 2, 4, 8];
export const BREAK_MS = 20_000;          // intervalo coletivo (ou até todos os treinadores dos jogos confirmarem)
export const PAUSE_MS = 60_000;          // cada pausa dura no máximo 1 minuto
export const PAUSES_PER_COACH = 2;       // pausas por treinador em cada rodada
export const FREE = 1e9;                 // horizonte depois do fim no servidor: o aparelho termina no próprio ritmo
const DECISION_KEYS = ['assistant', 'sub', 'swap', 'place', 'freedom', 'role', 'individual', 'formation', 'mentality', 'style', 'intensity', 'corridor', 'instructions'];

// Partida parada no intervalo esperando a liberação (igual à regra do jogo local, mas quem libera é o servidor).
export const heldAtBreak = (match, released) => match.phase === 'half_time' && (released || 0) < match.period;

// Ordem de aplicação: pelo tick e, no mesmo tick, pela ordem de chegada (uma decisão do intervalo vale antes de uma
// marcada antes dele para um tick do segundo tempo).
export const byTick = (a, b) => a.tick - b.tick || a.seq - b.seq;
// Aplica as decisões vencidas de uma partida (tick da decisão === tick atual, antes do próximo passo).
function applyDue(entry, pending) {
  while (pending.length && pending[0].tick <= entry.match.tick) {
    const d = pending.shift();
    // Se o motor recusar na hora (ex.: o jogador saiu lesionado antes), recusa igual em todos os aparelhos.
    if (d.tick === entry.match.tick && !entry.match.finished) try { V2.liveDecide(entry.match, d.side, structuredClone(d.change)); } catch { /* sem efeito */ }
  }
}

// Leva cada partida até `target` respeitando os intervalos presos e aplicando as decisões no tick certo.
export function advanceRound(round, queues, target, released) {
  round.entries.forEach((entry, index) => {
    if (!entry.match) return;
    const pending = queues[index] ||= [];
    applyDue(entry, pending);
    while (!entry.match.finished && entry.match.tick < target && !heldAtBreak(entry.match, released[index])) {
      entry.match.step();
      applyDue(entry, pending);
    }
  });
}

// Decisão vinda do aparelho: só formatos conhecidos e pequenos (o motor valida o resto).
export function cleanChange(change) {
  if (!change || typeof change !== 'object' || Array.isArray(change)) return null;
  const keys = Object.keys(change);
  if (keys.length !== 1 && !(keys.length <= 3 && 'instructions' in change)) return null;
  if (!keys.every(key => DECISION_KEYS.includes(key))) return null;
  if (JSON.stringify(change).length > 2000) return null;
  if (change.assistant !== undefined && typeof change.assistant !== 'boolean') return null;
  if (change.mentality !== undefined && !Object.hasOwn(V2.mentalities, change.mentality)) return null;
  if (change.style !== undefined && !Object.hasOwn(V2.humanStyles, change.style)) return null;
  if (change.intensity !== undefined && !['Baixa', 'Normal', 'Alta'].includes(change.intensity)) return null;
  if (change.corridor !== undefined && ![0, 1, 2, 3].includes(change.corridor)) return null;
  if (change.instructions !== undefined && (typeof change.instructions !== 'object' || !Object.values(change.instructions).every(v => typeof v === 'number' && Number.isFinite(v)))) return null;
  return JSON.parse(JSON.stringify(change));
}

// Velocidade da rodada: a mais votada entre os treinadores conectados que jogam; empate fica com a mais lenta.
export function speedOf(votes) {
  const count = new Map();
  for (const v of votes) if (SPEEDS.includes(v)) count.set(v, (count.get(v) || 0) + 1);
  if (!count.size) return 1;
  return [...count.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
}

export class LiveRound {
  // game: estado já treinado (depois do submitTurn); round: a rodada montada; coaches: [{index, clubId, nation}]
  constructor({ game, round, startedAt, participants, decisions = [], horizon = 0, released = {}, votes = {}, pausesUsed = {}, seq = 0, clock = 1, halfSeconds = null, last = null, phaseElapsed = null, phaseBase = null, pause = null, brk = null, forcedAssistants = {}, watching = [] }) {
    this.game = game; this.round = round;
    this.rate = clock;                  // multiplicador do relógio (só os testes aceleram)
    this.startedAt = startedAt;
    this.participants = participants;   // índices dos treinadores que jogam nesta rodada
    this.decisions = decisions;         // todas, em ordem (o registro que refaz a rodada)
    this.queues = {};
    for (const d of decisions) (this.queues[d.entry] ||= []).push(d);
    for (const queue of Object.values(this.queues)) queue.sort(byTick);
    this.horizon = horizon; this.released = released; this.votes = votes; this.pausesUsed = pausesUsed; this.seq = seq;
    this.pause = pause;                  // { by, until }
    this.brk = brk;                    // { until, ready: [índices] }
    this.done = false;
    this.watching = new Set(watching);
    this.forcedAssistants = forcedAssistants;
    this.halfSeconds = halfSeconds;
    this.last = Number.isFinite(last) ? last : (halfSeconds && startedAt ? startedAt + Math.min(horizon / TICKS_PER_SECOND * 1000, 2 * halfSeconds * 1000 + BREAK_MS) / clock : Date.now());
    this.phaseBase = phaseBase ?? 0;
    this.phaseElapsed = phaseElapsed ?? (halfSeconds ? Math.max(0, Math.min(halfSeconds * 1000, (horizon - this.phaseBase) * halfSeconds * 1000 / 2700)) : 0);
    advanceRound(round, this.queues, horizon, released);
  }
  live() { return this.round.entries.map((entry, index) => [index, entry]).filter(([, entry]) => entry.match); }
  sideOf(index, entryIndex) {
    const coach = this.game.coaches[index], entry = this.round.entries[entryIndex];
    if (!coach || !entry?.match) return [];
    const mine = [coach.clubId, coach.nation].filter(Boolean);
    return ['home', 'away'].filter(side => mine.includes(entry.fixture[side]));
  }
  matchesOf(index) { return this.live().filter(([i]) => this.sideOf(index, i).length).map(([i]) => i); }
  // Ninguém que joga está conectado: o servidor termina a rodada em 8x.
  speed(connected) {
    if (this.halfSeconds) return 30 / this.halfSeconds;
    const here = this.participants.filter(i => connected.has(i));
    return here.length ? speedOf(here.map(i => this.votes[i] || 1)) : 8;
  }
  // Decisões do início (auxiliar ligado/desligado), já aplicadas pelo servidor no tick 0.
  initial(records) { for (const r of records) this.decisions.push({ seq: ++this.seq, ...r, by: -1 }); }

  // Se um treinador fecha a janela ou perde a conexão, o auxiliar assume as trocas.
  // A decisão é registrada no mesmo fluxo que as humanas, mantendo o replay idêntico.
  updatePresence(connected) {
    const records = [];
    for (const index of this.participants) {
      if (connected.has(index) === this.watching.has(index)) continue;
      for (const entryIndex of this.matchesOf(index)) for (const side of this.sideOf(index, entryIndex)) {
        const entry = this.round.entries[entryIndex];
        if (entry.match.finished) continue;
        const key = entryIndex + ':' + side;
        if (!connected.has(index)) {
          const pending = (this.queues[entryIndex] || []).filter(d => d.side === side && 'assistant' in d.change).at(-1);
          const enabled = pending ? pending.change.assistant : entry.match.teams[side].ai;
          if (!enabled) this.forcedAssistants[key] = true;
          if (!enabled) records.push(this.decide(index, { entry: entryIndex, side, change: { assistant: true } }));
        } else if (this.forcedAssistants[key]) {
          delete this.forcedAssistants[key];
          records.push(this.decide(index, { entry: entryIndex, side, change: { assistant: false } }));
        }
      }
    }
    this.watching = new Set(connected);
    return records;
  }

  // Um passo do relógio do servidor.
  tick(now, connected) {
    if (this.done) return;
    if (this.halfSeconds) return this.tickFixed(now, connected);
    const dt = Math.max(0, Math.min(2000, now - this.last)) * this.rate;
    this.last = now;
    if (this.pause && now >= this.pause.until) this.pause = null;
    if (this.brk) {
      const waiting = this.brk.coaches.filter(i => connected.has(i) && !this.brk.ready.includes(i));
      if (now >= this.brk.until || !waiting.length) this.releaseBreak();
    }
    if (!this.pause && !this.brk) this.horizon += Math.round(dt * TICKS_PER_SECOND * this.speed(connected) / 1000);
    advanceRound(this.round, this.queues, this.horizon, this.released);
    const live = this.live();
    const running = live.filter(([, entry]) => !entry.match.finished);
    // Intervalo coletivo: quando todos os jogos em andamento chegaram ao intervalo.
    if (!this.brk && running.length && running.every(([i, entry]) => heldAtBreak(entry.match, this.released[i]))) {
      const coaches = [...new Set(running.flatMap(([i]) => this.participants.filter(c => this.sideOf(c, i).length)))];
      this.brk = { until: now + BREAK_MS / this.rate, ready: [], coaches, period: Math.max(...running.map(([, entry]) => entry.match.period)) };
    }
    if (!running.length && this.horizon >= 90 * 60) this.done = true;
  }
  // Tempo real autoritativo: cada período regulamentar dura exatamente o tempo configurado,
  // e os acréscimos são simulados no limite do período, sem estender a espera real.
  // O relógio usa o checkpoint de parede, não a frequência dos timers do Worker.
  tickFixed(now, connected) {
    let cursor = Math.min(this.last, now);
    while (cursor < now && !this.done) {
      if (this.pause) {
        if (!connected.has(this.pause.by)) this.pause = null;
        else {
          cursor = Math.min(now, Math.max(cursor, this.pause.until));
          if (cursor >= this.pause.until) this.pause = null;
          else break;
        }
      }
      if (this.brk) {
        cursor = Math.min(now, Math.max(cursor, this.brk.until));
        if (cursor < this.brk.until) break;
        this.releaseBreak();
        this.phaseBase = this.horizon;
        this.phaseElapsed = 0;
      }
      const playing = this.live().filter(([, e]) => !e.match.finished);
      if (!playing.length) { this.done = true; break; }
      const period = Math.max(...playing.map(([, e]) => e.match.period + (e.match.phase === 'half_time' ? 1 : 0)));
      const duration = this.halfSeconds * 1000 / (period > 2 ? 3 : 1);
      const nominalTicks = period > 2 ? 900 : 2700;
      const need = Math.max(0, duration - this.phaseElapsed) / this.rate;
      const amount = Math.min(now - cursor, need);
      cursor += amount;
      this.phaseElapsed += amount * this.rate;
      const deadline = this.phaseElapsed >= duration - .001;
      const target = this.phaseBase + Math.floor(nominalTicks * Math.min(1, this.phaseElapsed / duration));
      // Até os acréscimos do motor são aplicados no tick correto. O limite para o próximo tempo é o próprio motor.
      advanceRound(this.round, this.queues, deadline ? target + 1200 : target, this.released);
      this.horizon = Math.max(this.horizon, ...this.live().map(([, e]) => e.match.tick));
      if (!deadline) break;
      const running = this.live().filter(([, e]) => !e.match.finished);
      if (!running.length) { this.done = true; break; }
      if (running.every(([i,e]) => heldAtBreak(e.match, this.released[i]))) {
        const coaches = [...new Set(running.flatMap(([i]) => this.participants.filter(c => this.sideOf(c, i).length)))];
        this.brk = { until: cursor + BREAK_MS / this.rate, ready: [], coaches, period: Math.max(...running.map(([, e]) => e.match.period)) };
      } else {
        // Segurança para motores com regras extras: continua em vez de travar o relógio.
        this.phaseBase = this.horizon; this.phaseElapsed = 0;
      }
    }
    this.last = now;
  }
  releaseBreak() {
    for (const [i, entry] of this.live()) if (heldAtBreak(entry.match, this.released[i])) this.released[i] = entry.match.period;
    this.brk = null;
  }

  // ---------- ações dos treinadores (já autenticados pelo WebSocket) ----------
  decide(index, { entry: entryIndex, side, change }) {
    if (this.done) throw Error('A rodada já terminou.');
    if (!Number.isInteger(entryIndex) || !this.sideOf(index, entryIndex).includes(side)) throw Error('Você só mexe no seu time.');
    const entry = this.round.entries[entryIndex];
    if (entry.match.finished) throw Error('A partida já terminou.');
    const clean = cleanChange(change);
    if (!clean) throw Error('Mudança inválida.');
    // No intervalo a decisão vale já (todos os aparelhos estão parados nele); com bola rolando, um pouco à frente.
    const held = heldAtBreak(entry.match, this.released[entryIndex]);
    const tick = held ? entry.match.tick : Math.max(entry.match.tick, this.horizon) + LEAD;
    // No intervalo o motor confere e aplica já; com bola rolando, conferimos o básico e a decisão espera o tick dela.
    if (held) V2.liveDecide(entry.match, side, structuredClone(clean));
    else this.probe(entry, entryIndex, side, clean);
    const record = { seq: ++this.seq, entry: entryIndex, side, change: clean, tick, by: index };
    this.decisions.push(record);
    if (!held) (this.queues[entryIndex] ||= []).push(record); // ticks crescentes: a fila continua em ordem
    return record;
  }
  // Conferência antes de aceitar uma decisão para daqui a pouco (no tick dela o motor confere de novo).
  probe(entry, entryIndex, side, change) {
    const team = entry.match.teams[side];
    if (!team) throw Error('Lado inválido.');
    if (change.sub) {
      const left = entry.match.subsLeft(side) - entry.match.pending(side).filter(d => d.type === 'sub').length -
        (this.queues[entryIndex] || []).filter(d => d.side === side && d.change.sub).length;
      if (left <= 0) throw Error('Sem substituições restantes.');
      const onPitch = new Set(entry.match.onPitch(side).filter(s => !s.sentOff).map(s => s.id));
      if (!onPitch.has(change.sub.out)) throw Error('Esse jogador não está em campo.');
      if (onPitch.has(change.sub.in) || !team.byId.get(change.sub.in)) throw Error('Esse jogador não está no banco.');
    }
  }
  vote(index, speed) {
    if (this.halfSeconds) throw Error('A duração é definida nas configurações da liga.');
    if (!this.participants.includes(index)) throw Error('Só quem joga a rodada vota na velocidade.');
    if (!SPEEDS.includes(speed)) throw Error('Velocidade inválida.');
    this.votes[index] = speed;
  }
  pauseBy(index, now) {
    if (!this.participants.includes(index)) throw Error('Só quem joga a rodada pode pausar.');
    if (this.pause) throw Error('O jogo já está pausado.');
    if (this.brk) throw Error('Já é intervalo.');
    if ((this.pausesUsed[index] || 0) >= PAUSES_PER_COACH) throw Error('Você já usou as suas pausas desta rodada.');
    this.pausesUsed[index] = (this.pausesUsed[index] || 0) + 1;
    this.pause = { by: index, until: now + PAUSE_MS / this.rate };
  }
  resumeBy(index) {
    if (!this.pause) return;
    if (this.pause.by !== index) throw Error('Só quem pausou pode retomar (ou espere o tempo da pausa acabar).');
    this.pause = null;
  }
  breakReady(index) {
    if (!this.brk) return;
    if (!this.brk.ready.includes(index)) this.brk.ready.push(index);
  }

  // O que o aparelho precisa para entrar na rodada (no começo ou no meio dela).
  snapshot(connected) {
    return { active: !this.done, startedAt: this.startedAt, horizon: this.done ? FREE : this.horizon, lead: LEAD, speed: this.speed(connected), votes: this.votes,
      pause: this.pause, pausesUsed: this.pausesUsed, pausesPerCoach: PAUSES_PER_COACH, brk: this.brk, released: this.released,
      halfSeconds: this.halfSeconds, breakSeconds: BREAK_MS / 1000, decisions: this.decisions, seq: this.seq, participants: this.participants };
  }
  // pl/bl: quanto falta da pausa e do intervalo, em ms (o relógio do aparelho pode estar adiantado ou atrasado).
  clock(connected, now = Date.now()) {
    return { type: 'live-clock', h: this.done ? FREE : this.horizon, halfSeconds: this.halfSeconds, s: this.speed(connected), p: this.pause, b: this.brk, r: this.released, v: this.votes, u: this.pausesUsed,
      pl: this.pause ? Math.max(0, Math.round((this.pause.until - now) * this.rate)) : 0, bl: this.brk ? Math.max(0, Math.round((this.brk.until - now) * this.rate)) : 0 };
  }
  // Registro gravado (refaz a rodada se o servidor reiniciar no meio).
  record() {
    return { startedAt: this.startedAt, halfSeconds: this.halfSeconds, last: this.last, phaseBase: this.phaseBase, phaseElapsed: this.phaseElapsed, pause: this.pause, brk: this.brk, participants: this.participants, decisions: this.decisions, horizon: this.horizon, released: this.released, votes: this.votes, pausesUsed: this.pausesUsed, seq: this.seq, forcedAssistants: this.forcedAssistants, watching: [...this.watching] };
  }
}
