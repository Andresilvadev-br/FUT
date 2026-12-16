'use strict';
// Exercita o mesmo save/worker empacotado no HTML offline e em origem HTTP.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { createServer } = require('node:http');
const html = resolve(process.argv[2] || 'dist/BRASFC-V2.html');
(async () => {
  const bytes = readFileSync(html);
  const server = createServer((req,res) => { res.setHeader('Content-Type','text/html; charset=utf-8'); res.end(bytes); });
  await new Promise(ok => server.listen(0,'127.0.0.1',ok));
  const browser = await chromium.launch();
  try {
    for (const [kind,url] of [['offline',pathToFileURL(html).href],['http','http://127.0.0.1:'+server.address().port]]) {
      const context = await browser.newContext({ reducedMotion:'reduce' });
      const page = await context.newPage();
      await page.goto(url);
      await page.waitForFunction(() => typeof V2Saves?.background === 'function' && typeof V2?.createCareer === 'function');
      const result = await page.evaluate(async () => {
        const db = await new Promise((ok,fail) => {
          const r = indexedDB.open('BRASFC V2',1);
          r.onupgradeneeded=()=>r.result.createObjectStore('storage');
          r.onsuccess=()=>ok(r.result); r.onerror=()=>fail(r.error);
        });
        const store = V2Saves.indexed(db), id = 'worker-test';
        const state = V2.createCareer(V2.defaultCatalog(),['BRA','ARG'],[{name:'Teste',clubId:'bra-1-1'}],'worker-audit');
        state.liveLog = { year:state.year, week:state.week, tick:0, decisions:[] };
        const summary = {id, year:state.year, week:state.week, updated:Date.now(), label:'Teste'};
        await store.save(id,state,summary,null);
        const worker=V2Saves.background();
        const until=performance.now()+8000;
        while(worker && !worker.ready && performance.now()<until) await new Promise(r=>setTimeout(r,50));
        if (!worker?.ready) { worker?.close(); db.close(); return {ready:false}; }
        try {
          const first=await worker.checkpoint(id,{...state.liveLog,tick:120},summary,1);
          const loaded=await store.load(id);
          let conflict=false;
          try { await worker.checkpoint(id,{...state.liveLog,tick:200},summary,1); } catch { conflict=true; }
          const still=await store.load(id);
          // A gravação tradicional continua compatível e cria a cópia anterior.
          state.liveLog.tick=180;
          const normal=await store.save(id,state,summary,first.revision);
          const final=await store.load(id);
          const backup=await new Promise((ok,fail)=>{
            const r=db.transaction('storage','readonly').objectStore('storage').get('save-backup:'+id);
            r.onsuccess=()=>ok(r.result); r.onerror=()=>fail(r.error);
          });
          await store.remove(id,normal.revision);
          return {ready:true, revision:first.revision, tick:loaded.state.liveLog.tick, conflict, unchanged:still.state.liveLog.tick, final:final.state.liveLog.tick, backup:backup.state.liveLog.tick};
        } finally { worker.close(); db.close(); }
      });
      console.log(kind,JSON.stringify(result));
      assert.deepEqual(result,{ready:true,revision:2,tick:120,conflict:true,unchanged:120,final:180,backup:120},kind+' must preserve save and revision');
      await context.close();
    }
  } finally { await browser.close(); await new Promise(ok=>server.close(ok)); }
})().catch(error=>{console.error(error);process.exitCode=1;});
