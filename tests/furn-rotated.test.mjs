// Furniture turned off the axes (2026-11-30). Plan Studio sends each piece as the box round it plus its true outline; the plan
// studies use the outline for a turned piece. Checks: (1) a 2 × 0.6 m sofa turned 45°: the floor an isovist reports hidden from a
// 1.6 m eye agrees within 0.5 points with an exact reference (each floor point tested by the 3D sight line against the turned
// sofa, 400 × 400 points), and the box round it (the old behaviour) is far off; (2) a piece on the axes gives the same result
// with or without the outline (nothing changes for it); (3) the cells the turned sofa fills add up to its 1.2 m² within a cell
// round its edge; (4) a piece moved to a new place (same number of pieces) is analysed where it now is: the studies kept the
// scene they had when only the counts were the same.
import test from 'node:test';
import assert from 'node:assert/strict';
const I = await import('../mvp/js/interior/isovist.js');
const SS = await import('../mvp/js/interior/spacesyntax.js');
const FS = await import('../mvp/js/interior/furn-shape.js');

const wall = (a, b) => ({ a, b, h: 2.7, glass: false }), P = [[1, 1], [11, 1], [11, 11], [1, 11]], walls = P.map((p, i) => wall(p, P[(i + 1) % 4]));
function piece(cx, cy, w, d, h, rot) {   // as Plan Studio sends it: the box round the outline, the outline and the angle
  const c = Math.cos(rot), s = Math.sin(rot), poly = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([u, v]) => [cx + u * c - v * s, cy + u * s + v * c]);
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), d: Math.max(...ys) - Math.min(...ys), h, rot, poly };
}
// exact: is the floor point (x, y, 0) hidden from the eye (ex, ey, E) by the sofa (centre, size, height, angle)?
function hidden(ex, ey, E, x, y, S) {
  const c = Math.cos(-S.rot), s = Math.sin(-S.rot), loc = (px, py) => [(px - S.cx) * c - (py - S.cy) * s, (px - S.cx) * s + (py - S.cy) * c];
  const [ax, ay] = loc(ex, ey), [bx, by] = loc(x, y), d = [bx - ax, by - ay, 0 - E], o = [ax, ay, E], lo = [-S.w / 2, -S.d / 2, 0], hi = [S.w / 2, S.d / 2, S.h];
  let t0 = 0, t1 = 1; for (let k = 0; k < 3; k++) { if (Math.abs(d[k]) < 1e-12) { if (o[k] < lo[k] || o[k] > hi[k]) return false; continue; } let a = (lo[k] - o[k]) / d[k], b = (hi[k] - o[k]) / d[k]; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) return false; }
  return t1 > 1e-9 && t0 < 1 - 1e-9;
}

test('a sofa turned 45°: the isovist blind share agrees with the exact reference; the box round it does not', () => {
  const S = { cx: 6.5, cy: 6, w: 2, d: 0.6, h: 0.9, rot: Math.PI / 4 }, view = [3.5, 6.5], E = 1.6, f = piece(S.cx, S.cy, S.w, S.d, S.h, S.rot);
  const run = (furn) => { const r = I.run({ bounds: { w: 12, h: 12 }, walls, furn }, { view, eye: E, tgt: 0 }); return r.A.blind * 100; };
  const n = 400, step = 10 / n; let hid = 0, tot = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = 1 + (i + 0.5) * step, y = 1 + (j + 0.5) * step; if (FS.furnInside(f, x, y)) continue; tot++; if (hidden(view[0], view[1], E, x, y, S)) hid++; }
  const exact = hid / tot * 100, now = run([f]), box = run([{ x: f.x, y: f.y, w: f.w, d: f.d, h: f.h }]);
  console.log(`  blind share: exact ${exact.toFixed(2)} %, with the outline ${now.toFixed(2)} %, with the box round it ${box.toFixed(2)} %`);
  assert.ok(Math.abs(now - exact) < 0.5, `outline ${now.toFixed(2)} vs exact ${exact.toFixed(2)}`);
  assert.ok(box - exact > 2, 'the box round it hides far more: ' + box.toFixed(2));
});

test('a piece on the axes: the same result with or without its outline', () => {
  const f = piece(6, 6, 1.2, 0.8, 0.9, 0), g = { x: f.x, y: f.y, w: f.w, d: f.d, h: f.h };
  const a = I.run({ bounds: { w: 12, h: 12 }, walls, furn: [f] }, { view: [3, 7], eye: 1.6, tgt: 0 }).A, b = I.run({ bounds: { w: 12, h: 12 }, walls, furn: [g] }, { view: [3, 7], eye: 1.6, tgt: 0 }).A;
  assert.equal(a.blind, b.blind); assert.equal(a.eff, b.eff);
  const h = piece(6, 6, 1.2, 0.8, 0.9, Math.PI / 2); assert.equal(FS.turned(h), false, 'a quarter turn is still on the axes');
});

test('the cells a turned sofa fills add up to its own floor, not the box round it', () => {
  const c = 0.05, f = piece(5, 5, 2, 0.6, 0.9, Math.PI / 4); let n = 0; FS.furnCells(f, c, 200, 200, () => n++);
  const area = n * c * c, edge = 2 * (2 + 0.6) * c;   // within one cell all round its edge
  console.log(`  filled ${area.toFixed(2)} m² (the sofa 1.20 m², the box round it ${(f.w * f.d).toFixed(2)} m²)`);
  assert.ok(Math.abs(area - 1.2) <= edge, `filled ${area.toFixed(3)} m²`);
});

test('a piece moved with the same number of pieces is analysed where it now is', async () => {
  const run = async (fx) => { const { R } = await SS.run({ bounds: { w: 12, h: 12 }, walls, furn: [{ x: fx, y: 3, w: 1, d: 4, h: 2 }] }, { level: 'draft', vh: 1.6, agents: 0 }); return [R.N, SS.median(R.integ, R.full)]; };
  const a = await run(3), b = await run(7);
  assert.notDeepEqual(a, b, 'moving the piece changes the result');
  const c = await run(3); assert.deepEqual(c, a, 'and moving it back gives the first result again');
});
