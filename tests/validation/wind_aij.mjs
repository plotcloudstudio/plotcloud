// Pedestrian-level wind engine (mvp/js/wind-lbm.js, unchanged) against the AIJ benchmark Case A wind-tunnel experiment: an
// isolated 1:1:2 building (b = 0.08 m wide and deep, H = 0.16 m high), measured by split-fibre hot wire at z = 0.01 m (z/b = 0.125)
// in the horizontal plane round the building (Meng & Hibi 1998; AIJ UWE Benchmark Dataset Case A, Zenodo 10.5281/zenodo.15050147,
// CC BY 4.0, file RS-caseA.csv; the same data as the AIJ Guidebook for CFD Predictions of Urban Wind Environment).
//
// Engine: speedRatio(solid, nx, ny, [1, 0]) with its defaults (u0 0.08, tau 0.7, 3.5 x the longer side in steps), as the
// Workspace runs it; the footprint b x b as solid cells; domain 6b upstream of the centre, 16b downstream, 6b each side.
// Two resolutions: b = 10 cells (about the product's: a 15 m building on its 1.5 m grid) and b = 20 cells; both also run
// four times longer, to see whether the default number of steps has settled.
// Experiment: the horizontal mean speed sqrt(U^2 + V^2) at z = 0.01 m over the approach-flow U at the same height (2.935 m/s,
// AF_caseA.csv); duplicate points (two series on y = 0) averaged; the data are on y <= 0 and the engine's field is mirrored
// (the flow is symmetric; the engine's steady field is too).
//
// Criteria, fixed before running:
//   1. the highest speed ratio over the measured points within +-20 % of the experiment's;
//   2. that highest point beside the building (|y| >= b/2 and -b/2 <= x <= b/2), where the experiment's is (corner acceleration);
//   3. mean absolute error of the speed ratio over the measured points <= 0.15.
// Reported, not criteria: correlation, bias, the engine's highest ratio anywhere on the ground, and the wake length on the
// centre line (where U turns positive behind the building, from the leeward face, in b).
// Data: argument 1 (a directory holding RS-caseA.csv and AF_caseA.csv), or $AIJ_CASEA_DIR, or ~/.cache/simusite/aij_caseA,
// downloaded from Zenodo record 15050148 when missing. Not committed.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { speedRatio } from '../../mvp/js/wind-lbm.js';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIR = process.argv[2] || process.env.AIJ_CASEA_DIR || path.join(os.homedir(), '.cache/simusite/aij_caseA');
const FILES = ['RS-caseA.csv', 'AF_caseA.csv'], ZEN = 'https://zenodo.org/records/15050148/files/';
fs.mkdirSync(DIR, { recursive: true });
for (const f of FILES) if (!fs.existsSync(path.join(DIR, f))) execFileSync('curl', ['-sSfL', '-m', '120', '-o', path.join(DIR, f), ZEN + f + '?download=1']);
const csv = (f) => fs.readFileSync(path.join(DIR, f), 'utf8').replace(/^﻿/, '').trim().split(/\r?\n/).slice(1).map((l) => l.split(',').map(Number));
const b = 0.08, Z = 0.01, TOL_MAX = 0.2, TOL_MAE = 0.15;
const Uref = csv('AF_caseA.csv').find((r) => Math.abs(r[0] - Z) < 1e-9)[1];
// measured points at z = 0.01 m, duplicates averaged: { x, y, r, U }
const pm = new Map(); for (const r of csv('RS-caseA.csv')) { if (Math.abs(r[3] - Z) > 1e-9) continue; const k = `${r[1]},${r[2]}`, o = pm.get(k) || { x: r[1], y: r[2], s: 0, u: 0, n: 0 }; o.s += Math.hypot(r[4], r[5]) / Uref; o.u += r[4]; o.n++; pm.set(k, o); }
const pts = [...pm.values()].map((o) => ({ x: o.x, y: o.y, r: o.s / o.n, U: o.u / o.n }));
const side = (p) => Math.abs(p.y) >= b / 2 - 1e-9 && p.x >= -b / 2 - 1e-9 && p.x <= b / 2 + 1e-9;

