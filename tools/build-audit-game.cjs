'use strict';
// Build de auditoria, nunca distribuído: inicializa uma rodada real sem as
// telas de introdução. O mesmo gancho é aplicado à versão publicada e candidata.
const { readFileSync, writeFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { execFileSync } = require('node:child_process');
const root = resolve(process.argv[2] || '.');
const path = resolve(root,'src/app.js');
const old = readFileSync(path,'utf8');
const marker='  window.__brasfcLive = () =>';
if (!old.includes(marker)) throw Error('Gancho de auditoria incompatível');
const hook = `  window.__brasfcTest.auditStart = async (speed, count = 1, entrance = false) => {
    UltraPitch.set({ mode: 'ultrapitch', quality: 'media', entrance, audio: { master: 0 } });
    const teams = ['bra-1-1','bra-2-1','arg-1-1','arg-2-1'];
    const state = V2.createCareer(activeCatalog(), ['BRA','ARG'], teams.slice(0,count).map((clubId,i)=>({ name:'Auditoria '+i,clubId })), 'stutter-repro');
    let outcome;
    for (let i=0;i<count;i++) outcome=V2.submitTurn(state,{live:true});
    if (!outcome?.round?.entries.some(entry=>entry.match)) throw Error('Rodada de auditoria sem partidas');
    state.liveLog={year:state.year,week:state.week,engine:outcome.round.engine,tick:0,decisions:V2.assistantOff(state,outcome.round)};
    await createSave(state);
    enterCareer(); modal=null;
    startLive(outcome.round,0); live.speed=speed; live.paused=false;
    render();
    paintLive();
    return live.mms?.length || 0;
  };
`;
try {
  writeFileSync(path,old.replace(marker,hook+marker));
  execFileSync(process.execPath,['tools/build.mjs',resolve(root,'dist/audit-game.html')],{cwd:root,stdio:'inherit'});
} finally { writeFileSync(path,old); }
