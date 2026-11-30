// The parking layout in 3D and edited by hand (2026-11-30), hospital example at 1600×960, the 56 × 23 m area south of the building:
// 3D: raised islands and parked cars (about 85 % of the stalls), none when "Parked cars" is off; editing in the 2D plan: an aisle line
// dragged across (the count changes; Undo brings it back), a row end dragged in (fewer stalls), the entrance dragged along the edge,
// the rows turned 5°, the arrow key moving the selected line 0.1 m; a layout kept and recalled; the schedule follows; no page errors.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('fs');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const p = await b.newPage({ viewport: { width: 1600, height: 960 }, acceptDownloads: true }), base = process.env.TEST_BASE || 'http://127.0.0.1:8765', errs = [], out = process.env.SHOT_DIR || '/tmp';
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(base + '/mvp/'); await p.waitForFunction(() => document.querySelector('#app h1'));
    await p.evaluate(async () => { localStorage.clear(); localStorage.setItem('pc-mvp-ws2', JSON.stringify({ ws3: 1, view: 'plan' })); const S = await import('./js/store.js'); S.reset(); S.account().user = { name: 'QA', email: 'qa@x.test' }; S.save(); });
    const id = await p.evaluate(async () => (await import('./js/hospital-example.js')).openHospital().id); await p.goto(base + '/mvp/#/workspace/' + id);
    await p.waitForFunction(() => window.__ws2?.inst.persp.ready && window.__ws2?.inst.plan.ready, null, { timeout: 400000 }); await p.evaluate(() => document.querySelector('.pc-start .x')?.click()); await p.waitForTimeout(1500);
    const view = () => p.evaluate(() => JSON.parse(localStorage.getItem('pc-mvp-ws2') || '{}').view); if ((await view()) !== 'plan') { await p.click('[data-sp="dim"]'); await p.waitForTimeout(1500); }
    const pick = (q) => p.evaluate((q) => __ws2.inst.plan.ws._pick(q), q), idle = async () => { await p.waitForTimeout(400); await p.waitForFunction(() => { const s = window.__wsStudy.state(); return !s.busy && (s.res || s.err); }, null, { timeout: 300000 }); };
    const last = () => p.evaluate(() => { const L = window.__wsStudy.state().pkLast, P = window.__wsStudy.state().pk; return { total: L.total, angle: L.angle, handles: L.handles, frame: L.frame, geo: P.geo, ent: P.ent, editOn: P.editOn }; });
    await p.evaluate(() => window.__wsStudy.open('parking-layout')); await p.waitForSelector('.sp-studycard [data-pk=drawarea]'); await p.waitForTimeout(600);
    await p.evaluate(() => document.querySelector('.sp-studycard [data-pk=drawarea]').click()); for (const q of [[-28, -40], [28, -40], [28, -17], [-28, -17]]) { assert(await pick(q)); await p.waitForTimeout(100); } await p.evaluate(() => document.querySelector('.sp-studycard [data-sa=finish]').click()); await p.waitForTimeout(300);
    await p.evaluate(() => document.querySelector('.sp-studycard [data-pk=addent]').click()); assert(await pick([-28, -28])); await p.waitForTimeout(300);
    await p.evaluate(() => document.querySelector('.sp-studycard [data-st=run]').click()); await idle(); await p.waitForTimeout(800); assert(!(await p.evaluate(() => window.__wsStudy.state().err)));
    // 1 · 3D
    const st0 = await last(), k3 = await p.evaluate(() => __ws2.inst.persp.ws.parkState());
    assert(k3 && k3.islands >= 2 && k3.cars > 0.6 * st0.total && k3.cars <= st0.total, '3D: ' + JSON.stringify({ k3, total: st0.total }));
    await p.evaluate(() => { const c = document.querySelector('.sp-studycard [data-pk=cars]'); if (c) { c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })); } }); await p.waitForTimeout(400);
    assert.equal((await p.evaluate(() => __ws2.inst.persp.ws.parkState())).cars, 0, 'no cars when off');
    await p.evaluate(() => { const c = document.querySelector('.sp-studycard [data-pk=cars]'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(400);
    assert(!/settings changed/i.test(await p.locator('.sp-studycard').innerText()), 'showing cars is not a settings change');
    console.log(`PASS 3D: ${k3.islands} raised islands, ${k3.cars} parked cars in ${st0.total} stalls (85 % shown); none when turned off`);
    // 2 · edit: drag the aisle line across
    await p.evaluate(() => document.querySelector('.sp-studycard [data-pk=edit]').click()); await p.waitForTimeout(500); let L = await last(); assert(L.editOn && L.geo, 'edit mode with a fixed layout');
    const box = await p.locator('iframe[src*="ws=plan"]').boundingBox(), scr = (q) => p.evaluate((q) => __ws2.inst.plan.ws.screenOf(q), q).then((s) => [box.x + s[0], box.y + s[1]]);
    const drag = async (from, to) => { const a = await scr(from), c = await scr(to); await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, { steps: 4 }); await p.mouse.move(...c, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(300); await idle(); await p.waitForTimeout(500); };
    const h = L.handles[0], n = L.frame.n, d = L.frame.d, t0 = L.total;
    await drag(h.mid, [h.mid[0] + n[0] * 2.5, h.mid[1] + n[1] * 2.5]); L = await last();
    const sh = L.geo.lineShift[h.k]; assert(Math.abs(Math.abs(sh) - 2.5) < 0.3, 'the line moved about 2.5 m: ' + JSON.stringify(L.geo.lineShift));
    console.log(`PASS the aisle line dragged ${sh} m across: ${t0} → ${L.total} stalls`);
    await p.evaluate(() => document.querySelector('.sp-studycard [data-pk=undo]').click()); await idle(); await p.waitForTimeout(500); L = await last();
    assert(!L.geo.lineShift[h.k] && L.total === t0, 'Undo brings it back: ' + JSON.stringify({ shift: L.geo.lineShift, total: L.total, t0 }));
    console.log(`PASS Undo: back to ${L.total} stalls`);
    // a row end dragged in by 12 m
    const h2 = L.handles[0]; await drag(h2.b, [h2.b[0] - d[0] * 12, h2.b[1] - d[1] * 12]); L = await last();
    assert(L.geo.trims[h2.k] && L.total < t0, 'a row end in: ' + JSON.stringify({ trims: L.geo.trims, total: L.total }));
    console.log(`PASS a row end dragged 12 m in: ${t0} → ${L.total} stalls`); const tTrim = L.total;
    // the entrance along the west edge
    const e0 = L.ent[0]; await drag(e0, [e0[0] + 0.4, e0[1] + 4]); L = await last(); assert(Math.abs(L.ent[0][1] - (e0[1] + 4)) < 0.6 && Math.abs(L.ent[0][0] - e0[0]) < 0.3, 'the entrance moved along the edge: ' + JSON.stringify(L.ent[0]));
    console.log(`PASS the entrance dragged along the edge: (${e0.join(', ')}) → (${L.ent[0].join(', ')})`);
    // keep this layout; the arrow key; turn 5°; recall
    await p.evaluate(() => document.querySelector('.sp-studycard [data-pk=keep]').click()); await p.waitForTimeout(300);
    const hm = L.handles[0]; const at = await scr(hm.mid); await p.mouse.click(...at); await p.waitForTimeout(300); await p.keyboard.press('ArrowUp'); await idle(); await p.waitForTimeout(500); L = await last();
    assert(Math.abs((L.geo.lineShift[hm.k] || 0) - 0.1) < 1e-6, 'the arrow key moves the selected line 0.1 m: ' + JSON.stringify(L.geo.lineShift));
    const a0 = L.angle; await p.evaluate(() => document.querySelector('.sp-studycard [data-pk=rot][data-d="5"]').click()); await idle(); await p.waitForTimeout(500); L = await last();
    assert(Math.abs(((L.angle - a0 + 540) % 180) - 5) < 0.01 || Math.abs(L.angle - a0 - 5) < 0.01, `rows turned 5°: ${a0} → ${L.angle}`);
    await p.screenshot({ path: out + '/parking-edit.png' });
    await p.evaluate(() => document.querySelector('.sp-studycard [data-pk-saved="0"]').click()); await idle(); await p.waitForTimeout(500); L = await last();
    assert.equal(L.total, tTrim, 'the kept layout comes back'); assert(Math.abs(L.angle - a0) < 0.01);
    console.log(`PASS the arrow key moved the selected line 0.1 m; rows turned ${a0}° → ${a0 + 5}°; Layout 1 recalled (${L.total} stalls)`);
    // the schedule follows the edited layout
    const [csv] = await Promise.all([p.waitForEvent('download'), p.evaluate(() => document.querySelector('.sp-studycard [data-sa-exp=csv]').click())]); const f = out + '/' + csv.suggestedFilename(); await csv.saveAs(f);
    assert.equal(fs.readFileSync(f, 'utf8').trim().split('\n').length - 1, L.total, 'the schedule has the edited layout');
    await p.keyboard.press('Escape'); await p.waitForTimeout(300); assert.equal((await last()).editOn, false, 'Esc ends editing');
    console.log(`PASS the stall schedule follows the edited layout (${L.total} stalls); Esc ends editing`);
    assert.deepEqual(errs, [], 'page errors: ' + errs.join(' | '));
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
