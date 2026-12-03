// The report legend (2026-12-03): colours low → high under values that run the same way, a labelled view's labels in place of
// numbers, and round tick values.
import test from 'node:test';
import assert from 'node:assert/strict';
import { legendModel, niceTicks, rgbAt } from '../mvp/js/legend-model.js';

test('colours stay low → high; the first tick is the low end', () => {
  const M = legendModel({ lo: 0, hi: 100, dec: 0, stops: ['#000000', '#ffffff'], ord: 'lh' });
  assert.deepEqual(rgbAt(M.stops, 0), [0, 0, 0]); assert.deepEqual(rgbAt(M.stops, 1), [255, 255, 255]);
  assert.equal(M.ticks[0].t, 0); assert.equal(M.ticks[0].text, '0'); assert.equal(M.ticks.at(-1).t, 1); assert.equal(M.ticks.at(-1).text, '100');
});
test('a labelled view prints its labels low → high, spacers skipped', () => {
  const M = legendModel({ lo: 0, hi: 100, stops: ['#000', '#fff'], labels: ['0 %', '', '50 % (sDA threshold)', '', '100 %'] });
  assert.deepEqual(M.ticks.map((k) => [k.t, k.text]), [[0, '0 %'], [0.5, '50 % (sDA threshold)'], [1, '100 %']]);
});
test('round ticks, 4 to 8 of them', () => {
  assert.deepEqual(niceTicks(0, 100), [0, 20, 40, 60, 80, 100]);
  assert.deepEqual(niceTicks(0, 13), [0, 2, 4, 6, 8, 10, 12]);
  assert.deepEqual(niceTicks(0, 1), [0, 0.2, 0.4, 0.6, 0.8, 1]);
  for (const [a, b] of [[0, 2.4], [125.3, 1232.7], [-3, 3], [0, 250]]) { const t = niceTicks(a, b); assert(t.length >= 4 && t.length <= 9, `${a}–${b}: ${t}`); assert(t.every((v, i) => !i || v > t[i - 1])); assert(t[0] >= a - 1e-9 && t.at(-1) <= b + 1e-9); }
});
