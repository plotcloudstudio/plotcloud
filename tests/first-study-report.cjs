const {chromium}=require('playwright'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFileSync}=require('node:child_process'),assert=require('node:assert/strict');
// 2026-12-01: the guided study now opens in the Workspace (#/simulations/sunhours redirects there with the Sun hours card; b711c40),
// so the runs are Workspace runs (source 'workspace', settings.engineVersion) instead of the old engine page's 'full-tool' runs with
// its custom grid, Draft level button and input review dialog (that dialog was on the old engine page only). The catalogue, the page
// load recovery, the guided project, version-linked saves, the comparison report (preview, PDF, CSV, JSON) and the input blockers
// before an engine starts are still checked.
const OUT=process.env.SHOT_DIR||os.tmpdir();
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--enable-unsafe-swiftshader']});try{const p=await browser.newPage({viewport:{width:1600,height:1000},acceptDownloads:true}),errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error('PAGE',e.message);});
const base=process.env.TEST_BASE||'http://127.0.0.1:8765';
await p.goto(base+'/mvp/#/simulations',{waitUntil:'domcontentloaded'});await p.locator('#grid [data-sim]').first().waitFor();assert.equal(await p.locator('#grid [data-sim]').count(),await p.evaluate(async()=>(await import('./js/data.js')).SIMS.length));assert.equal(await p.locator('#filters').count(),1);
await p.route('**/pages/start-study.js*',r=>r.abort());await p.getByRole('link',{name:'Start a guided study',exact:true}).click();await p.getByRole('heading',{name:'This page could not finish loading.',exact:true}).waitFor();await p.unroute('**/pages/start-study.js*');await p.click('#retryPageLoad');await p.locator('#guidedExample').waitFor();
const before=await p.evaluate(async()=>{const S=await import('./js/store.js');return S.projects().map(p=>({id:p.id,draft:JSON.stringify(p.draft),runs:p.runs.length}));});
await p.click('#guidedExample');
await p.waitForFunction(()=>location.hash.startsWith('#/workspace'),null,{timeout:60000});await p.waitForFunction(()=>window.__ws2?.inst.persp.ready&&window.__ws2?.inst.plan.ready,null,{timeout:180000});
await p.waitForFunction(()=>window.__wsStudy?.state().id==='sunhours',null,{timeout:60000});
const pid=await p.evaluate(async()=>{const S=await import('./js/store.js');return S.projects().find(p=>p.guidedStudy).id;});
for(const old of before){assert.deepEqual(await p.evaluate(async id=>{const S=await import('./js/store.js'),p=S.project(id);return{id:p.id,draft:JSON.stringify(p.draft),runs:p.runs.length};},old.id),old);}
console.log('PASS catalog, page-load recovery, guided example opens Sun hours in the Workspace, original projects preserved');
const run=async()=>{await p.evaluate(()=>document.querySelector('.pc-start .x')?.click());await p.locator('.sp-studycard [data-st=run]').waitFor();await p.click('.sp-studycard [data-st=run]');await p.waitForFunction(()=>{const s=window.__wsStudy.state();return !s.busy&&(s.res||s.err);},null,{timeout:300000});assert.equal(await p.evaluate(()=>window.__wsStudy.state().err),'');
 const n0=await p.evaluate(async id=>{const S=await import('./js/store.js');return S.project(id).runs.length;},pid);
 await p.click('.sp-studyres [data-st=save]');await p.waitForTimeout(300);if(await p.evaluate(()=>/Save as version v\d+\?/.test(document.querySelector('.sp-studyres')?.innerText||'')))await p.click('.sp-studyres [data-st=save]');
 for(let i=0;i<120;i++){const r=await p.evaluate(async([id,n0])=>{const S=await import('./js/store.js'),p=S.project(id),r=p&&p.runs.length>n0?p.runs.at(-1):null;return r&&r.versionId===p.versions.at(-1).id&&r.source?JSON.parse(JSON.stringify(r)):null;},[pid,n0]);if(r)return r;await p.waitForTimeout(500);}   /* the saved run, once it is complete */
 throw Error('the result was not saved');};
