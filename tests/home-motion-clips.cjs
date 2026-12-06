// Results in motion (2026-12-05, launch plan item 15): the home page shows the three demo clips recorded from the examples, each labelled
// as an illustrative animation; a clip plays only while it is on screen; with reduced motion it does not play by itself and has controls;
// the Sun hours and Wind flow study pages show their clip with the same label; every file is served as MP4 and its poster loads.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const meta = JSON.parse(fs.readFileSync(path.join(__dirname, '../mvp/media/demo/clips.json'), 'utf8'));
(async () => { const b = await chromium.launch({ args: ['--no-sandbox'] });
  try { const base = process.env.TEST_BASE || 'http://127.0.0.1:8765';
    assert.deepEqual(meta.clips.map((c) => c.id), ['sunhours', 'wind', 'fire-evacuation']); assert.match(meta.about, /illustrative/i);
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errs = []; p.on('pageerror', (e) => errs.push(e.message));
    for (const c of meta.clips) { for (const [f, type] of [[c.file, /video\/mp4/], [c.poster, /image\/jpeg/]]) { const r = await p.request.get(base + '/mvp/' + f); assert.equal(r.status(), 200, f); assert.match(r.headers()['content-type'] || '', type, f); }
      assert(c.bytes < 3e6, c.id + ' is small: ' + c.bytes); }
    await p.goto(base + '/mvp/'); await p.waitForSelector('#lpMotion .lp-motion-clip video', { timeout: 30000 });
    const figs = p.locator('#lpMotion .lp-motion-clip'); assert.equal(await figs.count(), 3);
    for (let i = 0; i < 3; i++) assert.match(await figs.nth(i).locator('figcaption').innerText(), /Illustrative animation/);
    assert.match(await p.locator('.lp-motion .lp-compare-heading').innerText(), /motion is illustrative; the values on screen are those of the run/);
    const paused = () => p.evaluate(() => [...document.querySelectorAll('#lpMotion video')].map((v) => v.paused));
    assert.deepEqual(await paused(), [true, true, true], 'nothing plays off screen');
    await p.locator('#lpMotion').scrollIntoViewIfNeeded(); await p.waitForFunction(() => [...document.querySelectorAll('#lpMotion video')].some((v) => !v.paused && v.currentTime > 0), null, { timeout: 30000 });
    await p.waitForFunction(() => [...document.querySelectorAll('#lpMotion video')].every((v) => v.videoWidth === 720), null, { timeout: 30000 });
    await p.screenshot({ path: (process.env.SHOT_DIR || require('os').tmpdir()) + '/home-motion.png' });
    await p.evaluate(() => scrollTo(0, 0)); await p.waitForFunction(() => [...document.querySelectorAll('#lpMotion video')].every((v) => v.paused), null, { timeout: 10000 });
    // reduced motion
    const q = await b.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }); await q.goto(base + '/mvp/'); await q.waitForSelector('#lpMotion video');
    await q.locator('#lpMotion').scrollIntoViewIfNeeded(); await q.waitForTimeout(1500);
    assert.deepEqual(await q.evaluate(() => [...document.querySelectorAll('#lpMotion video')].map((v) => [v.paused, v.controls])), [[true, true], [true, true], [true, true]]);
    // the study pages
    for (const id of ['sunhours', 'wind']) { await p.goto(base + '/simulations/' + id + '/'); const f = p.locator('figure.clip'); assert.equal(await f.count(), 1, id);
      assert.match(await f.innerText(), /Illustrative animation/); assert.equal(await f.locator('source').getAttribute('src'), '/mvp/media/demo/' + id + '.mp4'); }
    await p.goto(base + '/simulations/daylight/'); assert.equal(await p.locator('figure.clip').count(), 0, 'no clip where none was recorded');
    assert.deepEqual(errs, []); console.log('PASS the demo clips on the home page and the study pages, labelled illustrative');
  } finally { await b.close(); } })().catch((e) => { console.error(e); process.exit(1); });
