// Comparison report: B − A map (2026-12-05, launch plan item 10) and the export-list report's layout (item 9: US Letter, footer, figure numbers, file name). Unit: values are paired only at the same grid positions (no
// interpolation), unmatched samples are counted, a moved grid gives no map, the scale is symmetric and its middle is white. In the
// page: two versions on the same grid show the shared-scale legend, the difference figure with its legend and note, and the PDF has
// both; versions on different grids say why there is no difference map.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('fs'), { execFileSync } = require('child_process');
(async () => {
  const D = await import('data:text/javascript;base64,' + Buffer.from(fs.readFileSync('mvp/js/comparison-report-data.js', 'utf8').replace(/^import.*$/gm, 'const compareEvidence=()=>({});')).toString('base64'));
  const f = (a, b, stepB = 1) => ({ a, b, stepA: 1, stepB, unit: '%', label: 'sDA', x0: 0, x1: 2, y0: 0, y1: 1, min: 0, max: 100 });
  const d = D.differenceField(f([[0, 0, 40], [1, 0, 50], [2, 0, 60]], [[0, 0, 55], [1, 0, 50], [1.0004, 1, 70]]));
  assert.deepEqual(d.pts, [[0, 0, 15], [1, 0, 0]]); assert.equal(d.matched, 2); assert.equal(d.onlyA, 1); assert.equal(d.onlyB, 1); assert.equal(d.maxAbs, 15); assert.equal(d.deltaUnit, 'percentage points');
  assert.equal(D.differenceField(f([[0, 0, 1]], [[0, 0, 2]], 0.5)), null, 'a different step: no map'); assert.equal(D.differenceField(f([[0, 0, 1]], [[0.5, 0, 2]])), null, 'no shared positions: no map');
  assert.deepEqual(D.diffColor(0, 15), [247, 247, 247]); assert.deepEqual(D.diffColor(15, 15), [179, 88, 6]); assert.deepEqual(D.diffColor(-30, 15), [84, 39, 136]);
  console.log('PASS differences only at shared grid positions, unmatched counted, symmetric purple–white–orange scale');
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 900 }, acceptDownloads: true }), base = process.env.TEST_BASE || 'http://127.0.0.1:8765', errs = [], out = process.env.SHOT_DIR || '/tmp';
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(base + '/mvp/'); await p.waitForFunction(() => document.querySelector('#app h1'));
    const ids = await p.evaluate(async () => { const S = await import('./js/store.js'); S.reset(); S.account().user = { name: 'QA', email: 'qa@x.test' }; S.save();
      const q = (await import('./js/hospital-example.js')).openHospital(), va = q.versions.at(-1) || S.saveVersion(q, 'QA baseline'), vb = S.saveVersion(q, 'QA changed design');
      const grid = (k, dx = 0) => { const pts = []; for (let x = 0; x < 20; x++) for (let y = 0; y < 12; y++) pts.push([x + dx, y, Math.min(100, 10 + x * 4 + (k ? (x > 10 ? 15 : -5) : 0))]); return { label: 'sDA300/50%', unit: '%', step: 1, pts }; };
      S.addRun(q, va.id, 'daylight', {}, { sda: 40, field: grid(0), kpis: [] }, 'workspace'); S.addRun(q, vb.id, 'daylight', {}, { sda: 45, field: grid(1), kpis: [] }, 'workspace');
      const vc = S.saveVersion(q, 'QA moved grid'); S.addRun(q, vc.id, 'daylight', {}, { sda: 44, field: grid(1, 0.5), kpis: [] }, 'workspace'); S.save();
      return { id: q.id, a: va.id, b: vb.id, c: vc.id }; });
    await p.goto(`${base}/mvp/#/comparison-report/${ids.id}?a=${ids.a}&b=${ids.b}&sim=daylight`); await p.waitForSelector('[data-report-export=pdf]');
    const doc = async () => { await p.click('#reportPreviewButton'); await p.waitForFunction(() => { const d = document.querySelector('#reportPreview')?.contentDocument; return d && d.querySelector('.caption'); }, null, { timeout: 30000 }); return p.evaluate(() => { const r = document.querySelector('#reportPreview').contentDocument; return { diff: !!r.querySelector('figure.diff svg'), legends: r.querySelectorAll('svg.legend').length, text: r.body.innerText }; }); };
    const one = await doc(); assert(one.diff, 'difference figure'); assert.equal(one.legends, 2, 'a legend for the shared scale and for the difference');
    assert.match(one.text, /B − A at the 240 places sampled in both versions/); assert.match(one.text, /A · sDA300\/50% · 240 saved samples/, 'sample count of [x,y,v] points'); assert.match(one.text, /Purple: lower in B; orange: higher in B/);
    await (await p.$('#reportPreview')).screenshot({ path: out + '/compare-diff-map.png' });
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 240000 }), p.click('[data-report-export=pdf]')]); const pdf = out + '/compare-diff.pdf'; await dl.saveAs(pdf);
    const t = execFileSync('pdftotext', [pdf, '-']).toString().replace(/\s+/g, ' '); assert(t.includes('B - A'), 'PDF difference map'); assert.match(t, /places sampled in both versions/);
    // the same layout as the export-list report (launch plan item 9): US Letter, SimuSite name, footer with issue date and Page n of N, numbered figures, file named after the project
    const info = execFileSync('pdfinfo', [pdf]).toString(); assert.match(info, /Page size:\s+612 x 792/, 'US Letter'); const pages = +/Pages:\s+(\d+)/.exec(info)[1];
    assert.match(t, /SIMUSITE \/ SIMULATION COMPARISON/); assert(!/PLOTCLOUD/i.test(t)); assert(t.includes(`Page 1 of ${pages}`) && t.includes(`Page ${pages} of ${pages}`), 'page numbers'); assert.match(t, /Simulation comparison · Issued [A-Z][a-z]+ \d{1,2}, \d{4}/);
    assert.match(t, /Figure 1 · Daylight, A \(left\) and B \(right\)/); assert.match(t, /Figure 2 · Daylight, B - A/); assert.match(dl.suggestedFilename(), /^[a-z0-9-]+-comparison-v\d+-v\d+-\d{4}-\d{2}-\d{2}\.pdf$/);
    console.log('PASS same grid: shared-scale legend, B − A map with legend and note, in the page and the PDF; PDF on US Letter with the export-list footer, figure numbers and file name');
    await p.goto(`${base}/mvp/#/comparison-report/${ids.id}?a=${ids.a}&b=${ids.c}&sim=daylight`); await p.waitForSelector('[data-report-export=pdf]');
    const two = await doc(); assert(!two.diff); assert.match(two.text, /No difference map: the two versions were not sampled on the same grid/);
    console.log('PASS a moved grid: no difference map, and the page says why');
    assert.deepEqual(errs, [], 'page errors: ' + errs.join(' | '));
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
