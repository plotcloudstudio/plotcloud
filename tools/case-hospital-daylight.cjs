// Case data for the Blog (launch-month item 14, 2026-12-05): runs Daylight and Quality views on the hospital example's ground
// floor, in a browser, exactly as a user would in the Workspace (2D plan, Draft quality, the example's own weather), adds both
// results to the Export list and exports the ZIP. Kept from it: report.json (results, inputs, method, limitations, computed time),
// the plan figures as SVG and the tables as CSV, in mvp/research/cases/hospital-daylight-views/. The Blog's case articles quote
// these files only. Re-run: serve the repository on a port, then
//   TEST_BASE=http://127.0.0.1:8765 CHROMIUM_PATH=... node tools/case-hospital-daylight.cjs
const { chromium } = require('playwright'), fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const OUT = path.join(__dirname, '..', 'mvp', 'research', 'cases', 'hospital-daylight-views');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const p = await b.newPage({ viewport: { width: 1600, height: 960 } }), base = process.env.TEST_BASE || 'http://127.0.0.1:8765', errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(base + '/mvp/'); await p.waitForFunction(() => document.querySelector('#app h1'));
    const id = await p.evaluate(async () => { localStorage.clear(); localStorage.setItem('pc-mvp-ws2', JSON.stringify({ ws3: 1, view: 'plan' })); const S = await import('./js/store.js'); S.reset(); S.account().user = { name: 'Case', email: 'case@x.test' }; S.save(); return (await import('./js/hospital-example.js')).openHospital().id; });
    await p.goto(base + '/mvp/#/workspace/' + id); await p.waitForFunction(() => window.__ws2?.inst.persp.ready && window.__ws2?.inst.plan.ready, null, { timeout: 400000 });
    await p.evaluate(() => document.querySelector('.pc-start .x')?.click()); await p.waitForTimeout(1500);
    const toPlan = async () => { await p.click('#vBtn'); await p.click('#vMenu [data-view="plan"]'); await p.waitForTimeout(1200); };
    const run = async (sid) => { await p.evaluate((i) => window.__wsStudy.open(i), sid); await p.waitForTimeout(1200); await p.evaluate(() => document.querySelector('.sp-studycard [data-st=run]').click());
      await p.waitForFunction(() => { const s = window.__wsStudy.state(); return !s.busy && (s.res || s.err); }, null, { timeout: 900000 }); const e = await p.evaluate(() => window.__wsStudy.state().err); if (e) throw Error(sid + ': ' + e); };
    const count = async (n) => { for (let i = 0; i < 240; i++) { const k = await p.evaluate((pid) => import('./js/export-list.js').then((m) => m.loadList(pid)).then((L) => L.items.length), id); if (k >= n) return; await p.waitForTimeout(500); } throw Error('export list did not reach ' + n); };
    for (const [k, sid] of [[1, 'daylight'], [2, 'views']]) { await run(sid); await toPlan(); await p.evaluate(() => document.querySelector('[data-st=xlview]')?.click()); await count(k); }
    const zip = await p.evaluate(async (pid) => { const m = await import('./js/export-list.js'), L = await m.loadList(pid), ctx = { project: 'Hospital example (inpatient building)', site: '', coords: '', version: 'v1', revision: 1, author: 'SimuSite case data' };
      const z = await m.exportList('zip', L, ctx), u = new Uint8Array(await z.blob.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); }, id);
    if (errs.length) throw Error('page errors: ' + errs.join(' | '));
    fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
    const zp = path.join(OUT, '..', 'tmp-case.zip'); fs.writeFileSync(zp, Buffer.from(zip, 'base64'));
    const names = execFileSync('unzip', ['-Z1', zp]).toString().split('\n').filter(Boolean), keep = names.filter((n) => /report\.json$|\.svg$|\.csv$/.test(n));
    for (const n of keep) fs.writeFileSync(path.join(OUT, path.basename(n).replace(/^(table|figure)-/, (m) => (n.includes('/') ? n.split('/')[0].slice(0, 2) + '-' : '') + m)), execFileSync('unzip', ['-p', zp, n]));
    fs.rmSync(zp);
    const sha = (() => { try { return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: __dirname }).toString().trim(); } catch { return null; } })();
    fs.writeFileSync(path.join(OUT, 'provenance.json'), JSON.stringify({ generated: new Date().toISOString(), commit: sha, base, script: 'tools/case-hospital-daylight.cjs', browser: 'Chromium (Playwright), software WebGL', files: fs.readdirSync(OUT).sort() }, null, 2) + '\n');
    console.log('wrote', fs.readdirSync(OUT).join(', '));
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
