// Space syntax (visibility graph analysis) against an exact reference (2026-11-30). The reference joins two nodes when the straight
// segment between them crosses no wall (exact segment intersection), then takes the mean depth, RA, the diamond D-value and
// integration [HH] = 1 / RRA by the definitions of Hillier & Hanson (1984) as used for visibility graphs by Turner et al. (2001,
// https://doi.org/10.1068/b2684). Checks: a convex room (every node sees every other: no node may come out as the least integrated);
// an L-shaped corridor (median integration within 5 % and median connectivity within 2 % of the exact graph on the same nodes);
// the D-value and RA on a small graph worked by hand.
import test from 'node:test';
import assert from 'node:assert/strict';
const SS = await import('../mvp/js/interior/spacesyntax.js');

const wall = (a, b) => ({ a, b, h: 2.7, glass: false });
const poly = (P) => P.map((p) => [p[0] + 1, p[1] + 1]).map((p, i, Q) => wall(p, Q[(i + 1) % Q.length]));   // 1 m clear of the drawing's edge, so the rooms close
const dval = (k) => (k > 2 ? 2 * (k * (Math.log2((k + 2) / 3) - 1) + 1) / ((k - 1) * (k - 2)) : 1);
const cross = (p, q, a, b) => { const o = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]); const d1 = o(a, b, p), d2 = o(a, b, q), d3 = o(p, q, a), d4 = o(p, q, b); return d1 * d2 < -1e-12 && d3 * d4 < -1e-12; };
function exact(pts, walls) {   // connectivity and integration [HH] of the exact visibility graph
  const N = pts.length, adj = Array.from({ length: N }, () => []);
  for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) { const p = [pts[a].x, pts[a].y], q = [pts[b].x, pts[b].y]; if (!walls.some((w) => cross(p, q, w.a, w.b))) { adj[a].push(b); adj[b].push(a); } }
  const integ = new Float64Array(N), full = new Uint8Array(N);
  for (let s = 0; s < N; s++) { const d = new Int32Array(N).fill(-1); d[s] = 0; let cur = [s], tot = 0, cnt = 1;
    while (cur.length) { const nx = []; for (const a of cur) for (const b of adj[a]) if (d[b] < 0) { d[b] = d[a] + 1; tot += d[b]; cnt++; nx.push(b); } cur = nx; }
    const md = tot / (cnt - 1), ra = 2 * (md - 1) / (cnt - 2); if (ra <= 0) full[s] = 1; else integ[s] = 1 / (ra / dval(cnt)); }
  return { conn: adj.map((x) => x.length), integ, full };
}
const median = (v) => { const s = [...v].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

test('the D-value and RA on a graph worked by hand', () => {
  // k = 5 nodes: D = 2(5(log2(7/3) - 1) + 1) / (4 · 3) = 0.35199; a node with mean depth 1.5 has RA = 2(0.5)/3 = 0.3333, so
  // RRA = RA / D = 0.9470 and integration [HH] = 1 / RRA = 1.0560
  const D = dval(5); assert.ok(Math.abs(D - 0.35199) < 1e-4, 'D-value ' + D);
  const ra = 2 * (1.5 - 1) / (5 - 2); assert.ok(Math.abs(1 / (ra / D) - 1.0560) < 1e-3);
});

test('a convex room: every node sees every other, none is drawn as the least integrated', async () => {
  const sc = { bounds: { w: 8, h: 6 }, walls: poly([[0, 0], [6, 0], [6, 4], [0, 4]]), furn: [] };
  const { R } = await SS.run(sc, { level: 'draft', vh: 1.6, glass: true, agents: 0 });
  assert.equal(R.nFull, R.N, 'every node sees every node');
  const lo = Math.min(...R.integ), hi = Math.max(...R.integ); assert.ok(lo > 0 && lo === hi, `all drawn alike and not as 0: ${lo}…${hi}`);
  assert.ok(Number.isNaN(SS.median(R.integ, R.full)), 'no finite integration to take a median of');
});

test('an L-shaped corridor: median integration and connectivity against the exact graph on the same nodes', async () => {
  const L = [[0, 0], [12, 0], [12, 2], [2, 2], [2, 10], [0, 10]];
  const sc = { bounds: { w: 14, h: 12 }, walls: poly(L), furn: [] };
  for (const level of ['draft', 'standard']) {
    const { R } = await SS.run(sc, { level, vh: 1.6, glass: true, agents: 0 });
    const X = exact(R.pts, sc.walls), fin = (v, f) => Array.from(v).filter((_, k) => !f[k]);
    const mE = median(fin(X.integ, X.full)), mS = SS.median(R.integ, R.full), cE = median(X.conn), cS = median(R.conn);
    assert.ok(Math.abs(mS - mE) / mE < 0.05, `${level}: median integration ${mS.toFixed(3)} vs exact ${mE.toFixed(3)}`);
    assert.ok(Math.abs(cS - cE) / cE < 0.02, `${level}: median connectivity ${cS} vs exact ${cE}`);
    // the nodes that see everything: drawn at the top of the scale, never at 0
    for (let k = 0; k < R.N; k++) if (R.full[k]) assert.ok(R.integ[k] >= Math.max(...fin(R.integ, R.full)) - 1e-9);
    console.log(`  ${level}: ${R.N} nodes every ${R.spacing} m; median integration ${mS.toFixed(3)} (exact ${mE.toFixed(3)}); median connectivity ${cS} (exact ${cE}); ${R.nFull} see every node (exact ${X.full.reduce((a, b) => a + b, 0)})`);
  }
});
