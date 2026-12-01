// Solar envelope reference (30 November 2026): the Workspace solar envelope (the modeler's solarEnvelope(dirs, { cap }) API, as
// mvp/js/workspace-chrome.js calls it) for ONE sun direction of known altitude from due south, on the hospital example's site and its
// surrounding buildings, against plain geometry worked out here.
// Definition (Knowles 1981, solar rights envelope; the engine's method text): the tallest a building may be at a ground point without its
// shadow reaching a protected (surrounding) building at the given sun position. A sun at altitude α throws a shadow of horizontal length
// h / tan α, away from the sun; so at a point whose horizontal distance to the nearest protected building, measured along the shadow
// direction, is d, the limit is h = d · tan α (heights above the ground, the receiver protected from its base at ground level; capped).
// Shadow direction: the sun at compass azimuth 180° (due south) casts shadows towards bearing 0° (north). In the plan, +Y points to the
// bearing given by the model's north angle (STC.bearing: bearing = atan2(x, y) + north), so the shadow direction in the plan is
// (sin(0° − north), cos(0° − north)). The distance d is found here by intersecting that ray with each surrounding building's outline.
// Tolerance 0.1 m.
const { chromium } = require('playwright'), assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let fail = 0;
  try {
    const p = await b.newPage({ viewport: { width: 1600, height: 960 } }), base = process.env.TEST_BASE || 'http://127.0.0.1:8765', errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(base + '/mvp/'); await p.waitForFunction(() => document.querySelector('#app h1'));
    await p.evaluate(async () => { localStorage.clear(); localStorage.setItem('pc-mvp-ws2', JSON.stringify({ ws3: 1, view: 'plan' })); const S = await import('./js/store.js'); S.reset(); S.account().user = { name: 'QA', email: 'qa@x.test' }; S.save(); });
    const id = await p.evaluate(async () => (await import('./js/hospital-example.js')).openHospital().id); await p.goto(base + '/mvp/#/workspace/' + id);
    await p.waitForFunction(() => window.__ws2?.inst.persp.ready, null, { timeout: 400000 });
    const ALT = 30, CAP = 100;
    const R = await p.evaluate(([alt, cap]) => { const I = window.__ws2.inst.persp, M = JSON.parse(String(I.ws.model())), north = M.north || 0;
      const ctx = I.win.__SITEC.contextMasses(M.site, north).filter((m) => m.outer && m.outer.length > 2).map((m) => m.outer);
      const g = I.ws.solarEnvelope([{ az: 180, alt }], { cap }); return { north, ctx, X0: g.X0, Y0: g.Y0, cell: g.cell, nx: g.nx, ny: g.ny, H: Array.from(g.H, (v) => (Number.isFinite(v) ? v : null)), context: g.context }; }, [ALT, CAP]);
    assert(R.ctx.length > 0 && R.context === R.ctx.length, 'surrounding buildings to protect: ' + R.ctx.length);
    const a = (0 - R.north) * Math.PI / 180, v = [Math.sin(a), Math.cos(a)], t = Math.tan(ALT * Math.PI / 180);
    const inside = (q, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > q[1]) !== (yj > q[1]) && q[0] < (xj - xi) * (q[1] - yi) / (yj - yi) + xi) c = !c; } return c; };
    // the distance along v from q to the outline P (segment–ray intersection, solved by Cramer's rule)
    const hit = (q, P) => { let best = Infinity; for (let i = 0; i < P.length; i++) { const A = P[i], B = P[(i + 1) % P.length], ex = B[0] - A[0], ey = B[1] - A[1], det = -v[0] * ey + v[1] * ex; if (Math.abs(det) < 1e-12) continue;
      const rx = A[0] - q[0], ry = A[1] - q[1], s = (-rx * ey + ry * ex) / det, u = (v[0] * ry - v[1] * rx) / det; if (s > 0 && u >= 0 && u <= 1) best = Math.min(best, s); } return best; };
    let n = 0, worst = 0, limited = 0;
    for (let j = 0; j < R.ny; j++) for (let i = 0; i < R.nx; i++) { const q = [R.X0 + (i + 0.5) * R.cell, R.Y0 + (j + 0.5) * R.cell], h = R.H[j * R.nx + i];
      if (R.ctx.some((P) => inside(q, P))) { assert.equal(h, null, 'no envelope on a surrounding building'); continue; }
      const d = Math.min(...R.ctx.map((P) => hit(q, P))), e = Math.min(CAP, d * t); assert(h !== null, 'a ground cell has a height');
      n++; if (e < CAP) limited++; worst = Math.max(worst, Math.abs(h - e)); if (Math.abs(h - e) > 0.1) { fail++; if (fail < 5) console.log(`cell ${q.map((x) => x.toFixed(2))}: engine ${h}, expected ${e}`); } }
    // one named point: 10 m south of the middle of the south face of the first surrounding building with a clear run of 10 m south of it
    let ref = null; for (const P of R.ctx) { const mid = P.reduce((s, q) => [s[0] + q[0] / P.length, s[1] + q[1] / P.length], [0, 0]);
      const far = [mid[0] - v[0] * 1000, mid[1] - v[1] * 1000], dd = hit(far, P); if (!Number.isFinite(dd)) continue; const face = [far[0] + v[0] * dd, far[1] + v[1] * dd], q = [face[0] - v[0] * 10, face[1] - v[1] * 10];
      if (R.ctx.some((Q) => Q !== P && hit(q, Q) < 10 + 1e-6)) continue; const ii = Math.floor((q[0] - R.X0) / R.cell), jj = Math.floor((q[1] - R.Y0) / R.cell); if (ii < 0 || jj < 0 || ii >= R.nx || jj >= R.ny) continue;
      const c = [R.X0 + (ii + 0.5) * R.cell, R.Y0 + (jj + 0.5) * R.cell], dc = Math.min(...R.ctx.map((Q) => hit(c, Q))); ref = { q, c, dc, h: R.H[jj * R.nx + ii], e: Math.min(CAP, dc * t) }; break; }
    if (ref) console.log(`reference point about 10 m south of a surrounding building's south face: cell centre at d = ${ref.dc.toFixed(3)} m, expected d·tan 30° = ${ref.e.toFixed(3)} m, engine ${ref.h.toFixed(3)} m`);
    console.log(`${n} ground cells (${R.cell.toFixed(2)} m), ${limited} limited below the ${CAP} m cap; largest difference ${worst.toFixed(4)} m (tolerance 0.1 m); north ${R.north}°; ${R.ctx.length} surrounding buildings`);
    assert(limited > 0, 'some cells are limited by the sun');
    assert.equal(fail, 0, fail + ' cells off by more than 0.1 m');
    assert(ref && Math.abs(ref.h - ref.e) <= 0.1, 'reference point');
    assert.deepEqual(errs, [], 'page errors: ' + errs.join(' | '));
    console.log('PASS solar envelope = d · tan(altitude) for a sun due south at 30°');
  } catch (e) { console.error(e); process.exitCode = 1; } finally { await b.close(); }
})();
