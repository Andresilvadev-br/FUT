import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSchedule, nextRoundTime } from '../src/schedule.js';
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
