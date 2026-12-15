'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({reducedMotion:'reduce'});
    await page.goto(pathToFileURL(resolve('dist/BRASFC-V2.html')).href);
    await page.waitForFunction(()=>typeof V2Saves?.indexed==='function' && typeof V2?.createCareer==='function');
    const result=await page.evaluate(async()=>{
      const db=await new Promise((ok,fail)=>{
        const r=indexedDB.open('BRASFC V2',1);
        r.onupgradeneeded=()=>r.result.createObjectStore('storage');
        r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error);
      });
      const store=V2Saves.indexed(db), id='checkpoint-audit';
      const get=key=>new Promise((ok,fail)=>{
        const r=db.transaction('storage','readonly').objectStore('storage').get(key);
        r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error);
      });
      try {
        const state=V2.createCareer(V2.defaultCatalog(),['BRA','ARG'],[{name:'Teste',clubId:'bra-1-1'}],'journal-audit');
        state.liveLog={engine:V2.engineVersion,year:state.year,week:state.week,tick:0,decisions:[]};
        const summary={id,year:state.year,week:state.week,updated:Date.now(),label:'Teste'};
        await store.save(id,state,summary,null);
        let revision=1;
        for(let tick=100;tick<=1000;tick+=100){
          const saved=await store.checkpoint(id,{...state.liveLog,tick},summary,revision);
          revision=saved.revision;
        }
        const raw=await get('save:'+id), journal=await get('save-live:'+id), loaded=await store.load(id);
        let conflict=false, invalid=false;
        try{await store.checkpoint(id,{...state.liveLog,tick:1100},summary,1)}catch{conflict=true}
        try{await store.checkpoint(id,{...state.liveLog,tick:-1},summary,revision)}catch{invalid=true}
        const unchanged=(await store.load(id)).state.liveLog.tick;
        state.liveLog.tick=1200;
        const saved=await store.save(id,state,summary,revision);
        const backup=await get('save-backup:'+id), final=await store.load(id);
        const cleared=(await get('save-live:'+id))===undefined;
        await store.checkpoint(id,{...state.liveLog,tick:1300},summary,saved.revision);
        await store.remove(id,saved.revision+1);
        return {rawRevision:raw.revision,rawTick:raw.state.liveLog.tick,journalRevision:journal.revision,loadedTick:loaded.state.liveLog.tick,loadedRevision:loaded.revision,conflict,invalid,unchanged,backupTick:backup.state.liveLog.tick,finalTick:final.state.liveLog.tick,cleared,removed:(await get('save-live:'+id))===undefined && (await get('save:'+id))===undefined};
      } finally {db.close()}
    });
    console.log(JSON.stringify(result));
    assert.deepEqual(result,{rawRevision:1,rawTick:0,journalRevision:11,loadedTick:1000,loadedRevision:11,conflict:true,invalid:true,unchanged:1000,backupTick:1000,finalTick:1200,cleared:true,removed:true});
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
