const assert=require('node:assert/strict'),{chromium}=require('playwright');
const base=process.env.TEST_BASE||'http://127.0.0.1:8765';
// 2026-12-01: Sun hours and Daylight run in the Workspace (b711c40, f1f206c). The old study pages' #pilotCharts canvas list, its
// paging and its high-DPI bitmap checks went with them. Each Workspace result has one chart in its study card (an SVG histogram,
// sp-hist); the chart pictures for reports come from figure sets (covered by workspace-figsets and workspace-export-list).
// This checks that the chart is drawn from the real result and stays inside the card at common desktop sizes, and that the
// Daylight map switch (formerly the chart hit test on #cCrit) still changes what is shown.
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({viewport:{width:1500,height:1000},deviceScaleFactor:2}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));await p.goto(base+'/mvp/');await p.waitForFunction(()=>document.querySelector('#app h1'));
  const pid=await p.evaluate(async()=>{const S=await import('./js/store.js');S.reset();const id=S.projects()[0].id;localStorage.setItem('pc-mvp-current',id);return id;});
  await p.goto(base+'/mvp/#/workspace/'+pid);await p.waitForFunction(()=>window.__ws2?.inst.persp.ready&&window.__ws2?.inst.plan.ready,null,{timeout:180000});
  await p.evaluate(()=>document.querySelector('.pc-start .x')?.click());
  for(const id of ['sunhours','daylight']){
   await p.evaluate(id=>window.__wsStudy.open(id),id);await p.locator('.sp-studycard [data-st=run]').waitFor();
   await p.click('.sp-studycard [data-st=run]');await p.waitForFunction(()=>{const s=window.__wsStudy.state();return !s.busy&&(s.res||s.err);},null,{timeout:300000});
   assert.equal(await p.evaluate(()=>window.__wsStudy.state().err),'',id);
   for(const [width,height]of [[1280,720],[1366,768],[1920,1080]]){
    await p.setViewportSize({width,height});await p.waitForTimeout(400);
    const chart=p.locator('.sp-studycard svg.sp-hist').first();await chart.scrollIntoViewIfNeeded();
    const layout=await chart.evaluate(svg=>{const r=svg.getBoundingClientRect(),c=svg.closest('.sp-studycard').getBoundingClientRect();return{w:r.width,h:r.height,inside:r.left>=c.left-1&&r.right<=c.right+1,bars:[...svg.querySelectorAll('rect')].filter(b=>parseFloat(b.getAttribute('height'))>0&&parseFloat(b.getAttribute('width'))>0).length};});
    console.log(id,width,height,JSON.stringify(layout));
    await p.screenshot({path:(process.env.SHOT_DIR||require('os').tmpdir())+'/charts-list-'+id+'-'+width+'.png'});
    assert(await chart.isVisible(),id+' chart visible at '+width);assert(layout.w>100&&layout.h>40,id+' chart has a readable size');assert(layout.inside,id+' chart stays inside the study card');assert(layout.bars>0,id+' chart draws data from the result');
   }
   if(id==='daylight'){
    await p.setViewportSize({width:1500,height:1000});await p.click('.sp-studycard [data-st-view=ase]');
    assert.equal(await p.evaluate(()=>window.__wsStudy.state().res.view),'ase','The map switch shows sunlight exposure');
    assert.equal(await p.locator('.sp-studycard [data-st-view=ase]').getAttribute('aria-pressed'),'true');
   }
  }
  assert.deepEqual(errors,[]);console.log('PASS: Workspace result charts drawn from real Sun hours and Daylight runs, inside the card at 1280-1920 px; Daylight map switch works');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
