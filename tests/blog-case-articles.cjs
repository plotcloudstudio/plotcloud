// The case study and the guide on the Blog (2026-12-05, launch plan item 14): both open, their figures load, the run's data files
// are served, the tables they quote match the exported CSVs row for row, and they never present the screening as a LEED result.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const dir = path.join(__dirname, '../mvp/research/cases/hospital-daylight-views');
const csv = (f) => fs.readFileSync(path.join(dir, fs.readdirSync(dir).find((x) => x.startsWith(f))), 'utf8').trim().split('\n').slice(1)
  .map((l) => [...l.matchAll(/"([^"]*)"|([^,]+)|(?<=,)(?=,|$)/g)].map((m) => (m[1] ?? m[2] ?? '').trim()));
(async () => { const b = await chromium.launch({ args: ['--no-sandbox'] });
  try { const p = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = []; p.on('pageerror', (e) => errs.push(e.message)); const base = process.env.TEST_BASE || 'http://127.0.0.1:8765';
    await p.goto(base + '/mvp/#/blog'); await p.waitForSelector('#case-hospital-daylight-views', { timeout: 30000 }); assert(await p.locator('#guide-reading-sda-ase-table').count(), 'the guide is listed');
    const rowsOf = (t) => t.evaluate((el) => [...el.querySelectorAll('tbody tr')].map((r) => [...r.cells].map((c) => c.innerText.trim())));
    // the case study
    await p.goto(base + '/mvp/#/blog/case-hospital-daylight-views'); await p.waitForSelector('.sd-article .article-table', { timeout: 30000 });
    let body = await p.locator('.sd-article').innerText();
    for (const k of [/Case study/i, /SimuSite Research Notes/, /not peer reviewed/, /is 12% with blinds/, /22% without them/, /Fig\. 1\./, /Fig\. 2\./, /Table 4\./, /not a LEED submission/, /Data availability/, /provenance\.json/]) assert.match(body, k);
    assert.doesNotMatch(body, /LEED[- ]compliant|achieves? \d+ points?|earns? \d+ points?|certified/i);
    const tables = p.locator('.sd-article .article-table table'); assert.equal(await tables.count(), 4, 'four tables');
    assert.deepEqual(await rowsOf(tables.nth(1)), csv('01-table-1-1'), 'Table 2 is the exported daylight screening table');
    assert.deepEqual(await rowsOf(tables.nth(3)), csv('02-table-2-1'), 'Table 4 is the exported views screening table');
    const spaces = new Map(csv('01-table-1-2').map((r) => [r[0], r])); for (const r of (await rowsOf(tables.nth(2))).slice(0, -1)) assert.deepEqual(r, spaces.get(r[0]).slice(0, 6), 'Table 3 row ' + r[0]);
    await p.waitForFunction(() => { const im = [...document.querySelectorAll('.sd-article img')]; return im.length >= 2 && im.every((x) => x.complete && x.naturalWidth > 600); }, null, { timeout: 30000 });
    for (const f of fs.readdirSync(dir)) { const r = await p.request.get(base + '/mvp/research/cases/hospital-daylight-views/' + f); assert.equal(r.status(), 200, f); }
    const rep = JSON.parse(fs.readFileSync(path.join(dir, 'report.json'), 'utf8')), kpi = Object.fromEntries(rep.items[0].results);
    assert.match(kpi['sDA300/50%'], /^12% /); assert.equal(kpi['sDA without blinds (high end)'], '22%'); assert.equal(kpi['ASE1000/250 h'], '7%'); assert.match(kpi['Hours with blinds closed'], /^1,072 of 3,378/);
    // the guide
    await p.goto(base + '/mvp/#/blog/guide-reading-sda-ase-table'); await p.waitForSelector('.sd-article .article-table', { timeout: 30000 });
    body = await p.locator('.sd-article').innerText();
    for (const k of [/Guide/i, /How to read the sDA and ASE screening table/, /lower bound/, /upper bound/, /Not assessed/, /regularly occupied/, /case study/i]) assert.match(body, k);
    assert.doesNotMatch(body, /LEED[- ]compliant|achieves? \d+ points?|certified/i);
    const g = p.locator('.sd-article .article-table table'); assert.deepEqual(await rowsOf(g.nth(0)), csv('01-table-1-1'), 'the guide quotes the exported table');
    for (const r of (await rowsOf(g.nth(1))).slice(0, -1)) assert.deepEqual(r, spaces.get(r[0]), 'guide Table 2 row ' + r[0]);
    assert.equal(await p.locator('.sd-article a[href*="case-hospital-daylight-views"]').count() > 0, true, 'the guide links the case study');
    await p.screenshot({ path: (process.env.SHOT_DIR || require('os').tmpdir()) + '/blog-case.png' });
    assert.deepEqual(errs, []); console.log('PASS the case study and the guide on the Blog quote the exported run');
  } finally { await b.close(); } })().catch((e) => { console.error(e); process.exit(1); });
