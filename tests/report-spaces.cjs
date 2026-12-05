// Report figures, round 2 (2026-12-05), on the hospital example: daylight and quality views run on the plan give a space-by-space
// table (rooms named from the plan) that goes into the export list; a plan result is kept as a vector drawing (SVG in the ZIP,
// vector cells in the PDF); the report colours (viridis) can be chosen for continuous maps and switched back.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), os = require('node:os'), fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const p = await b.newPage({ viewport: { width: 1600, height: 960 } }), errs = [], base = process.env.TEST_BASE || 'http://127.0.0.1:8765', out = process.env.SHOT_DIR || os.tmpdir();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(base + '/mvp/'); await p.waitForFunction(() => document.querySelector('#app h1'));
    const id = await p.evaluate(async () => { localStorage.clear(); localStorage.setItem('pc-mvp-ws2', JSON.stringify({ ws3: 1, view: 'plan' })); const S = await import('./js/store.js'); S.reset(); S.account().user = { name: 'QA', email: 'qa@x.test' }; S.save(); return (await import('./js/hospital-example.js')).openHospital().id; });
    await p.goto(base + '/mvp/#/workspace/' + id); await p.waitForFunction(() => window.__ws2?.inst.persp.ready && window.__ws2?.inst.plan.ready, null, { timeout: 400000 });
    await p.evaluate(() => document.querySelector('.pc-start .x')?.click()); await p.waitForTimeout(1500);
    const toPlan = async () => { await p.click('#vBtn'); await p.click('#vMenu [data-view="plan"]'); await p.waitForTimeout(1200); };   // the 2D plan, as a user picks it
    const run = async (sid) => { await p.evaluate((i) => window.__wsStudy.open(i), sid); await p.waitForTimeout(1200); await p.evaluate(() => document.querySelector('.sp-studycard [data-st=run]').click());
      await p.waitForFunction(() => { const s = window.__wsStudy.state(); return !s.busy && (s.res || s.err); }, null, { timeout: 600000 }); const e = await p.evaluate(() => window.__wsStudy.state().err); assert(!e, sid + ': ' + e); };
    const count = async (n) => { for (let i = 0; i < 120; i++) { const k = await p.evaluate((pid) => import('./js/export-list.js').then((m) => m.loadList(pid)).then((L) => L.items.length), id); if (k >= n) return k; await p.waitForTimeout(500); } throw Error('the export list did not reach ' + n + ' items'); };
    const list = () => p.evaluate(async (pid) => { const m = await import('./js/export-list.js'); const L = await m.loadList(pid); return L.items.map((it) => ({ study: it.study, title: it.title, tables: it.tables || [], notes: it.notes || [], vec: it.pictures.map((q) => (q.vec ? { n: q.vec.vals.filter((v) => v != null).length, edges: q.vec.edges.length, title: q.vec.text?.title } : null)) })); }, id);

    // 1 · daylight on the plan: the spaces line, the table in the export list, the vector drawing with walls
    await run('daylight');
    const line = await p.evaluate(() => [...document.querySelectorAll('.sp-kv')].map((x) => x.innerText.replace(/\s+/g, ' ').trim()).find((t) => /^Spaces/.test(t)) || document.body.innerText.split('\n').find((t) => /counted/.test(t)) || '(no Spaces row on the result card)');
    assert.match(line, /(\d+) of (\d+) counted/, 'the spaces line on the card: ' + line.slice(0, 300)); const named = +(/(\d+) named from the plan/.exec(line) || [])[1]; assert(named > 0, 'rooms named from the plan: ' + line.slice(0, 200));
    await toPlan(); await p.evaluate(() => document.querySelector('[data-st=xlview]')?.click()); await count(1);
    let L = await list(); const D = L[0]; assert.equal(D.study, 'daylight');
    assert(D.vec[0] && D.vec[0].n > 100 && D.vec[0].edges > 10, 'a vector drawing with cells and walls: ' + JSON.stringify(D.vec)); assert.match(D.vec[0].title || '', /Daylight/);
    const T = D.tables.find((x) => /Daylight space by space/.test(x.title)); assert(T, 'the daylight table');
    // (2026-12-05) the LEED screening package: the study against the thresholds its method cites, first on the sheet
    const S0 = D.tables[0]; assert(/Daylight against the cited thresholds/.test(S0.title) && S0.head.join('|') === 'Criterion|Value cited|Cited from|This model|Status', 'the daylight screening table: ' + JSON.stringify(S0 && S0.head));
    assert(S0.rows.some((r) => /IES LM-83/.test(r[2]) && /^(Reaches|Below|Within|Over) it/.test(r[4])) && /not a LEED submission/.test(S0.note) && !S0.rows.flat().some((c) => /point|certif|complian/i.test(c)), 'screening rows: ' + JSON.stringify(S0.rows.slice(0, 2)));
    assert(D.notes.some((t) => /Not assessed here: LEED points/.test(t)), 'the not-assessed note'); assert.equal(T.rows.at(-1)[0], 'Counted spaces together');
    const roomNames = T.rows.slice(0, -1).map((r) => r[0]).filter((n) => !/^Unnamed space/.test(n)); assert(roomNames.length >= named, 'named rows: ' + roomNames.slice(0, 5).join(', '));
    // the same table, folded on the study card (2026-12-05): closed at first, opens, stays open while the card redraws
    const fold = await p.evaluate(() => { const d = document.querySelector('.sp-studyres [data-spaces]'); return d && { open: d.open, rows: d.querySelectorAll('tbody tr').length, total: d.querySelector('tr.sp-total td')?.textContent, sum: d.querySelector('summary').textContent }; });
    assert(fold && !fold.open && fold.rows === T.rows.length && fold.total === 'Counted spaces together', 'the folded table on the card: ' + JSON.stringify(fold));
    await p.click('.sp-studyres [data-spaces] summary'); await p.evaluate(() => window.__wsStudy.open('daylight')); await p.waitForTimeout(600);
    assert(await p.evaluate(() => document.querySelector('.sp-studyres [data-spaces]')?.open), 'stays open after the card redraws');
    await p.screenshot({ path: path.join(out, 'report-spaces-card.png') });
    console.log('PASS daylight spaces:', line.replace(/\s+/g, ' ').slice(0, 140), '| e.g.', roomNames.slice(0, 3).join(', '));

    // 2 · quality views on the plan: its table
    await run('views'); await toPlan(); await p.evaluate(() => document.querySelector('[data-st=xlview]')?.click());
    await count(2);
    L = await list(); assert(/Quality views against the cited thresholds/.test(L[1].tables[0]?.title || '') && /Quality views space by space/.test(L[1].tables[1]?.title || ''), 'the views tables: ' + L[1].tables.map((x) => x.title).join(' / ')); assert(L[1].vec[0] && L[1].vec[0].n > 100, 'views as vectors too');
    console.log('PASS quality views spaces:', L[1].tables[1].rows.length - 1, 'spaces;', L[1].tables[0].rows.map((r) => r[0] + ' ' + r[3] + ' ' + r[4]).join('; '));

    // 3 · the ZIP: a PNG and an SVG of each plan figure, the tables as CSV, the tables in report.json; the PDF: vector cells, the tables
    const files = await p.evaluate(async (pid) => { const m = await import('./js/export-list.js'), L = await m.loadList(pid), ctx = { project: 'QA hospital', site: '', coords: '', version: 'v1', revision: 1, author: 'QA' };
      const enc = async (bl) => { const u = new Uint8Array(await bl.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
      const z = await m.exportList('zip', L, ctx), d = await m.exportList('pdf', L, ctx); return { zip: await enc(z.blob), pdf: await enc(d.blob) }; }, id);
    const zipB = Buffer.from(files.zip, 'base64'), zs = zipB.toString('latin1'), zp = path.join(out, 'report-spaces.zip'), pp = path.join(out, 'report-spaces.pdf'); fs.writeFileSync(zp, zipB); fs.writeFileSync(pp, Buffer.from(files.pdf, 'base64'));
    const names = execFileSync('unzip', ['-Z1', zp]).toString().split('\n').filter(Boolean);
    assert(names.some((n) => /01-.*\/figure-1-1-.*\.svg$/.test(n)) && names.some((n) => /02-.*\/figure-2-1-.*\.svg$/.test(n)), 'SVG files: ' + names.join(', '));
    assert(names.some((n) => /table-1-\d-daylight-space-by-space.*\.csv$/.test(n)) && names.some((n) => /table-2-\d-quality-views-space-by-space.*\.csv$/.test(n)) && names.some((n) => /table-1-1-daylight-against-the-cited.*\.csv$/.test(n)), 'CSV tables: ' + names.join(', '));
    const svgName = names.find((n) => /figure-1-1-.*\.svg$/.test(n)), svg = execFileSync('unzip', ['-p', zp, svgName]).toString(); fs.writeFileSync(path.join(out, 'report-spaces-daylight.svg'), svg);
    assert.match(svg, /^<svg xmlns/); assert((svg.match(/<rect /g) || []).length > 50, 'cells as rectangles'); assert.match(svg, /id="walls"/); assert.match(svg, /id="windows"/); assert.match(svg, /sDA threshold/);
    const rep = JSON.parse(execFileSync('unzip', ['-p', zp, 'report.json']).toString()); assert(rep.items[0].tables[0].rows.length > 2, 'tables in report.json');
    const txt = execFileSync('pdftotext', ['-layout', pp, '-']).toString();
    for (const t of ['Daylight against the cited thresholds', 'Quality views against the cited thresholds', 'Value cited', 'Not assessed here', 'Daylight space by space', 'Quality views space by space', 'Counted spaces together', 'not a LEED submission', roomNames[0]]) assert(txt.includes(t), 'PDF text: ' + t);
    console.log('PASS exports: ZIP', names.length, 'files (SVG, CSV, report.json); PDF with the tables');

    // 4 · report colours: a continuous map (sun hours) turns viridis and back; a map with named classes keeps its own
    await run('sunhours'); const r0 = await p.evaluate(() => window.__wsStudy.state().res?.ramp);
    await p.click('[data-lb=ramp]'); await p.waitForTimeout(500);
    let st = await p.evaluate((pid) => import('./js/store.js').then((S) => ({ ramp: window.__wsStudy.state().res?.ramp, pref: S.load().projects.find((q) => q.id === pid)?.display?.ramp })), id);
    assert.equal(st.ramp, 'viridis'); assert.equal(st.pref, 'viridis');
    await p.screenshot({ path: path.join(out, 'report-spaces-viridis.png') });
    await p.click('[data-lb=ramp]'); await p.waitForTimeout(500); st = await p.evaluate(() => ({ ramp: window.__wsStudy.state().res?.ramp })); assert.equal(st.ramp, r0, 'back to the study colours');
    console.log('PASS report colours: sun hours', r0, '→ viridis → back');
    assert.deepEqual(errs, []);
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
