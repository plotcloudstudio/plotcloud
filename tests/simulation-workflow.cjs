const {chromium}=require('playwright'),assert=require('node:assert/strict');
const base=process.env.TEST_BASE||'http://127.0.0.1:8765';
// 2026-12-01: Sun hours and Daylight run in the Workspace (sun family b711c40; Daylight page and emb/daylight.html removed in f1f206c).
// The old study pages' custom grid (now sun-period.cjs on the engine page), save-acknowledgement timeout and retry (the Workspace
// saves in the page, no iframe handshake) and long-run confirm/Cancel (replaced by the time estimate, workspace-quality.cjs) went
// with them. What still matters for a result someone keeps: a result whose settings were changed afterwards cannot be saved as if
// it matched them, the saved count does not move, running again makes it savable, and a double click saves one result only.
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--enable-unsafe-swiftshader']});
try{const p=await browser.newPage({viewport:{width:1600,height:1000}}),errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error('PAGE',e.message);});
 await p.goto(base+'/mvp/');await p.waitForFunction(()=>document.querySelector('#app h1'));
 const pid=await p.evaluate(async()=>{const S=await import('./js/store.js');S.reset();const id=S.projects()[0].id;localStorage.setItem('pc-mvp-current',id);return id;});
 await p.goto(base+'/mvp/#/workspace/'+pid);await p.waitForFunction(()=>window.__ws2?.inst.persp.ready&&window.__ws2?.inst.plan.ready,null,{timeout:180000});
 await p.evaluate(()=>document.querySelector('.pc-start .x')?.click());
 const runs=id=>p.evaluate(async([pid,id])=>(await import('./js/store.js')).project(pid).runs.filter(r=>r.simId===id).length,[pid,id]);
 const run=async()=>{await p.click('.sp-studycard [data-st=run]');await p.waitForFunction(()=>{const s=window.__wsStudy.state();return !s.busy&&(s.res||s.err);},null,{timeout:300000});assert.equal(await p.evaluate(()=>window.__wsStudy.state().err),'');};
 const save=()=>p.locator('.sp-studyres [data-st=save]').first();
 for(const id of ['sunhours','daylight']){
  await p.evaluate(id=>window.__wsStudy.open(id),id);await p.locator('.sp-studycard [data-st=run]').waitFor();
  assert.equal(await p.locator('.sp-studyres [data-st=save]').count(),0,id+': nothing to save before a run');
  await run();assert(await save().isEnabled(),id+': a fresh result can be saved');
  const before=await runs(id);
  // change a setting the result depends on: after a result the settings fold into the card's Settings section
  const fold=p.locator('.sp-studycard details.sp-set').first();if(!(await fold.evaluate(d=>d.open)))await fold.locator('summary').click();
  if(id==='sunhours')await p.click('.sp-studycard [data-st-set="day:06-21"]');
  else{const rf=p.locator('.sp-studycard [data-dl=dlRf]');for(let i=0;i<3&&!(await rf.isVisible());i++){const n=await rf.evaluate(e=>{let d=e.closest('details:not([open])');if(!d)return 0;d.open=true;return 1;});if(!n)break;}   /* the folds are opened from the page: after the Sun hours run the software renderer keeps the page busy longer than Playwright's 30 s click wait (2026-12-05) */   /* reflectances sit in a folded section; open it like a person would */await rf.fill('0.35');await rf.dispatchEvent('change');}
  await p.waitForTimeout(300);
  assert(await save().isDisabled(),id+': after a settings change the old result cannot be saved');
  assert.match(await p.locator('.sp-studycard details.sp-set>summary').first().innerText(),/changed: Start again to update/,id+': the card says the settings changed');
  assert(await p.locator('[data-st=xlview]').first().isDisabled(),id+': nor added to the Export list');
  assert.equal(await runs(id),before,id+': nothing was saved');
  await run();assert(await save().isEnabled(),id+': running again makes it savable');
  // a double click saves one result
  await p.evaluate(()=>{for(let i=0;i<2;i++)document.querySelector('.sp-studyres [data-st=save]')?.click();});
  await p.waitForTimeout(300);if(await p.evaluate(()=>/Save as version v\d+\?/.test(document.querySelector('.sp-studyres')?.innerText||'')))await p.evaluate(()=>{for(let i=0;i<2;i++)document.querySelector('.sp-studyres [data-st=save]')?.click();});
  await p.waitForFunction(()=>window.__wsStudy.state().saved||window.__wsStudy.state().err,null,{timeout:60000});await p.waitForTimeout(500);
  assert.equal(await runs(id),before+1,id+': a double click saves exactly one result');
  const last=await p.evaluate(async([pid,id])=>(await import('./js/store.js')).project(pid).runs.filter(r=>r.simId===id).at(-1),[pid,id]);
  assert.equal(last.source,'workspace');assert(last.settings.engineVersion,id+' records the engine version');
  if(id==='daylight')assert.equal(last.settings.rf,0.35,'the saved Daylight result records the changed reflectance');
  console.log(id,'stale guard and single save ok');
 }
 await p.screenshot({path:(process.env.SHOT_DIR||require('os').tmpdir())+'/simulation-workflow.png'});
 assert.deepEqual(errors,[]);console.log('PASS simulation workflow: changed settings block saving a stale result, rerun restores it, one save per click burst (Sun hours, Daylight)');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1)});
