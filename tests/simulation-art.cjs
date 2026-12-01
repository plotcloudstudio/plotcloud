const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {chromium}=require('playwright');
const base=process.env.TEST_BASE||'http://127.0.0.1:8765';
const ids=['wayfinding','privacy'];
// 2026-12-01: emb/wayfinding.html and emb/privacy.html were retired when both studies moved into the Workspace (e57c320). The
// Workspace draws them straight from the module palettes (WAY.DEPTH, PRIV.EXP), so there is no second copy to compare against;
// check instead that each palette is a well-formed ramp: stops from 0 to 1, rising, RGB in 0-255.
async function palettes(){
 const url=f=>require('node:url').pathToFileURL(require('node:path').join(__dirname,'..','mvp','js','interior',f)).href;
 for(const [file,key] of [['wayfinding.js','DEPTH'],['privacy.js','EXP']]){
  const m=await import(url(file)),stops=m[key];
  assert(Array.isArray(stops)&&stops.length>=2,file+' exports '+key);assert.equal(stops[0][0],0);assert.equal(stops.at(-1)[0],1);
  for(let i=1;i<stops.length;i++)assert(stops[i][0]>stops[i-1][0],key+' stops rise');
  for(const [,rgb] of stops){assert.equal(rgb.length,3);for(const c of rgb)assert(Number.isInteger(c)&&c>=0&&c<=255,key+' RGB in range');}
 }
}
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--enable-unsafe-swiftshader']});
try{await palettes();const page=await browser.newPage({viewport:{width:1200,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));let camera;
 for(const id of ['daylight','wind']){   // the analysis-art previews for wayfinding/privacy used the retired emb pages (e57c320)
  let day;
  for(const theme of ids.includes(id)?['day']:['day']){
   await page.goto(base+'/mvp/analysis-art.html?mode='+id+'&t='+theme);await page.waitForFunction(()=>window.__artReady,null,{timeout:120000});
   const result=await page.evaluate(()=>({info:window.__artInfo,camera:window.__artCamera,canvas:[document.querySelector('canvas').width,document.querySelector('canvas').height],label:document.querySelector('.foot>span').textContent}));
   camera??=result.camera;assert.deepEqual(result.camera,camera,'One camera and model scale across interior/exterior previews');assert.deepEqual(result.canvas,[1200,900]);
   if(ids.includes(id)){assert.equal(result.info.engine,'emb/'+id+'.html');assert(result.info.cells>100);assert(result.info.max>result.info.min);assert.equal(result.info.scope,id==='noise'?'Exterior':'Interior');assert.match(result.label,/SAMPLE ENGINE RESULT/);
    if(theme==='day')day=result.info;else assert.deepEqual(result.info,day,'Theme must not change simulation inputs or values');}
  }
 }
 await page.goto(base+'/mvp/#/simulations');assert.equal(await page.locator('[data-sim="noise"]').count(),0,'Removed noise study is absent from the catalog');
 for(const theme of ['day']){
  for(const id of ids){const card=page.locator('[data-sim="'+id+'"]');await card.waitFor();assert.equal(await card.getAttribute('data-scope'),id==='noise'?'Exterior':'Interior');
   const image=card.locator('img');await image.evaluate(im=>im.loading='eager');await image.evaluate(im=>im.decode());assert.match(await image.getAttribute('src'),new RegExp('img/home/'+id+'\\.webp'));assert(await image.evaluate(im=>im.naturalWidth>=800&&im.naturalHeight>=450),'catalogue image decodes at full size');   /* the catalogue shows the home-page pictures since 96f54e6 */}
 }
 assert.deepEqual(errors,[]);console.log('PASS simulation art: well-formed wayfinding/privacy palettes, shared camera/scale for the analysis previews, Interior scope and catalogue images');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
