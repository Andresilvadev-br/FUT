// Horários em Brasília. Mantém a leitura dos calendários antigos.
export const ROUNDS_PER_DAY = { 1: ['20:00'], 3: ['12:00', '18:00', '22:00'], 5: ['10:00', '13:00', '16:00', '19:00', '22:00'], 10: ['08:00', '09:30', '11:00', '12:30', '14:00', '15:30', '17:00', '18:30', '20:00', '21:30'] };
const MIN = 60_000, DAY = 1440 * MIN, OFFSET = -3 * 60 * MIN;
const validTime = time => typeof time === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time);
const minuteOf = time => { const [h, m] = time.split(':').map(Number); return h * 60 + m; };
export function makeSchedule(input) {
  if (!input.scheduleType) {
    const times = ROUNDS_PER_DAY[input.roundsPerDay];
    if (!Array.isArray(times)) throw Error('Escolha 1, 3, 5 ou 10 rodadas por dia.');
    return { roundsPerDay: Number(input.roundsPerDay), times };
  }
  const kind = input.scheduleType;
  if (!['daily', 'marathon'].includes(kind)) throw Error('Formato de calendário inválido.');
  const intervalMinutes = Number(input.intervalMinutes);
  if (!Number.isInteger(intervalMinutes) || intervalMinutes < 1 || intervalMinutes > 60) throw Error('Escolha uma pausa de 1 a 60 minutos entre rodadas.');
  const roundsPerDay = kind === 'marathon' ? 1 : Number(input.roundsPerDay);
  if (![1, 2, 3].includes(roundsPerDay)) throw Error('Escolha de 1 a 3 rodadas por dia.');
  const times = input.times;
  if (!Array.isArray(times) || times.length !== roundsPerDay || !times.every(validTime) || new Set(times).size !== times.length) throw Error('Preencha horários válidos e diferentes.');
  const sorted = [...times].sort();
  if (sorted.length > 1 && sorted.some((time, i) => {
    const next = minuteOf(sorted[(i + 1) % sorted.length]) + (i === sorted.length - 1 ? 1440 : 0);
    return next - minuteOf(time) < intervalMinutes + 1;
  })) throw Error('Os horários precisam respeitar a pausa mínima entre rodadas.');
  return { kind, roundsPerDay, times: sorted, intervalMinutes, relaxedFitness: true };
}
export function nextRoundTime(schedule, now, { lastRoundAt = null, complete = false } = {}) {
  if (!schedule?.times?.length) return null;
  const gap = (schedule.intervalMinutes || 0) * MIN;
  // Maratona: começa no horário marcado, depois pausa entre o apito final e a próxima rodada.
  // Uma temporada encerrada só volta a iniciar no próximo horário diário.
  if (schedule.kind === 'marathon' && lastRoundAt && !complete) return Math.max(now + 1000, lastRoundAt + gap);
  const threshold = Math.max(now + 1000, (lastRoundAt || 0) + gap);
  const localDay = Math.floor((threshold + OFFSET) / DAY) * DAY - OFFSET;
  const candidates = [];
  for (const day of [0, 1, 2]) for (const time of schedule.times) candidates.push(localDay + day * DAY + minuteOf(time) * MIN);
  return candidates.filter(time => time >= threshold).sort((a, b) => a - b)[0] || null;
}
