// A first import goes onto the user's plot (2026-12-07). A project made on the map has its origin in the middle of the study
// area, and the plot can be away from it; a model imported at its own origin then stood in the neighbours. Now:
//  - the first imported model's footprint is centred on the plot, and the import message says so (with Undo / Move to change it);
//  - a second import is not moved (as before, the preview puts each file's lowest corner at the origin), so it is not stacked onto the first;
//  - a project without a plot keeps the model where it was.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const LAT = 49.28, LON = -123.12, mLat = 1 / 111320, mLon = 1 / (111320 * Math.cos(LAT * Math.PI / 180));
function fixture() { let id = 1; const nodes = [], ways = [];
  const way = (pts, tags) => { const nd = pts.map(([x, y]) => { const n = id++; nodes.push(`<node id="${n}" lat="${(LAT + y * mLat).toFixed(7)}" lon="${(LON + x * mLon).toFixed(7)}"/>`); return n; }); nd.push(nd[0]); ways.push(`<way id="${100 + ways.length}">${nd.map((n) => `<nd ref="${n}"/>`).join('')}${Object.entries(tags).map(([k, v]) => `<tag k="${k}" v="${v}"/>`).join('')}</way>`); };
  way([[-10, -8], [10, -8], [10, 8], [-10, 8]], { building: 'yes', height: '12' });   // a neighbour at the study area's middle
  return `<?xml version="1.0"?><osm version="0.6">${nodes.join('')}${ways.join('')}</osm>`; }
const boxObj = (name, x, y, w, d, h) => { let s = `o ${name}\n`; for (const q of [[0, 0, 0], [w, 0, 0], [w, d, 0], [0, d, 0], [0, 0, h], [w, 0, h], [w, d, h], [0, d, h]]) s += `v ${x + q[0]} ${y + q[1]} ${q[2]}\n`;
  for (const f of [[1, 4, 3, 2], [5, 6, 7, 8], [1, 2, 6, 5], [2, 3, 7, 6], [3, 4, 8, 7], [4, 1, 5, 8]]) s += 'f ' + f.join(' ') + '\n'; return s; };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const p = await b.newPage({ viewport: { width: 1600, height: 960 } }), base = process.env.TEST_BASE || 'http://127.0.0.1:8765', errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'plot-')), house = path.join(dir, 'house.obj'), annex = path.join(dir, 'annex.obj');
    fs.writeFileSync(house, boxObj('house', 0, 0, 16, 10, 7)); fs.writeFileSync(annex, boxObj('annex', 16, 0, 6, 10, 4));   // Z up; the annex beside the house
    // the site (built with the Plan Studio's own site code): the neighbour at the middle, the plot 40 m east and 30 m north of it
    await p.goto(base + '/emb/modeler.html'); await p.waitForFunction(() => window.__SITEC, null, { timeout: 60000 });
    const site = await p.evaluate(([xml, lat, lon]) => { const s = window.__SITEC.siteFromOSM(xml, { lat, lon, label: 'Test fixture' }, { kind: 'radius', r: 120 }, { provider: 'test fixture' }); s.fixture = true; s.parcel = { pts: [[30, 20], [50, 20], [50, 40], [30, 40]], source: 'test' }; return s; }, [fixture(), LAT, LON]);
    const open = async (withSite) => {
      await p.goto(base + '/mvp/'); await p.waitForFunction(() => document.querySelector('#app h1'));
      const id = await p.evaluate(async ([s]) => { localStorage.clear(); localStorage.setItem('pc-mvp-ws2', JSON.stringify({ ws3: 1, view: 'persp' })); const S = await import('./js/store.js'); S.reset(); S.account().user = { name: 'QA', email: 'qa@x.test' }; S.save();
        let studio; if (s) { const C = await import('./js/studio-convert.js'); studio = C.toStudio({ layers: [], components: [] }, { label: 'Test fixture', lat: 49.28, lon: -123.12, north: 0 }, { name: 'Plot' }); studio.site = s; studio.north = 0; }   // as the map's new-project page makes it
        return S.createProject('Plot', { units: 'm', north: 0, layers: [], components: [], ...(studio ? { studio } : {}) }).id; }, [withSite ? site : null]);
      await p.goto(base + '/mvp/#/workspace/' + id); await p.waitForFunction(() => window.__ws2?.inst.persp.ready && window.__ws2.inst.plan.ready, null, { timeout: 300000 }); await p.evaluate(() => document.querySelector('.pc-start .x')?.click()); await p.waitForTimeout(800); };
    const imp = async (file, n) => { await p.evaluate(() => { const u = document.querySelector('#up'); if (u) u.value = 'z'; }); await p.setInputFiles('#file', file); await p.locator('.ipv [data-ipv=ok]').waitFor({ timeout: 60000 });
      await p.locator('.ipv [data-ipv-up]').selectOption('z'); await p.click('.ipv [data-ipv=ok]'); await p.waitForFunction((k) => (__ws2.model().studio.imports || []).length >= k, n, { timeout: 60000 }); await p.waitForTimeout(800);
      return p.evaluate(() => ({ g: __ws2.model().studio.imports.map((o) => ({ name: o.name, ...o.g })), msg: document.querySelector('#impMsg').innerText })); };
    await open(true);
    assert.deepEqual(await p.evaluate(() => __ws2.inst.plan.ws.plotCentre().map((v) => +v.toFixed(2))), [40, 30], 'the plot centre in plan metres');
    let r = await imp(house, 1); const h = r.g.find((o) => o.name === 'house');
    assert(Math.abs(h.x + h.w / 2 - 40) < 0.01 && Math.abs(h.y + h.d / 2 - 30) < 0.01, 'the house is centred on the plot: ' + JSON.stringify(h));
    assert.match(r.msg, /Placed on your plot: centred on it \(moved 40\.6 m\); move it with the Move panel, or Undo\./);
    if (process.env.SHOT_DIR) { await p.waitForTimeout(1500); await p.screenshot({ path: path.join(process.env.SHOT_DIR, 'import-on-plot.png') }); }
    console.log('PASS first import: centred on the plot (40, 30), away from the neighbour at the middle;', r.msg.match(/Placed[^.]*\./)[0]);
    r = await imp(annex, 2); const h2 = r.g.find((o) => o.name === 'house'), a = r.g.find((o) => o.name === 'annex');
    assert(Math.abs(h2.x - h.x) < 1e-6 && Math.abs(h2.y - h.y) < 1e-6, 'the house did not move');
    assert(!/Placed on your plot/.test(r.msg), 'a second import is not moved: ' + r.msg);
    console.log('PASS second import not moved (left where the preview puts it):', JSON.stringify({ x: a.x, y: a.y }));
    await open(false); r = await imp(house, 1); const h3 = r.g[0];
    assert(Math.abs(h3.x) < 0.01 && Math.abs(h3.y) < 0.01 && !/Placed on your plot/.test(r.msg), 'no plot: the model stays where it was ' + JSON.stringify(h3));
    console.log('PASS no plot: the model stays at its own coordinates');
    assert.deepEqual(errs, [], 'page errors: ' + errs.join(' | '));
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
