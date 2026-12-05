// The vector figure of a plan result (2026-12-05): every computed cell drawn, cells of one colour side by side in a row merged,
// nothing drawn where nothing was computed, walls and windows as paths, the legend's ticks, north and a scale bar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fieldSVG, runsOf, colourAt, scaleLen, fieldOnPdf } from '../mvp/js/field-svg.js';

const nx = 6, ny = 4, vals = Array.from({ length: nx * ny }, (_, k) => (k % nx === 5 ? NaN : (k % nx < 3 ? 10 : 80)));
const F = { X0: 100, Y0: 50, cell: 0.5, nx, ny, vals, lo: 0, hi: 100, ramp: [[0, '#000000'], [0.5, '#ff0000'], [1, '#ffffff']], legend: { lo: 0, hi: 100, unit: '% of hours', stops: ['#000000', '#ff0000', '#ffffff'], ord: 'lh', labels: ['0%', '50% (sDA threshold)', '100%'] },
  edges: [{ a: [100, 50], b: [103, 50] }, { a: [103, 50], b: [103, 52], glass: true }], north: 0 };

test('cells: every computed cell, runs merged, none where nothing was computed', () => {
  const { runs, cells } = runsOf(F); assert.equal(cells, 20); assert.equal(runs.length, 8, 'two runs a row (10 and 80), four rows');
  assert.equal(runs.reduce((a, r) => a + r.n, 0), cells);
  const svg = fieldSVG(F, { title: 'Daylight autonomy', sub: 'Test · Level 1', footer: ['Grid 0.50 m'] });
  assert.match(svg, /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/); assert.match(svg, /<\/svg>$/);
  assert.equal((svg.match(/<g id="cells"[^>]*>([\s\S]*?)<\/g>/)[1].match(/<rect /g) || []).length, 8);
  assert.match(svg, /data-cells="20"/); assert.match(svg, /id="walls"/); assert.match(svg, /id="windows"/); assert.match(svg, /id="north"/); assert.match(svg, />0.5 m</, "a round scale bar about a fifth of the plan");
  for (const t of ['0%', '50% (sDA threshold)', '100%', '% of hours', 'Daylight autonomy', 'Grid 0.50 m']) assert(svg.includes('>' + t + '<'), 'text ' + t);
});
test('colours follow the stops with their positions', () => {
  assert.deepEqual(colourAt(F.ramp, 0.5).map(Math.round), [255, 0, 0]); assert.deepEqual(colourAt(F.ramp, 0.25).map(Math.round), [128, 0, 0]);
  assert.deepEqual(colourAt(['#000000', '#ffffff'], 1).map(Math.round), [255, 255, 255]);
});
test('+Y is up: a higher row is drawn higher on the page', () => {
  const svg = fieldSVG({ ...F, vals: vals.map((v, k) => (Math.floor(k / nx) === 0 ? 10 : NaN)) }), svg2 = fieldSVG({ ...F, vals: vals.map((v, k) => (Math.floor(k / nx) === 3 ? 10 : NaN)) });
  const y = (s) => +/<g id="cells"[^>]*><rect x="[^"]+" y="([^"]+)"/.exec(s)[1]; assert(y(svg2) < y(svg), 'row 3 above row 0');
});
test('scale bar lengths are round', () => { assert.equal(scaleLen(50), 10); assert.equal(scaleLen(12), 2); assert.equal(scaleLen(3.2), 0.5); });
test('the PDF drawing: one filled rectangle a run, clipped', () => {
  const calls = { rect: 0, line: 0 }; const d = new Proxy({}, { get: (_, k) => (k === 'rect' ? (...a) => { calls.rect++; return { clip: () => ({ discardPath: () => { } }) }; } : k === 'line' ? () => { calls.line++; } : () => { }) });
  fieldOnPdf(d, 10, 10, 100, 60, F); assert(calls.rect >= 8 + 2, 'background, the runs and the frame'); assert(calls.line >= 2);
});
