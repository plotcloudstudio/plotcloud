// Launch-month item 12 (2026-12-05): a new visitor's shortest path to a first report, with visible controls only, counted:
// home → Try an example → Daylight → Create example and start → ▶ Start → Add to Export list → Open the list → Report (PDF).
// Checks: at most 7 actions; the Report (PDF) button is in view when the list opens (the list sits above Generate pictures); the
// PDF has the daylight chapter and names both rooms of the example (a room name drawn over furniture is matched to its room).
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { execFileSync } = require('node:child_process');
(async () => { const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try { const p = await b.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true }), errs = [], out = process.env.SHOT_DIR || os.tmpdir(), base = process.env.TEST_BASE || 'http://127.0.0.1:8765';
    p.on('pageerror', (e) => errs.push(e.message)); let n = 0; const t0 = Date.now(), log = [];
    const act = async (what, f) => { await f(); n++; log.push(`${n} ${what} (${((Date.now() - t0) / 1000).toFixed(1)} s)`); };
    await p.goto(base + '/mvp/'); await p.getByRole('link', { name: /try an example/i }).first().waitFor({ timeout: 60000 });
    await act('Try an example', () => p.getByRole('link', { name: /try an example/i }).first().click());
    await p.locator('#guidedStudy').waitFor({ timeout: 60000 }); await act('choose Daylight', () => p.selectOption('#guidedStudy', 'daylight'));
    await act('Create example and start', () => p.click('#guidedExample'));
    await p.locator('[data-st=run]').waitFor({ timeout: 120000 }); await act('Start', () => p.click('[data-st=run]'));
    await p.waitForFunction(() => /sDA300\/50%/.test(document.querySelector('.sp-studyres')?.innerText || ''), null, { timeout: 300000 });
    await act('Add to Export list', () => p.click('[data-st=xlview]'));
    await p.locator('[data-st=xlopen]').waitFor({ timeout: 60000 }); await act('Open the list', () => p.click('[data-st=xlopen]'));
    const pdfBtn = p.locator('.sp-pop-xl [data-xl=pdf]'); await pdfBtn.waitFor({ timeout: 30000 }); const bx = await pdfBtn.boundingBox();
    assert(bx && bx.y >= 0 && bx.y + bx.height <= 900, 'Report (PDF) in view when the list opens: ' + JSON.stringify(bx));
    await p.screenshot({ path: path.join(out, 'first-report-list.png') });
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 180000 }), act('Report (PDF)', () => pdfBtn.click())]);
    const pdf = path.join(out, 'first-report.pdf'); await dl.saveAs(pdf); const txt = execFileSync('pdftotext', ['-layout', pdf, '-']).toString();
    assert(n <= 7, `${n} actions: ` + log.join(' · '));
    for (const t of ['Daylight Performance', 'Studio room', 'Office room', 'not a LEED submission']) assert(txt.includes(t), 'PDF text: ' + t);
    assert(!/Unnamed space/.test(txt), 'every room of the example named');
    assert.deepEqual(errs, [], 'page errors');
    console.log(`PASS first report: ${n} actions, ${((Date.now() - t0) / 1000).toFixed(0)} s to the PDF · ${log.join(' · ')}`);
  } finally { await b.close(); } })().catch((e) => { console.error(e); process.exit(1); });
