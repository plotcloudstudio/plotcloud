// Comparison figures can be read (2026-11-30): every figure data.js lists for a study is saved by some run of that study under its key
// or a listed alias (METRIC_ALIASES), so the comparison table and the review report never show an empty cell for a figure the
// study does work out. Also: metricValue reads the key first, then the aliases; parking's stall area is an area and its share a %.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { SIMS } = await import('../mvp/js/data.js');
const { metricValue, METRIC_ALIASES, metricRows } = await import('../mvp/js/compare-metrics.js');

test('metricValue: the key first, then its aliases; nothing for an unknown figure', () => {
  assert.equal(metricValue('acoustics', { meanRT: 0.71 }, 'rtmean'), 0.71);
  assert.equal(metricValue('acoustics', { rtmean: 0.6, meanRT: 0.71 }, 'rtmean'), 0.6);
  assert.equal(metricValue('acoustics', { meanRT: 0.71 }, 'nothing'), undefined);
  assert.equal(metricValue('stormwater', null, 'peak'), undefined);
  const sim = SIMS.find((s) => s.id === 'acoustics'), rows = metricRows(sim, { results: { meanRT: 0.8, onTarget: 2 } }, { results: { meanRT: 0.6, onTarget: 3 } });
  assert.deepEqual(rows.map((r) => [r.key, r.a, r.b]), [['rtmean', 0.8, 0.6], ['ontarget', 2, 3]]);
});

test('every figure data.js lists is saved under its key or an alias by some run of the study', () => {
  const files = ['mvp/js/workspace-chrome.js', 'mvp/js/site-access-ui.js', 'mvp/js/wayfinding-ui.js', 'mvp/js/daylight-run.js', 'mvp/js/snow-analysis.js', ...fs.readdirSync('mvp/js/pages').map((f) => 'mvp/js/pages/' + f)];
  const src = files.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  const saved = (k) => new RegExp(`[{,(]\\s*${k}\\s*[:,}]`).test(src) || new RegExp(`results\\[['"]${k}['"]\\]`).test(src);
  const missing = [];
  for (const s of SIMS) { if (s.family === 'environment') continue;   // the environment studies save one figure, 'value'
    for (const [k] of s.metrics || []) { const names = [k, ...(METRIC_ALIASES[s.id + '.' + k] || [])]; if (!names.some(saved)) missing.push(`${s.id}.${k}`); } }
  assert.deepEqual(missing, [], 'figures no run saves: ' + missing.join(', '));
});

test('parking: the stall area is in m² and its share in %, not a 0–1 fraction labelled m²', () => {
  const m = SIMS.find((s) => s.id === 'parking-layout').metrics;
  assert.deepEqual(m.map((x) => [x[0], x[2]]), [['stalls', ''], ['stallArea', 'm²'], ['stallShare', '%']]);
  const src = fs.readFileSync('mvp/js/site-access-ui.js', 'utf8');
  assert.match(src, /stallShare: \+\(\(o0?\.use \|\| 0\) \* 100\)/);
});