function run(n, itersMul = 1) {
  const h = b / n, x0 = -6 * b, x1 = 16 * b, y0 = -6 * b, y1 = 6 * b, nx = Math.round((x1 - x0) / h), ny = Math.round((y1 - y0) / h), solid = new Uint8Array(nx * ny);
  const cx = (i) => x0 + (i + 0.5) * h, cy = (j) => y0 + (j + 0.5) * h;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (Math.abs(cx(i)) < b / 2 && Math.abs(cy(j)) < b / 2) solid[j * nx + i] = 1;
  const t0 = Date.now(), iters = Math.round(3.5 * Math.max(nx, ny) * itersMul), r = speedRatio(solid, nx, ny, [1, 0], { iters }), sec = (Date.now() - t0) / 1000;
  const at = (A, x, y) => { const fx = (x - x0) / h - 0.5, fy = (y - y0) / h - 0.5, i = Math.floor(fx), j = Math.floor(fy); let s = 0, w = 0;
    for (const [di, dj] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= nx || jj >= ny) continue; const v = A[jj * nx + ii]; if (!Number.isFinite(v)) continue; const ww = (1 - Math.abs(fx - ii)) * (1 - Math.abs(fy - jj)); s += ww * v; w += ww; }
    return w ? s / w : NaN; };
  const sym = (A, x, y) => (at(A, x, y) + at(A, x, -y)) / 2;   // mirrored: the field's own asymmetry (if any) averaged out
  const e = pts.map((p) => sym(r, p.x, p.y)), o = pts.map((p) => p.r), m = e.length;
  const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length, me = mean(e), mo = mean(o);
  const corr = e.reduce((s, v, k) => s + (v - me) * (o[k] - mo), 0) / Math.sqrt(e.reduce((s, v) => s + (v - me) ** 2, 0) * o.reduce((s, v) => s + (v - mo) ** 2, 0));
  const mae = mean(e.map((v, k) => Math.abs(v - o[k]))), bias = me - mo;
  const ie = e.indexOf(Math.max(...e)), io = o.indexOf(Math.max(...o));
  let gmax = 0, gx = 0, gy = 0; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const v = r[j * nx + i]; if (v > gmax) { gmax = v; gx = cx(i); gy = cy(j); } }
  // wake: on the centre line behind the building, the first x where the streamwise velocity turns positive
  const wake = (f) => { let prev = null; for (let x = b / 2 + 1e-4; x < 16 * b - 2 * h; x += h / 4) { const v = f(x); if (prev && prev[1] < 0 && v >= 0) return prev[0] + (x - prev[0]) * (-prev[1]) / (v - prev[1]); prev = [x, v]; } return null; };
  const we = wake((x) => at(r.vx, x, 0)), cl = pts.filter((p) => Math.abs(p.y) < 1e-9 && p.x > 0).sort((a, c) => a.x - c.x);
  let wo = null; for (let k = 1; k < cl.length; k++) if (cl[k - 1].U < 0 && cl[k].U >= 0) { wo = cl[k - 1].x + (cl[k].x - cl[k - 1].x) * (-cl[k - 1].U) / (cl[k].U - cl[k - 1].U); break; }
  const pMax = Math.abs(e[ie] - o[io]) <= TOL_MAX * o[io], pLoc = side(pts[ie]), pMae = mae <= TOL_MAE;
  const rd = (v, d = 3) => (v == null || !Number.isFinite(v) ? null : +v.toFixed(d));
  return { cells_per_b: n, cell_m: rd(h, 4), grid: [nx, ny], iterations: iters, seconds: rd(sec, 1), reynolds_lattice: rd(0.08 * n / ((0.7 - 0.5) / 3), 0),
    max_speed_ratio: { engine: rd(e[ie]), engine_at: [pts[ie].x, pts[ie].y], experiment: rd(o[io]), experiment_at: [pts[io].x, pts[io].y], error_pct: rd(100 * (e[ie] - o[io]) / o[io], 1), within_20pct: pMax, engine_beside_building: pLoc },
    engine_max_anywhere_on_ground: { ratio: rd(gmax), at: [rd(gx), rd(gy)] },
    points: m, mae: rd(mae), bias: rd(bias), correlation: rd(corr), mae_passed: pMae,
    wake_length_from_leeward_face_b: { engine: we == null ? null : rd((we - b / 2) / b, 2), experiment: wo == null ? null : rd((wo - b / 2) / b, 2) },
    passed: pMax && pLoc && pMae,
    per_point: pts.map((p, k) => ({ x: p.x, y: p.y, experiment: rd(o[k]), engine: rd(e[k]) })) };
}
const runs = [run(10), run(20), run(10, 4), run(20, 4)];
const out = { source: { data: 'AIJ UWE Benchmark Dataset, Case A (112), Zenodo 10.5281/zenodo.15050147 (record 15050148), CC BY 4.0: RS-caseA.csv, AF_caseA.csv', experiment: 'Meng, Y. & Hibi, K. (1998), Turbulent measurements of the flow field around a high-rise building, J. Wind Eng. JAWE 76, 55-64', guidebook: 'https://www.aij.or.jp/jpn/publish/cfdguide/index_e.htm (answers scripted requests with an AWS WAF challenge; the same data were taken from the AIJ-curated Zenodo record)' },
  plane: 'z = 0.01 m (z/b = 0.125), horizontal mean speed sqrt(U^2+V^2) over the approach U at z = 0.01 m = ' + Uref + ' m/s',
  criteria: { max_speed_ratio: '+-20 % of the experiment, and beside the building (|y| >= b/2, |x| <= b/2)', mae: '<= ' + TOL_MAE }, primary: 'b = 10 cells, default steps (as the Workspace)',
  runs: runs.map(({ per_point, ...r }) => r), per_point_primary: runs[0].per_point, passed: runs[0].passed };
fs.writeFileSync(path.join(HERE, 'wind_aij.result.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify({ ...out, per_point_primary: undefined }, null, 1)); process.exit(out.passed ? 0 : 1);
