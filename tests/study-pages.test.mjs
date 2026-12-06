// Standalone study pages (2026-12-05): the committed pages are exactly what tools/build-study-pages.mjs makes from the app's study
// list, the method reports and the Fallingwater figures, so a changed report or study fails here until the pages are rebuilt; every
// figure, report link and study link on them exists; the sitemap lists them.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
const root = new URL('../', import.meta.url), read = (f) => fs.readFileSync(new URL(f, root), 'utf8');
globalThis.location = { href: 'https://simusites.com/mvp/' }; globalThis.localStorage = { getItem: () => null, setItem() { }, removeItem() { } };
const B = await import('../tools/build-study-pages.mjs'), { SIMS } = await import('../mvp/js/data.js'), { simulationReports } = await import('../mvp/research/simulation-reports.js');

test('the committed pages match what the builder makes from their sources', async () => {
  const before = Object.fromEntries([...B.STUDY_PAGES.map((id) => `simulations/${id}/index.html`), 'simulations/index.html', 'sitemap.xml', `${B.GUIDE.path}/index.html`, `${B.STUDENTS.path}/index.html`].map((f) => [f, read(f)]));
  await B.build();
  for (const [f, text] of Object.entries(before)) assert.equal(read(f), text, f + ' is out of date: run node tools/build-study-pages.mjs');
});

test('each page: a real figure that exists, the study, its report, and no screening claim beyond the report', () => {
  const reports = new Set(simulationReports.map((r) => r.id));
  for (const id of B.STUDY_PAGES) {
    const h = read(`simulations/${id}/index.html`);
    assert(SIMS.some((s) => s.id === id), id);
    const img = /<figure><img src="([^"]+)"/.exec(h)[1]; assert.match(img, /^\/mvp\/img\/research\/fallingwater\//); assert(fs.existsSync(new URL(img.slice(1), root)), img);
    assert.match(h, /<span class="tag">Real run<\/span>/); assert.match(h, new RegExp(`href="/mvp/#/simulations/${id}"`));
    const rep = /href="\/mvp\/#\/blog\/([^"]+)"/.exec(h)[1]; assert(reports.has(decodeURIComponent(rep)), 'report ' + rep);
    assert.match(h, /human subject-matter review is pending/); assert.match(h, /None is a certification or a code-compliance result/);
    assert.match(h, new RegExp(`<link rel="canonical" href="https://simusites.com/simulations/${id}/">`));
  }
});

test('the sitemap lists the app, the index and every study page', () => {
  const s = read('sitemap.xml');
  for (const u of ['https://simusites.com/mvp/', 'https://simusites.com/simulations/', ...B.STUDY_PAGES.map((id) => `https://simusites.com/simulations/${id}/`)]) assert(s.includes(`<loc>${u}</loc>`), u);
});

test('the import guide: only formats the code reads, with the limits the code uses', async () => {
  const h = read(`${B.GUIDE.path}/index.html`), vp = read('mvp/js/viewport.js'), { IMPORT_LIMITS } = { IMPORT_LIMITS: { tris: +/tris: (\d+)/.exec(vp)[1], mib: +/mib: (\d+)/.exec(vp)[1] } };
  for (const ext of ['.obj', '.stl', '.glb', '.gltf', '.3dm']) assert(read('mvp/js/study-import.js').includes(ext), ext + ' read by the app');
  assert.match(h, /\.3dm/); assert.match(h, /OBJ, STL or glTF/); assert.match(h, /DWG is not read/); assert.match(h, /IFC and SketchUp files are not read/);
  assert(h.includes(IMPORT_LIMITS.tris.toLocaleString('en-US')) && h.includes(IMPORT_LIMITS.mib + ' MiB'), 'limits match viewport.js');
  assert.match(read('mvp/js/dxf-read.js'), /This is a DWG file/); assert.match(read('emb/modeler.html'), /data-exf="rvt"[^]*via IFC/);
  // (2026-12-06) the guide and the app's no-walls message say the same thing about which studies read an imported mesh
  assert.match(h, /Which studies run on an imported model/); const wc = read('mvp/js/workspace-chrome.js');
  for (const x of ['Sun hours, solar radiation, outdoor thermal comfort, wind and stormwater run on the imported mesh', 'Draw room', 'DXF']) assert(h.includes(x), x);
  assert.match(wc, /Sun hours, solar radiation, outdoor comfort, wind and stormwater run on the imported model/);
  assert.match(h, /<link rel="canonical" href="https:\/\/simusites\.com\/guides\/bring-your-model\/">/); assert(read('sitemap.xml').includes('<loc>https://simusites.com/guides/bring-your-model/</loc>'));
});

test('the students guide: free studies, examples and exports as the app has them', async () => {
  const h = read(`${B.STUDENTS.path}/index.html`), { FREE_STUDIES } = await import('../mvp/js/beta-access.js');
  assert.deepEqual([...FREE_STUDIES].sort(), ['daylight', 'sunhours']); assert.match(h, /Sun hours and Daylight on every project/);
  for (const ex of ['Fallingwater', 'hospital', 'courtyard']) assert.match(h, new RegExp(ex)); assert.match(read('mvp/js/pages/projects-home.js'), /data-fallingwater/);
  const xl = read('mvp/js/export-list.js'); assert.match(xl, /PDF, US Letter/); assert.match(xl, /\(PPTX\)/); assert.match(xl, /\(ZIP\)/); assert.match(xl, /\.svg`/);
  assert.match(read('mvp/js/workspace-chrome.js'), /video\/mp4[^]*video\/webm/); assert.match(read('mvp/js/pages/pricing.js'), /CAD 16\.99/); assert.match(h, /CAD 16\.99/);
  assert.match(h, /not a certification, a code-compliance check/);
  assert(read('sitemap.xml').includes('<loc>https://simusites.com/guides/students/</loc>'));
});
