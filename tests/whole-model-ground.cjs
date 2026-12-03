// Four fixes reported 2026-12-02, checked on the examples:
// 1. roofs and terraces drawn as floor slabs get building-surface samples (snow and every surface study left them blank);
// 2. an imported model is an obstacle for the vehicle swept path (a route through it showed no collision while the truck drove
//    through it in the 3D); 3. a site study's sheet follows the terrain (it was laid flat at the highest ground and floated);
// 4. Whole model, at the top of the Level menu: every level and its roofs in 3D, uncut; an imported model opens on it.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const p = await b.newPage({ viewport: { width: 1600, height: 960 } }), base = process.env.TEST_BASE || 'http://127.0.0.1:8765', errs = [], shots = process.env.SHOT_DIR || os.tmpdir();
    p.on('pageerror', (e) => errs.push(e.message));
    const shot = (f) => p.screenshot({ path: shots + '/' + f, timeout: 120000 }).catch((e) => console.log('NOTE screenshot ' + f + ': ' + e.message.split('\n')[0]));   // the snow and wind animations keep the 3D busy
    const ready = () => p.waitForFunction(() => window.__ws2?.inst.persp.ready && window.__ws2?.inst.plan.ready, null, { timeout: 400000 });
    const idle = () => p.waitForFunction(() => { const s = window.__wsStudy.state(); return !s.busy && (s.res || s.err); }, null, { timeout: 400000 });
    const runStudy = async (id) => { await p.evaluate((i) => window.__wsStudy.open(i), id); await p.waitForTimeout(1200); await p.evaluate(() => document.querySelector('.sp-studycard [data-st=run]').click()); await idle(); const e = await p.evaluate(() => window.__wsStudy.state().err); assert(!e, id + ': ' + e); };
    await p.goto(base + '/mvp/'); await p.waitForFunction(() => document.querySelector('#app h1'));
    await p.evaluate(async () => { localStorage.clear(); localStorage.setItem('pc-mvp-ws2', JSON.stringify({ ws3: 1, view: 'persp' })); const S = await import('./js/store.js'); S.reset(); S.account().user = { name: 'QA', email: 'qa@x.test' }; S.save(); });
    // ---- the hospital example: walls and floor slabs, no masses
    const hid = await p.evaluate(async () => (await import('./js/hospital-example.js')).openHospital().id); await p.goto(base + '/mvp/#/workspace/' + hid); await ready();
    await p.evaluate(() => document.querySelector('.pc-start .x')?.click()); await p.waitForTimeout(1500);
    // 1. roof samples on the roof slab (RF, 13.5 m), none on the Level 3 floor under it
    const sv = await p.evaluate(() => { const w = __ws2.inst.persp.ws; w.surfaceSamples(); const L = w.surfaceList(); const roofs = L.filter((x) => x.roof); return { n: L.length, roofs: roofs.length, atRF: roofs.filter((x) => Math.abs(x.p[2] - 13.6) < 0.05).length, onL3: L.filter((x) => Math.abs(x.p[2] - 9.1) < 0.05 && x.n[2] > 0.7).length }; });
    assert(sv.roofs > 500 && sv.atRF > 500 && sv.onL3 === 0, 'roof samples on the roof slab, none indoors: ' + JSON.stringify(sv));
    await runStudy('snow');
    const snow = await p.evaluate(() => { const r = window.__wsStudy.state().res, L = __ws2.inst.persp.ws.surfaceList(), sv = r.views?.depth?.svals || r.svals; let roof = 0, fin = 0; L.forEach((x, i) => { if (x.roof) { roof++; if (Number.isFinite(sv[i])) fin++; } }); return { roof, fin }; });
    assert(snow.roof > 500 && snow.fin === snow.roof, 'snow on every roof sample: ' + JSON.stringify(snow));
    await shot('whole-hospital-snow.png');
    console.log(`PASS roofs: ${sv.roofs} roof samples (${sv.atRF} on the roof slab, none on the floor below it); snow on all ${snow.fin}`);
    // 4. Whole model in the Level menu
    const lvBtn = () => p.locator('#levelBtn').innerText();
    await p.evaluate(() => document.getElementById('levelBtn').click()); await p.waitForTimeout(200); const items = await p.$$eval('#levelMenu [data-level]', (bs) => bs.map((x) => x.dataset.level)); assert.equal(items[0], '*', 'Whole model first: ' + items);
    await p.evaluate(() => document.querySelector('#levelMenu [data-level="*"]').click()); await p.waitForTimeout(800);
    assert.equal(await p.evaluate(() => __ws2.inst.persp.ws.levels().whole), true); assert.match(await lvBtn(), /Whole model/);
    const workLv = await p.evaluate(() => __ws2.inst.persp.ws.level()); assert.equal(workLv, 'L1', 'the working level stays');
    await shot('whole-hospital-model.png');
    await p.evaluate(() => document.getElementById('levelBtn').click()); await p.waitForTimeout(200); await p.evaluate(() => document.querySelector('#levelMenu [data-level="L2"]').click()); await p.waitForTimeout(600);
    assert.equal(await p.evaluate(() => __ws2.inst.persp.ws.levels().whole), false); assert.match(await lvBtn(), /Level · 2F/);
    await p.evaluate(() => document.getElementById('levelBtn').click()); await p.waitForTimeout(200); await p.evaluate(() => document.querySelector('#levelMenu [data-level="L1"]').click()); await p.waitForTimeout(600);
    console.log('PASS Whole model: first in the Level menu, shows every level, the working level stays; picking a level leaves it');
    // 2. an imported block on the route: a collision with it
    await p.evaluate(() => { const box = (W, D, H) => { const v = [[0, 0, 0], [W, 0, 0], [W, D, 0], [0, D, 0], [0, 0, H], [W, 0, H], [W, D, H], [0, D, H]], f = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]]; return new Float32Array(f.flatMap((t) => t.flatMap((i) => v[i]))); };
      window.__ws2.inst.persp.ws.addImports([{ id: 'imp_qa', name: 'QA block', layer: 'Imported', mesh: box(10, 10, 12), g: { x: -70, y: -30, z: 0, w: 10, d: 10, h: 12 } }]); }); await p.waitForTimeout(1500);
    await p.evaluate(() => window.__wsStudy.open('vehicle-swept-path')); await p.waitForSelector('.sp-studycard [data-va=draw]'); await p.waitForTimeout(600);
    await p.selectOption('.sp-studycard [data-va=veh]', 'box'); await p.evaluate(() => { const c = document.querySelector('.sp-studycard [data-va=avoid]'); if (c && c.checked) c.click(); }); await p.waitForTimeout(200);
    await p.click('.sp-studycard [data-va=draw]'); for (const q of [[-80, -25], [-50, -25]]) { await p.evaluate((q2) => __ws2.inst.plan.ws._pick(q2), q); await p.waitForTimeout(120); } await p.click('.sp-studycard [data-sa=finish]'); await p.waitForTimeout(300);
    await p.evaluate(() => document.querySelector('.sp-studycard [data-st=run]').click()); await idle();
    const vErr = await p.evaluate(() => window.__wsStudy.state().err);
    if (/needs monthly access/.test(vErr || '')) console.log('NOTE the edited example needs membership for the vehicle study here (live site, signed out): the imported-obstacle check runs on a local server');
    else { assert(!vErr, 'vehicle swept path: ' + vErr);
    const R = await p.evaluate(() => Object.fromEntries(window.__wsStudy.state().res.rows.map(([k, v]) => [k, v.replace(/<[^>]+>/g, '')])));
    assert.match(R['Collisions'], /the imported model QA block/, 'a collision with the imported model: ' + R['Collisions']); assert.match(await p.locator('.sp-studycard').innerText(), /1 imported model/);
    console.log('PASS the imported model is an obstacle: ' + R['Collisions']);
    }
    // ---- Fallingwater: terraces as slabs; a site with terrain
    const fid = await p.evaluate(async () => (await import('./js/fallingwater-dashboard.js')).openCase().id); await p.goto(base + '/mvp/#/workspace/' + fid); await ready();
    await p.evaluate(() => document.querySelector('.pc-start .x')?.click()); await p.waitForTimeout(1500);
    const fw = await p.evaluate(() => { const w = __ws2.inst.persp.ws; w.surfaceSamples(); const L = w.surfaceList(); return { roofs: L.filter((x) => x.roof).length, zs: [...new Set(L.filter((x) => x.roof).map((x) => Math.round(x.p[2])))].sort((a, c) => a - c) }; });
    assert(fw.roofs > 200 && fw.zs.length >= 3, 'Fallingwater roofs and terraces at several heights: ' + JSON.stringify(fw));
    await runStudy('snow'); await shot('whole-fallingwater-snow.png');
    console.log('PASS Fallingwater: ' + fw.roofs + ' roof and terrace samples at heights ' + fw.zs.join(', ') + ' m');
    // 3. the vehicle sheet follows the terrain
    await p.evaluate(() => window.__wsStudy.open('vehicle-swept-path')); await p.waitForSelector('.sp-studycard [data-va=draw]'); await p.waitForTimeout(600);
    const terrain = await p.evaluate(() => !!JSON.parse(__ws2.inst.plan.ws.model()).site?.terrain);
    if (terrain) {
      const bb = await p.evaluate(() => { const s = JSON.parse(__ws2.inst.plan.ws.model()); const xs = [], ys = []; for (const w of s.walls) { xs.push(w.a[0], w.b[0]); ys.push(w.a[1], w.b[1]); } return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; });
      await p.click('.sp-studycard [data-va=draw]'); for (const q of [[bb[0] - 25, bb[1] - 20], [bb[2] + 25, bb[1] - 20]]) { await p.evaluate((q2) => __ws2.inst.plan.ws._pick(q2), q); await p.waitForTimeout(120); } await p.click('.sp-studycard [data-sa=finish]'); await p.waitForTimeout(300);
      await p.evaluate(() => document.querySelector('.sp-studycard [data-st=run]').click()); await idle(); await p.waitForTimeout(1200);
      const si = await p.evaluate(() => document.getElementById('fPersp').contentWindow.S3?.sheetInfo?.());
      assert(si && si.relief && si.verts > 1000, 'the sheet is draped on the terrain: ' + JSON.stringify(si));
      await shot('whole-fallingwater-vehicle.png');
      console.log('PASS the vehicle sheet follows the terrain: ' + si.verts + ' vertices');
    } else console.log('NOTE Fallingwater has no terrain in this build: draping not checked here');
    // ---- 4b. a new import opens on Whole model
    let obj = '', vn = 0; const box = (name, x, y, z0, w, d, h) => { obj += `o ${name}\n`; for (const q of [[0, 0, 0], [w, 0, 0], [w, d, 0], [0, d, 0], [0, 0, h], [w, 0, h], [w, d, h], [0, d, h]]) obj += `v ${x + q[0]} ${y + q[1]} ${z0 + q[2]}\n`; for (const f of [[1, 4, 3, 2], [5, 6, 7, 8], [1, 2, 6, 5], [2, 3, 7, 6], [3, 4, 8, 7], [4, 1, 5, 8]]) obj += 'f ' + f.map((i) => i + vn).join(' ') + '\n'; vn += 8; };
    [0, 3.5, 7].forEach((e, i) => { box(`${i + 1}F_slab`, 0, 0, e - 0.25, 20, 12, 0.25); box(`${i + 1}F_wall`, 0, 0, e, 0.25, 12, 3.25); }); box('Roof_slab', 0, 0, 10.2, 20, 12, 0.3);
    const file = path.join(os.tmpdir(), 'whole-model-3f.obj'); fs.writeFileSync(file, obj);
    const nid = await p.evaluate(async () => (await import('./js/store.js')).createProject('Imported', { units: 'm', layers: [], components: [] }).id);
    await p.goto(base + '/mvp/#/workspace/' + nid); await ready(); await p.evaluate(() => document.querySelector('.pc-start .x')?.click()); await p.waitForTimeout(800);
    await p.evaluate(() => { const u = document.querySelector('#up'); if (u) u.value = 'z'; }); await p.setInputFiles('#file', file); await p.locator('.ipv [data-ipv=ok]').waitFor({ timeout: 60000 });
    await p.click('.ipv [data-ipv=ok]'); await p.waitForFunction(() => (__ws2.model().studio.imports || []).length >= 7, null, { timeout: 60000 }); await p.waitForTimeout(1500);
    assert.equal(await p.evaluate(() => __ws2.inst.persp.ws.levels().whole), true, 'the import opens on Whole model'); assert.match(await lvBtn(), /Whole model/);
    await shot('whole-import.png');
    console.log('PASS an imported model opens on Whole model');
    assert.deepEqual(errs, []);
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exitCode = 1; });
