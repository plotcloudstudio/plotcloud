// Site access kept with the project (2026-11-30), hospital example at 1440×900: a vehicle route drawn and the parking set to
// underground are written into the project (project.siteAccess), not only into this browser; with this browser's old copy
// (pc-site-access:<id>) removed, the project opened again still has the route and the parking setting; a project that only
// had the old browser copy moves it into the project once; no page errors.
const { chromium } = require('playwright'), assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } }), base = process.env.TEST_BASE || 'http://127.0.0.1:8765', errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(base + '/mvp/'); await p.waitForFunction(() => document.querySelector('#app h1'));
    await p.evaluate(async () => { localStorage.clear(); localStorage.setItem('pc-mvp-ws2', JSON.stringify({ ws3: 1, view: 'plan' })); const S = await import('./js/store.js'); S.reset(); S.account().user = { name: 'QA', email: 'qa@x.test' }; S.save(); });
    const id = await p.evaluate(async () => (await import('./js/hospital-example.js')).openHospital().id);
    const open = async () => { await p.goto(base + '/mvp/#/workspace/' + id); await p.waitForFunction(() => window.__ws2?.inst.persp.ready && window.__ws2?.inst.plan.ready, null, { timeout: 400000 }); await p.evaluate(() => document.querySelector('.pc-start .x')?.click()); await p.waitForTimeout(1200); };
    await open();
    // 1 · a route of two points, drawn
    await p.evaluate(() => window.__wsStudy.open('vehicle-swept-path')); await p.waitForSelector('.sp-studycard [data-va=draw]'); await p.waitForTimeout(500);
    await p.click('.sp-studycard [data-va=draw]'); for (const q of [[-20, -30], [0, -30], [10, -22]]) { assert(await p.evaluate((q) => __ws2.inst.plan.ws._pick(q), q)); await p.waitForTimeout(150); }
    await p.click('.sp-studycard [data-sa=finish]'); await p.waitForTimeout(400);
    // 2 · the parking set to underground
    await p.evaluate(() => window.__wsStudy.open('parking-layout')); await p.waitForSelector('.sp-studycard [data-pk-kind=underground]'); await p.click('.sp-studycard [data-pk-kind=underground]'); await p.waitForTimeout(400);
    const kept = await p.evaluate(async (id) => { const S = await import('./js/store.js'), sa = S.project(id).siteAccess; return sa ? { pts: sa.va.routes[0].pts.length, kind: sa.pk.kind, hist: sa.pk.geoHist } : null; }, id);
    assert(kept && kept.pts === 3 && kept.kind === 'underground' && kept.hist == null, 'kept with the project: ' + JSON.stringify(kept));
    console.log(`PASS the route (${kept.pts} points) and the parking setting (${kept.kind}) are written into the project`);
    // 3 · this browser's old copy gone: the project still has them
    await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('pc-site-access:')) localStorage.removeItem(k); });
    await p.goto(base + '/mvp/#/home'); await p.waitForTimeout(800); await open();
    await p.evaluate(() => window.__wsStudy.open('vehicle-swept-path')); await p.waitForSelector('.sp-studycard [data-va=draw]'); await p.waitForTimeout(400);
    const back = await p.evaluate(() => { const s = window.__wsStudy.state(); return { pts: s.va.routes[0].pts.length, kind: s.pk.kind }; });
    assert.deepEqual(back, { pts: 3, kind: 'underground' }, 'opened again without the browser copy');
    console.log('PASS opened again with no browser copy: the route and the parking setting are there');
    // 4 · a project with only the old browser copy moves it into the project
    const id2 = await p.evaluate(async (id) => { const S = await import('./js/store.js'); delete S.project(id).siteAccess; S.save(); localStorage.setItem('pc-site-access:' + id, JSON.stringify({ va: { routes: [{ pts: [[0, 0], [5, 0]], rev: [], radii: [], veh: 'car', delay: 0, speed: '', on: true }] }, pk: { kind: 'underground' } })); return id; }, id);   // the same project, as it was before this change: its settings only in this browser
    await p.goto(base + '/mvp/#/home'); await p.waitForTimeout(800); await p.goto(base + '/mvp/#/workspace/' + id2); await p.waitForFunction(() => window.__ws2?.inst.persp.ready && window.__ws2?.inst.plan.ready, null, { timeout: 400000 }); await p.evaluate(() => document.querySelector('.pc-start .x')?.click()); await p.waitForTimeout(800);
    await p.evaluate(() => window.__wsStudy.open('vehicle-swept-path')); await p.waitForSelector('.sp-studycard [data-va=draw]'); await p.waitForTimeout(400);
    const moved = await p.evaluate(async (id) => { const S = await import('./js/store.js'), sa = S.project(id).siteAccess; return sa ? { pts: sa.va.routes[0].pts.length, kind: sa.pk.kind } : null; }, id2);
    assert.deepEqual(moved, { pts: 2, kind: 'underground' }, 'the old browser copy moved into the project');
    console.log('PASS a project that had only this browser\'s copy takes it into the project');
    assert.deepEqual(errs, [], 'page errors: ' + errs.join(' | '));
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