const a=await run();assert.equal(a.source,'workspace');assert(a.settings.engineVersion);assert(a.results.field.pts.length>0);
await p.evaluate(async id=>{const S=await import('./js/store.js');const p=S.project(id);p.draft=S.clone(p.versions.at(-1).model);const c=(p.draft.components||[]).find(c=>c.name==='Neighbour block east');if(!c)throw Error('Neighbour block east missing');c.g.h=3.6;const b=S.saveVersion(p,'Lower east context building from 9 m to 3.6 m');localStorage.setItem('pc-mvp-ver:'+p.id,b.id);},pid);
await p.goto(base+'/mvp/#/workspace/'+pid);await p.reload();await p.waitForFunction(()=>window.__ws2?.inst.persp.ready&&window.__ws2?.inst.plan.ready,null,{timeout:180000});await p.evaluate(()=>window.__wsStudy.open('sunhours'));
const b2=await run();assert.notEqual(b2.versionId,a.versionId,'the second run is kept with the new version');
console.log('PASS two real Workspace runs, version-linked saves and engine version recorded');
await p.goto(base+'/mvp/#/results/'+pid+'?sim=sunhours',{waitUntil:'domcontentloaded'});await p.locator('#reportLink').waitFor();await p.locator('#reportLink').click();await p.locator('#reportPreviewButton').waitFor();
await p.locator('#reportNote').fill('Lowering the east context building changes the morning sunlight distribution. These are model-based screening results; review the recorded conditions before interpretation.');
await p.click('#reportPreviewButton');await p.locator('#reportPreviewSection').waitFor({state:'visible'});const preview=await(await p.locator('#reportPreview').elementHandle()).contentFrame();await preview.locator('h1').first().waitFor({state:'attached'});
const ptxt=await preview.locator('body').evaluate(b=>b.textContent);if(process.env.DBG)console.log(ptxt.slice(0,1500));assert(ptxt.includes('Recorded inputs match'),'two runs with the same settings on two versions: the recorded inputs match');assert((await p.locator('#reportStatus').innerText()).includes('1 paired'));
const download=async kind=>{const pending=p.waitForEvent('download');await p.locator('[data-report-export="'+kind+'"]').click();const d=await pending;const f=path.join(OUT,kind==='pdf'?'plotcloud-real-comparison.pdf':d.suggestedFilename());await d.saveAs(f);return f;};
const pdf=await download('pdf');assert(fs.statSync(pdf).size>20000);const text=execFileSync('pdftotext',[pdf,'-'],{encoding:'utf8'});assert(text.includes('Sun hours'));assert(text.includes(a.id));assert(!text.includes('[object Object]'));
let fitz=true;try{execFileSync('python3',['-c','import fitz'],{stdio:'ignore'});}catch{fitz=false;}
if(fitz){const colored=+execFileSync('python3',['-c',"import fitz,sys\nd=fitz.open(sys.argv[1]);n=0\nfor p in d:\n for x in p.get_drawings():\n  if x.get('fill') and abs(x['rect'].width-238)<3 and abs(x['rect'].height-173)<4:\n   im=p.get_pixmap(clip=x['rect'],alpha=False);b=im.samples;n+=sum(b[i+2]>b[i]+25 and b[i+1]>b[i]+10 for i in range(0,len(b),im.n))\nprint(n)",pdf],{encoding:'utf8'});assert(colored>100,'Saved sample fields must be visible inside the PDF map frame');}else console.log('  (PyMuPDF not installed: PDF map pixel check skipped)');
const csv=await download('metrics');assert(fs.readFileSync(csv,'utf8').includes('B minus A'));const fields=await download('fields');assert(fs.readFileSync(fields,'utf8').includes('X (m)'));
const snapshot=JSON.parse(fs.readFileSync(await download('json'),'utf8'));assert(snapshot.sections.every(s=>s.a.source==='workspace'&&s.b.source==='workspace'));
await p.screenshot({path:path.join(OUT,'first-study-report-ui.png')});await p.setViewportSize({width:390,height:844});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await p.setViewportSize({width:1600,height:1000});
console.log('PASS report preview, real PDF download/text, metric CSV, field CSV and evidence snapshot');
await p.evaluate(async()=>{const S=await import('./js/store.js'),p=S.createProject('Missing geometry',{units:'m',layers:[],components:[]});localStorage.setItem('pc-mvp-current',p.id);return p.id;});
// the input gate is reached through the engine route (plain #/simulations/sunhours opens the Workspace)
await p.goto(base+'/mvp/#/simulations/sunhours?autorun=workspace');await p.getByRole('heading',{name:'Complete these inputs first.',exact:true}).waitFor();assert.equal(await p.locator('#eng').count(),0);await p.click('#saveFirstVersion');await p.getByText('Add analysis geometry',{exact:true}).waitFor();assert.equal(await p.locator('#eng').count(),0);
// Daylight runs in the Workspace: with no walls it says so instead of computing
const bad=await p.evaluate(()=>localStorage.getItem('pc-mvp-current'));await p.goto(base+'/mvp/#/workspace/'+bad);await p.waitForFunction(()=>window.__ws2?.inst.persp.ready&&window.__ws2?.inst.plan.ready,null,{timeout:180000});
await p.evaluate(()=>{document.querySelector('.pc-start .x')?.click();window.__wsStudy.open('daylight');});await p.locator('.sp-studycard [data-st=run]').waitFor();await p.click('.sp-studycard [data-st=run]');await p.waitForFunction(()=>{const s=window.__wsStudy.state();return !s.busy&&(s.res||s.err);},null,{timeout:120000});
assert.match(await p.evaluate(()=>window.__wsStudy.state().err),/No walls on this level/);
console.log('PASS missing-version recovery and geometry blockers before a run');
assert.deepEqual(errors,[]);
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1)});
