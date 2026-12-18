import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSchedule, nextRoundTime, advanceSession } from '../src/schedule.js';
const at = time => Date.parse('2026-12-18T'+time+':00-03:00');
test('horários personalizados de 1 a 3 rodadas, pausa mínima e rejeição de horários inválidos',()=>{
  const input={scheduleType:'daily',roundsPerDay:2,intervalMinutes:5,times:['18:20','12:00']};
  const s=makeSchedule(input);
  assert.deepEqual(s.times,['12:00','18:20']);
  assert.equal(nextRoundTime(s,at('12:01')),at('18:20'));
  assert.throws(()=>makeSchedule({...input,times:['18:20','18:22']}),/pausa/);
  assert.throws(()=>makeSchedule({...input,times:['24:00','18:20']}),/horários/);
  assert.throws(()=>makeSchedule({...input,times:['18:20','18:20']}),/horários/);
  assert.deepEqual(makeSchedule({roundsPerDay:3}).times,['12:00','18:00','22:00']);
});
test('maratona marca a próxima rodada 5 minutos após o término da anterior',()=>{
  const s=makeSchedule({scheduleType:'marathon',intervalMinutes:5,times:['18:20']});
  assert.equal(nextRoundTime(s,at('18:00')),at('18:20'));
  assert.equal(nextRoundTime(s,at('18:24'),{lastRoundAt:at('18:23')}),at('18:28'));
  assert.equal(nextRoundTime(s,at('22:01'),{lastRoundAt:at('22:00'),complete:true}),at('18:20')+86400000);
});

test('dez rodadas às 19:00 com intervalo de dez minutos: unanimidade às 15:00 remarca todo o bloco', () => {
  const s = makeSchedule({scheduleType:'sequence',roundsPerDay:10,intervalMinutes:10,times:['19:00']});
  assert.deepEqual(s.times,['19:00','19:10','19:20','19:30','19:40','19:50','20:00','20:10','20:20','20:30']);
  assert.equal(nextRoundTime(s, at('14:00')), at('19:00'));
  const shifted = advanceSession(s, at('19:00'), at('15:00'), null, true);
  assert.equal(shifted.pending.length, 9);
  assert.equal(shifted.pending[0], at('15:10'));
  assert.equal(shifted.pending[8], at('16:30'));
  assert.equal(nextRoundTime(s, at('15:04'), {lastRoundAt:at('15:04'), shifted}), at('15:10'));
  // A partida ultrapassou 15:10: preserva o descanso e desloca as restantes.
  const delayed = nextRoundTime(s, at('15:12'), {lastRoundAt:at('15:12'), shifted});
  assert.equal(delayed, at('15:22'));
  const later = advanceSession(s, delayed, delayed, shifted);
  assert.equal(later.pending[0], at('15:32'));
  assert.equal(nextRoundTime(s, at('16:34'), {lastRoundAt:at('16:34'), shifted:{...shifted,pending:[]}}), at('19:00')+86400000, 'horários originais não repetem');
  assert.equal(nextRoundTime(s, at('19:05')), at('19:00')+86400000, 'uma nova sessão não começa no meio do bloco');
});
test('maratona conta o intervalo a partir do início real, sem sobreposição', () => {
  const s = makeSchedule({scheduleType:'marathon',intervalMinutes:10,times:['19:00']});
  assert.equal(nextRoundTime(s, at('15:04'), {lastRoundAt:at('15:04'),lastStartAt:at('15:00')}), at('15:10'));
  assert.equal(nextRoundTime(s, at('15:12'), {lastRoundAt:at('15:12'),lastStartAt:at('15:00')}), at('15:22'));
});

test('1 a 30 rodadas diárias e em sequência, com segundos por tempo validados',()=>{
  const s=makeSchedule({scheduleType:'sequence',roundsPerDay:30,intervalMinutes:5,times:['16:00'],halfSeconds:45});
  assert.equal(s.times.length,30); assert.equal(s.times[29],'18:25'); assert.equal(s.halfSeconds,45);
  const daily=makeSchedule({scheduleType:'daily',roundsPerDay:30,intervalMinutes:1,times:s.times,halfSeconds:10});
  assert.equal(daily.times.length,30);
  assert.throws(()=>makeSchedule({scheduleType:'sequence',roundsPerDay:31,intervalMinutes:5,times:['16:00']}),/30/);
  assert.throws(()=>makeSchedule({scheduleType:'sequence',roundsPerDay:1,intervalMinutes:5,times:['16:00'],halfSeconds:60}),/45/);
});
