// Trees in the Plan Studio (2026-12-08): the Tree from the Furniture panel is the CC0 Quaternius tree (furniture/tree-data.js), in the
// clay tones: placed from the library, drawn in 3D with its leaves (about 12,000 triangles), drawn in plan with its crown outline, and its
// Form (round crown or spreading) changes the model. Screenshots go to SHOT_DIR when it is set.
const assert = require('node:assert/strict'), path = require('node:path'), { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } }), errors = [], base = process.env.TEST_BASE || 'http://127.0.0.1:8765';
    page.setDefaultTimeout(60000); page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(base + '/mvp/#/simulations'); await page.locator('#grid').waitFor();
    const id = await page.evaluate(async () => { const S = await import('./js/store.js'), A = await import('./js/app.js'); S.account().user = { name: 'QA', email: 'qa@x.test' }; S.save();
      const p = S.createProject('Trees QA', { units: 'm', layers: [{ name: 'Furniture', visible: true, locked: false }], components: [] }); A.setCurrent(p); return p.id; });
    await page.goto(base + '/mvp/#/workspace/' + id);
    await page.waitForFunction(() => window.__ws2?.inst.plan.ready && __ws2.inst.persp.ready && __ws2.inst.props.ready, null, { timeout: 300000 });
    await page.evaluate(() => document.querySelector('.pc-start .x')?.click());
    // place a tree from the library, in plan
    await page.click('#vBtn'); await page.click('[data-view=plan]'); await page.click('[data-panel=furniture]');
    await page.locator('#furnitureCategory').selectOption({ label: 'Plants' });
    const card = page.locator('[data-furn=tree]'); await card.waitFor(); await card.scrollIntoViewIfNeeded(); await card.click();
    const pane = await page.locator('#fPlan').boundingBox(); await page.mouse.click(pane.x + pane.width * 0.5, pane.y + pane.height * 0.55);
    await page.waitForFunction(() => __ws2.model().studio.furn.some((f) => f.gen?.id === 'tree'));
    const placed = await page.evaluate(() => __ws2.model().studio.furn.find((f) => f.gen?.id === 'tree'));
    assert.equal(placed.gen.vals.form || 'round', 'round', 'a new tree has the round crown');
    assert(Math.abs(placed.w - 4) < 0.01 && Math.abs(placed.d - 4) < 0.01 && Math.abs(placed.h - 5.5) < 0.01, 'the default 4 m crown, 5.5 m high: ' + JSON.stringify([placed.w, placed.d, placed.h]));
    const tris = async () => page.evaluate(async () => { const ms = await __ws2.inst.persp.ws.meshes(); return ms.filter((m) => /^furn_/.test(m.name || '') || m.k === 'furn').reduce((a, m) => a + (m.idx ? m.idx.length / 3 : (m.pos || m.verts).length / 9), 0); });
    const settle = async (not) => { let t = 0; for (let i = 0; i < 60; i++) { t = await tris(); if (t > 0 && t !== not) break; await page.waitForTimeout(500); } return t; };   // the 3D pane updates after the plan
    const t1 = await settle(); assert(t1 > 9000 && t1 < 13000, 'the tree in 3D: ' + t1 + ' triangles');
    if (process.env.SHOT_DIR) await page.screenshot({ path: path.join(process.env.SHOT_DIR, 'tree-plan.png') });
    console.log('PASS placed from the library: a 4 m × 5.5 m round tree, ' + Math.round(t1) + ' triangles in 3D');
    // the Form choice: spreading
    const before = await page.evaluate(() => JSON.stringify(__ws2.model().studio.furn.find((f) => f.gen?.id === 'tree').gen.vals));
    // the selected tree's parameters (the Plan Studio panel, which may be in the Plan Studio's frame): Form → Spreading
    let picked = false; for (let i = 0; i < 40 && !picked; i++) { for (const fr of page.frames()) { const sel = fr.locator('select:has(option[value=spreading])'); if (await sel.count() && await sel.first().isVisible()) { await sel.first().selectOption('spreading'); picked = true; break; } } if (!picked) await page.waitForTimeout(500); }
    assert(picked, 'the Form choice is shown for the selected tree');
    await page.waitForFunction((b) => JSON.stringify(__ws2.model().studio.furn.find((f) => f.gen?.id === 'tree').gen.vals) !== b, before);
    assert.equal(await page.evaluate(() => __ws2.model().studio.furn.find((f) => f.gen?.id === 'tree').gen.vals.form), 'spreading');
    const t2 = await settle(t1); assert(t2 > 9000 && t2 < 13000 && Math.abs(t2 - t1) > 100, 'the spreading tree in 3D: ' + t2 + ' triangles');
    await page.click('#vBtn'); await page.click('[data-view=persp]'); await page.waitForTimeout(1500);
    if (process.env.SHOT_DIR) await page.screenshot({ path: path.join(process.env.SHOT_DIR, 'tree-3d.png') });
    await page.keyboard.press('Escape'); await page.waitForTimeout(1200);
    if (process.env.SHOT_DIR) await page.screenshot({ path: path.join(process.env.SHOT_DIR, 'tree-3d-unselected.png') });
    console.log('PASS Form → Spreading changes the model: ' + Math.round(t2) + ' triangles');
    assert.deepEqual(errors, [], 'page errors: ' + errors.join(' | '));
  } finally { await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
