// Horários em Brasília. Mantém a leitura dos calendários antigos.
export const ROUNDS_PER_DAY = { 1: ['20:00'], 3: ['12:00', '18:00', '22:00'], 5: ['10:00', '13:00', '16:00', '19:00', '22:00'], 10: ['08:00', '09:30', '11:00', '12:30', '14:00', '15:30', '17:00', '18:30', '20:00', '21:30'] };
const MIN = 60_000, DAY = 1440 * MIN, OFFSET = -3 * 60 * MIN;
const validTime = time => typeof time === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time);
const minuteOf = time => { const [h, m] = time.split(':').map(Number); return h * 60 + m; };
export const HALF_SECONDS = [10, 20, 30, 45];
export const DEFAULT_HALF_SECONDS = 45; // ligas novas: a animação acompanha melhor o relógio (as antigas mantêm o que escolheram)
export function halfSeconds(value = DEFAULT_HALF_SECONDS) {
  const n = Number(value);
  if (!HALF_SECONDS.includes(n)) throw Error('Escolha 10, 20, 30 ou 45 segundos por tempo.');
  return n;
}
export function makeSchedule(input) {
  const duration = halfSeconds(input.halfSeconds);
  if (!input.scheduleType) {
    const times = ROUNDS_PER_DAY[input.roundsPerDay];
    if (!Array.isArray(times)) throw Error('Escolha 1, 3, 5 ou 10 rodadas por dia.');
    return { roundsPerDay: Number(input.roundsPerDay), times, halfSeconds: duration };
  }
  const kind = input.scheduleType;
  if (!['daily', 'sequence', 'marathon'].includes(kind)) throw Error('Formato de calendário inválido.');
  const intervalMinutes = Number(input.intervalMinutes);
  if (!Number.isInteger(intervalMinutes) || intervalMinutes < 1 || intervalMinutes > 60) throw Error('Escolha uma pausa de 1 a 60 minutos entre rodadas.');
  const roundsPerDay = kind === 'marathon' ? 1 : Number(input.roundsPerDay);
  if (!Number.isInteger(roundsPerDay) || roundsPerDay < 1 || roundsPerDay > 30) throw Error('Escolha de 1 a 30 rodadas por dia.');
  let times = input.times;
  if (kind === 'sequence') {
    if (!Array.isArray(times) || times.length !== 1 || !validTime(times[0])) throw Error('Informe um horário de início válido.');
    const start = minuteOf(times[0]);
    if (start + (roundsPerDay - 1) * intervalMinutes >= 1440) throw Error('A sequência deve terminar antes da meia-noite.');
    times = Array.from({ length: roundsPerDay }, (_, i) => {
      const min = start + i * intervalMinutes;
      return String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0');
    });
  }
  if (!Array.isArray(times) || times.length !== roundsPerDay || !times.every(validTime) || new Set(times).size !== times.length) throw Error('Preencha horários válidos e diferentes.');
  const sorted = [...times].sort();
  if (kind !== 'sequence' && sorted.length > 1 && sorted.some((time, i) => {
    const next = minuteOf(sorted[(i + 1) % sorted.length]) + (i === sorted.length - 1 ? 1440 : 0);
    return next - minuteOf(time) < intervalMinutes + 1;
  })) throw Error('Os horários precisam respeitar a pausa mínima entre rodadas.');
  return { kind, roundsPerDay, times: sorted, intervalMinutes, halfSeconds: duration, relaxedFitness: true };
}
export function nextRoundTime(schedule, now, { lastRoundAt = null, lastStartAt = null, complete = false, shifted = null } = {}) {
  if (!schedule?.times?.length) return null;
  const gap = (schedule.intervalMinutes || 0) * MIN;
  // Temporada encerrada no meio da sessão: a próxima começa no horário seguinte da mesma sessão.
  if (shifted?.pending?.length) {
    const planned = shifted.pending[0];
    // Sem sobrepor jogos: se o horário já passou, atrasa a sessão e dá a pausa configurada.
    return schedule.kind === 'daily' ? Math.max(planned, now + 1000, (lastRoundAt || now) + gap) : planned > now ? planned : Math.max(now + 1000, (lastRoundAt || now) + gap);
  }
  // Maratona: o intervalo conta entre inícios; se a partida atrasar, preserva uma pausa.
  // Uma temporada encerrada só volta a iniciar no próximo horário diário.
  if (schedule.kind === 'marathon' && lastRoundAt && !complete) {
    const planned = (lastStartAt || lastRoundAt) + gap;
    return planned > now ? planned : Math.max(now + 1000, lastRoundAt + gap);
  }
  const threshold = Math.max(now + 1000, (lastRoundAt || 0) + gap, (shifted?.resumeAfter || 0) + 1000);
  const localDay = Math.floor((threshold + OFFSET) / DAY) * DAY - OFFSET;
  const candidates = [];
  for (const day of [0, 1, 2]) for (const time of (schedule.kind === 'sequence' ? schedule.times.slice(0, 1) : schedule.times)) candidates.push(localDay + day * DAY + minuteOf(time) * MIN);
  return candidates.filter(time => time >= threshold).sort((a, b) => a - b)[0] || null;
}

// Consome a rodada atual e usa o horário real como âncora para as próximas.
// resumeAfter evita repetir os horários originais quando a sessão foi antecipada.
export function advanceSession(schedule, scheduledAt, startedAt, shifted = null, early = false) {
  if (!schedule?.times?.length || !scheduledAt || schedule.kind === 'marathon') return null;
  if (shifted?.pending?.length) {
    const [head, ...rest] = shifted.pending;
    return { pending: rest.map(t => startedAt + t - head), resumeAfter: shifted.resumeAfter };
  }
  if (!early && !['daily', 'sequence'].includes(schedule.kind)) return null;
  const day = Math.floor((scheduledAt + OFFSET) / DAY) * DAY - OFFSET;
  const times = schedule.times.map(time => day + minuteOf(time) * MIN);
  const remainder = times.filter(t => t > scheduledAt);
  return { pending: remainder.map(t => startedAt + t - scheduledAt), resumeAfter: Math.max(scheduledAt, ...times) };
}
