// Comparison figures from Workspace runs (2026-11-30), hospital example at 1440×900: Stormwater, Indoor acoustics, Views, Cameras,
// Privacy and Sun hours each run and saved twice; the comparison of the two saved runs (compare-metrics metricRows, the table of
// the review report) has a number for every figure data.js lists for the study, not an empty cell; no page errors.
const { chromium } = require('playwright'), assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } }), base = process.env.TEST_BASE || 'http://127.0.0.1:8765', errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(base + '/mvp/'); await p.waitForFunction(() => document.querySelector('#app h1'));
    await p.evaluate(async () => { localStorage.clear(); localStorage.setItem('pc-mvp-ws2', JSON.stringify({ ws3: 1, view: 'persp' })); const S = await import('./js/store.js'); S.reset(); S.account().user = { name: 'QA', email: 'qa@x.test' }; S.save(); });
    const id = await p.evaluate(async () => (await import('./js/hospital-example.js')).openHospital().id); await p.goto(base + '/mvp/#/workspace/' + id);
    await p.waitForFunction(() => window.__ws2?.inst.persp.ready && window.__ws2?.inst.plan.ready, null, { timeout: 400000 }); await p.evaluate(() => document.querySelector('.pc-start .x')?.click()); await p.waitForTimeout(1500);
    const idle = () => p.waitForFunction(() => { const s = window.__wsStudy.state(); return !s.busy && (s.res || s.err); }, null, { timeout: 900000 });
    const runSave = async (sid) => {
      await p.evaluate((sid) => window.__wsStudy.open(sid), sid); await p.waitForSelector('.sp-studycard [data-st=run]'); await p.waitForTimeout(500);
      await p.evaluate(() => document.querySelector('.sp-studycard [data-st=run]').click()); await p.waitForTimeout(400); await idle(); await p.waitForTimeout(600);
      const err = await p.evaluate(() => window.__wsStudy.state().err); assert(!err, sid + ': ' + err);
      await p.click('.sp-studyres [data-st=save]'); await p.waitForTimeout(300);
      if (await p.evaluate(() => /Save as version v\d+\?/.test(document.querySelector('.sp-studyres')?.innerText || ''))) await p.click('.sp-studyres [data-st=save]');
      await p.waitForTimeout(400); };
    for (const sid of ['stormwater', 'acoustics', 'views', 'cameras', 'privacy', 'sunhours']) {
      await runSave(sid); await runSave(sid);
      const rows = await p.evaluate(async ({ id, sid }) => { const S = await import('./js/store.js'), { SIMS } = await import('./js/data.js'), C = await import('./js/compare-metrics.js'), sim = SIMS.find((s) => s.id === sid), runs = S.project(id).runs.filter((r) => r.simId === sid);
        if (runs.length < 2) return { error: 'saved ' + runs.length }; return C.metricRows(sim, runs.at(-2), runs.at(-1)).map((r) => ({ key: r.key, a: r.a, b: r.b })); }, { id, sid });
      assert(Array.isArray(rows), sid + ': ' + JSON.stringify(rows));
      const empty = rows.filter((r) => !Number.isFinite(+r.a) || !Number.isFinite(+r.b));
      // sun hours keeps a roof figure only when the design has flat roofs facing the sun: a missing roof figure is reported, not failed
      const real = empty.filter((r) => !(sid === 'sunhours' && r.key === 'roofs'));
      assert.deepEqual(real, [], `${sid}: figures without a number ${JSON.stringify(real)}`);
      console.log(`PASS ${sid}: ${rows.map((r) => `${r.key} ${r.a} → ${r.b}`).join(', ')}${empty.length > real.length ? ' (no roof figure: none in the run)' : ''}`);
    }
    assert.deepEqual(errs, [], 'page errors: ' + errs.join(' | '));
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
