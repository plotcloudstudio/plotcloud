const assert=require('node:assert/strict'),{chromium}=require('playwright');
const base=process.env.TEST_BASE||'http://127.0.0.1:8765';
// 2026-12-02: Wind, Stormwater and Snow run only in the Workspace (since 2026-11-01). Results used to offer them in the batch list,
// where each failed after ~75 s ("The engine did not start": emb/wind.html and emb/stormwater.html are gone, Snow has no batch
// engine). They are now listed as Workspace studies with a link, compare offers "Open it", and a batch request answers at once.
const WS=['wind','stormwater','snow'],BATCH=['daylight','sunhours','radiation','utci','vent','acoustics'];
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--enable-unsafe-swiftshader']});try{
 const p=await browser.newPage({viewport:{width:1500,height:1000}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'/mvp/');await p.waitForFunction(()=>document.querySelector('#app h1'));
 const pid=await p.evaluate(async()=>{const S=await import('./js/store.js');S.reset();const id=S.projects()[0].id;localStorage.setItem('pc-mvp-current',id);return id;});
 await p.goto(base+'/mvp/#/results/'+pid);await p.locator('#btList').waitFor();await p.waitForTimeout(1500);
 const picks=await p.evaluate(()=>[...document.querySelectorAll('[data-pick]')].map(e=>e.dataset.pick));
 for(const id of WS)assert(!picks.includes(id),id+' is not offered for a batch');
 for(const id of BATCH)assert(picks.includes(id),id+' is still offered for a batch');
 const links=await p.evaluate(()=>[...document.querySelectorAll('.bt-hand a')].map(a=>a.getAttribute('href')));
 for(const id of WS)assert(links.some(h=>h.startsWith('#/simulations/'+id+'?')),id+' is linked as a Workspace study');
 console.log('PASS batch list: '+picks.join(',')+'; Workspace links for '+WS.join(', '));
 // a request that still reaches the batch (an old run group, say) fails at once with where to run it
 const t0=Date.now();await p.evaluate(([pid,v])=>window.__res.batch.add([{simId:'wind',projectId:pid,versionId:v}]),[pid,await p.evaluate(async id=>(await import('./js/store.js')).project(id).versions.at(-1).id,pid)]);
 await p.waitForFunction(()=>window.__res.batch.items().some(x=>x.simId==='wind'&&x.status==='failed'),null,{timeout:15000});
 const it=await p.evaluate(()=>window.__res.batch.items().find(x=>x.simId==='wind'));assert.match(it.why,/runs in the Workspace/);
 console.log('PASS a Wind batch request fails in',Date.now()-t0,'ms:',it.why);
 // compare one simulation: Wind not run says so, with Open it (not Run it now)
 await p.selectOption('#scope','sim');await p.selectOption('#simSel','wind');await p.waitForTimeout(1000);
 assert.match(await p.locator('#ma').innerText(),/Not run on v\d/);assert.equal(await p.locator('#ma [data-runnow]').count(),0,'no Run it now for a Workspace study');
 const open=p.locator('#ma a',{hasText:'Open it'});assert.equal(await open.count(),1);
 // the link opens the Workspace with the Wind card
 await p.locator('.bt-hand a[href^="#/simulations/wind?"]').click();
 await p.waitForFunction(()=>location.hash.startsWith('#/workspace'),null,{timeout:30000});
 await p.waitForFunction(()=>window.__ws2?.inst.persp.ready&&window.__ws2?.inst.plan.ready,null,{timeout:180000});
 await p.waitForFunction(()=>window.__wsStudy?.state().id==='wind',null,{timeout:30000});
 assert.deepEqual(errors,[]);console.log('PASS Results: Wind, Stormwater and Snow point to the Workspace; compare offers Open it; the link opens the Wind card');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
