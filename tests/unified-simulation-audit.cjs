const assert=require('node:assert/strict'),{chromium}=require('playwright');
const base=process.env.TEST_BASE||'http://127.0.0.1:8765';
// 2026-12-01: most studies left their own pages for the Workspace (sun family b711c40; interior studies e57c320, f1f206c; vent and
// acoustics 638d401). Their old links must land on the project's Workspace with that study's card open. The pages that remain:
// Structure (its own native layout), the removed Noise route, and Ventilation's detail page (?detail=1), the one unified #eng page left.
const sims=['sunhours','wind','daylight','vent','spacesyntax','movementdepth','isovist','cameras','views','acoustics','evac','structure','stormwater','wayfinding','privacy','noise','vent?detail=1'];
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--enable-unsafe-swiftshader']});try{
 const rows=[];
 for(const route of sims.filter(r=>!process.env.TEST_SIM||process.env.TEST_SIM===r)){
  const id=route.split('?')[0],page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/mvp/#/simulations/'+route);
  if(await require('./native-study-layout.cjs')(page,id)){assert.deepEqual(errors,[]);rows.push({id,state:'native-study'});await page.close();continue;}
  if(!route.includes('?')){   // runs in the Workspace: the old link opens the current project's Workspace with this study's card
   await page.waitForFunction(()=>location.hash.startsWith('#/workspace'),null,{timeout:30000});
   await page.waitForFunction(()=>window.__ws2?.inst.persp.ready&&window.__ws2?.inst.plan.ready,null,{timeout:180000});
   const want=id==='movementdepth'?'spacesyntax':id;   // Movement & depth opens as a view of Space syntax (P0, 2026-11-12)
   await page.waitForFunction(id=>window.__wsStudy?.state().id===id,want,{timeout:30000});if(id==='movementdepth')assert.equal(await page.evaluate(()=>window.__wsStudy.state().view.spacesyntax),'flowdepth');
   assert(await page.locator('.sp-studycard').isVisible(),id+' study card shows');
   assert.deepEqual(errors,[],id+' errors');rows.push({id,state:'workspace'});console.log(JSON.stringify(rows.at(-1)));await page.close();continue;
  }
  await page.locator('#eng[data-pc-settings-ready="true"]').waitFor({state:'attached',timeout:60000});await page.waitForTimeout(500);
  const report=await page.evaluate(()=>{const rows=[];function inspect(d){const app=d.querySelector('.app');if(app){const state=app.dataset.pcUnified?'unified':app.dataset.pcUnifiedBlocked?'review':'existing';rows.push({title:d.title,state,measurements:JSON.parse(app.dataset.pcUnifiedMeasurements||'[]'),blocked:JSON.parse(app.dataset.pcUnifiedBlocked||'[]'),left:[...d.querySelectorAll('#panelL>.pc-fit-tabs button')].filter(b=>!b.hidden).map(b=>b.textContent),right:[...d.querySelectorAll('#panelR>.pc-fit-tabs button')].filter(b=>!b.hidden).map(b=>b.textContent)});}for(const f of d.querySelectorAll('iframe'))if(f.contentDocument&&f.getBoundingClientRect().width)inspect(f.contentDocument);}inspect(document.querySelector('#eng').contentDocument);return rows;});
  assert(report.some(r=>r.state==='unified'),route+' is a unified page');
  for(const r of report)if(r.state==='unified'){assert.deepEqual(r.left,['Settings','Export']);assert.deepEqual(r.right,['Results','Charts']);}
  assert.deepEqual(errors,[],route+' errors');rows.push({id:route,report});console.log(JSON.stringify(rows.at(-1)));
  await page.screenshot({path:(process.env.SHOT_DIR||require('os').tmpdir())+'/unified-'+id+'.png'});
  await page.close();
 }
 console.log('PASS unified UI audit: '+rows.length+' routes; Workspace studies open their card from old links, remaining pages keep the unified layout');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
