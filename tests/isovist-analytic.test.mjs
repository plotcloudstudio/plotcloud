// Isovist safety reference cases (30 November 2026): blind-spot share behind a low box (mvp/js/interior/isovist.js) against a direct
// 3D count done here. A 10 × 10 m room, walls 2.7 m, viewpoint at room-local (3, 6); a 1 × 1 × 0.9 m box centred at room-local (6, 6).
// Reference: target points on a 400 × 400 grid over the room; a target at height tgt is hidden when the 3D segment from the eye to it
// passes through the box (slab test, Kay & Kajiya 1986 / Williams et al. 2005). The denominator is the engine's: the effective floor
// (A.eff) is the room less anything solid, so the box's own footprint is left out of both counts. Empty room: nothing is hidden.
// The engine draws 720 horizontal rays and reads each floor cell (≈ 2 cm) from the nearest ray, hiding along a ray the strip from the
// box's near edge d to d·(E − tgt)/(E − h); for targets outside the footprint this is the same set as the exact 3D test.
import test from 'node:test'; import assert from 'node:assert/strict';
const I = await import('../mvp/js/interior/isovist.js');
const O = 1;   // the room sits at (1, 1)–(11, 11) in a 12 × 12 m scene
const wall = (a, b) => ({ a, b, h: 2.7, glass: false });
const scene = (box) => ({ bounds: { w: 12, h: 12 }, walls: [wall([1, 1], [11, 1]), wall([11, 1], [11, 11]), wall([11, 11], [1, 11]), wall([1, 11], [1, 1])], furn: box ? [{ x: O + 5.5, y: O + 5.5, w: 1, d: 1, h: 0.9 }] : [] });
const view = [O + 3, O + 6];
// does the segment p→q cross the box [x0,x1]×[y0,y1]×[0,h]? (slab test on t ∈ [0, 1])
function hits(p, q, B) { let t0 = 0, t1 = 1; for (let k = 0; k < 3; k++) { const d = q[k] - p[k]; if (Math.abs(d) < 1e-12) { if (p[k] < B[0][k] || p[k] > B[1][k]) return false; continue; }
  let a = (B[0][k] - p[k]) / d, b = (B[1][k] - p[k]) / d; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) return false; } return true; }
function reference(eye, tgt, n = 400) {
  const B = [[O + 5.5, O + 5.5, 0], [O + 6.5, O + 6.5, 0.9]], p = [view[0], view[1], eye]; let all = 0, hid = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = O + (i + 0.5) * 10 / n, y = O + (j + 0.5) * 10 / n;
    if (x >= B[0][0] && x <= B[1][0] && y >= B[0][1] && y <= B[1][1]) continue;   // the box's footprint is not floor
    all++; if (hits(p, [x, y, tgt], B)) hid++; }
  return hid / all;
}

test('empty room: no blind spot, the effective floor is the room', () => {
  const { A } = I.run(scene(false), { view, eye: 1.6, tgt: 0 });
  console.log(`empty: blind ${(100 * A.blind).toFixed(3)} %, effective ${A.eff.toFixed(2)} m²`);
  assert.ok(A.blind < 1e-3); assert.ok(Math.abs(A.eff - 100) / 100 < 0.03, `effective ${A.eff}`);
});

for (const [eye, tgt] of [[1.6, 0], [1.0, 0], [1.6, 0.6]]) test(`box 1 × 1 × 0.9 m: eye ${eye} m, target ${tgt} m`, () => {
  const e = reference(eye, tgt), { A } = I.run(scene(true), { view, eye, tgt });
  console.log(`eye ${eye} tgt ${tgt}: reference ${(100 * e).toFixed(3)} %, engine ${(100 * A.blind).toFixed(3)} % (effective ${A.eff.toFixed(2)} m²)`);
  assert.ok(Math.abs(100 * A.blind - 100 * e) <= 0.5, `blind ${100 * A.blind} vs ${100 * e}`);
});
