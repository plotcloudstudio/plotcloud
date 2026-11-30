// Sky view reference case (30 November 2026): an urban canyon — two parallel blocks of height H facing each other across a street of
// width W, length 40 W — evaluated at the street's centre line, half-way along, with the Workspace Sky view method and with the
// environment module's hemisphere rays (mvp/js/environment/analysis.js hemisphere/skyAt/geometry).
//
// What the Workspace sky view computes (mvp/js/workspace-chrome.js, id 'skyview'): Ladybug's View Percent "Sky View": the dome patches
// of mvp/js/environment/lb-dome.js (ladybug-core view_sphere.dome_patches + dome_patch_weights, weights k normalised so Σk = N), and
// the ground value is Σ_clear 2·z·k·100/N, z = cos(angle to the zenith). Since k = N·ΔΩ/(2π), this is (1/π)·Σ cosθ·ΔΩ: the
// cosine-weighted sky view factor (Oke 1988 / Johnson & Watson 1984), not the uniform solid-angle share ("sky exposure"). The ground
// point is 0.1 m above the ground (Ladybug's offset), done here as in the Workspace's sunGrid loop with its own rayDir / prismOf /
// rayEnter taken from emb/modeler.html as text.
//
// Analytic references for an infinitely long canyon, point on the centre line at height z0, a = 2(H − z0)/W, azimuth φ measured from
// the canyon axis: a direction at elevation e is blocked when tan e < a·|sin φ|, so sin e0(φ) = a|sin φ| / √(1 + a² sin² φ).
//   cosine-weighted:  ψ = (1/π)∫∫ sin e cos e de dφ = (1/2π)∫ dφ / (1 + a² sin² φ) = 1/√(1 + a²) = cos(atan(2H/W))   (Oke 1988)
//   solid-angle share: (1/2π)∫ (1 − sin e0) dφ = 1 − (2/π)·∫_0^{π/2} a sin φ /√(1 + a² sin² φ) dφ = 1 − (2/π)·atan(a)
// For H/W = 1 at ground level these are 0.4472 and 0.2952; at the 0.1 m offset (a = 1.98) 0.4508 and 0.2977. The finite length
// (40 W) is accounted for by integrating the exact blocking condition (wall faces of finite length) numerically on a fine (φ, e) grid.
//
// RESULT (documented, tolerance NOT widened): the Workspace value is Ladybug's own discretisation and misses the analytic factor by
// more than 1 point, for two reasons. (1) Each patch is clear or blocked by its centre ray only, so the wall edge is sampled coarsely:
// even Ladybug's resolution 1 (145 patches, open ground 99.99 %) reads 46.7 % here. (2) In ladybug-core 0.45.0's resolution-3 dome
// (used unchanged) the weights and the patch vectors disagree above ~50°: the weights are the exact solid angles of 4° altitude bands,
// but the vectors sit up to ~2.8° higher (e.g. the 36 patches whose weights sum to the 60–64° band have their centre at 64.8°), so
// the sky is over-weighted: open ground reads 103.34 % (the Workspace method text states this). At the canyon centre the raw value
// is 49.5 % against 45.1 % (Oke), 47.9 % after dividing by the open-ground value. This is not changed in the engine because the
// Workspace deliberately reproduces LB View Percent; the analytic comparisons are kept as `todo` tests so they report without
// failing the suite. The environment module's 384 hemisphere rays have exact cosine weights per band (midpoint rule on z) but only
// 16 × 24 directions: its solid-angle share is within 1 point, its cosine-weighted value about 1.5 points high (sampling).
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const { LB_DOME } = await import('../mvp/js/environment/lb-dome.js');
const E = await import('../mvp/js/environment/analysis.js');
const html = fs.readFileSync(new URL('../emb/modeler.html', import.meta.url), 'utf8'), s0 = html.indexOf('function rayDir(d, nb)'), s1 = html.indexOf('// the ground looked at', s0);
const { rayDir, prismOf, rayEnter } = Function(html.slice(s0, s1) + '\nreturn { rayDir, prismOf, rayEnter };')();

const W = 10, H = 10, L = 40 * W, z0 = 0.1, D = 10;   // street width, block height, length, ground offset, block depth
const blocks = [[[-W / 2 - D, -L / 2], [-W / 2, -L / 2], [-W / 2, L / 2], [-W / 2 - D, L / 2]], [[W / 2, -L / 2], [W / 2 + D, -L / 2], [W / 2 + D, L / 2], [W / 2, L / 2]]];
const a = 2 * (H - z0) / W, okeInf = 1 / Math.sqrt(1 + a * a), expInf = 1 - (2 / Math.PI) * Math.atan(a);
// the finite canyon by direct integration: is the direction (φ from +x, elevation e) blocked by a wall face of length L?
function finite(n = 4000) { let cosw = 0, solid = 0; const dphi = 2 * Math.PI / n, ne = n / 2, de = Math.PI / 2 / ne;
  for (let i = 0; i < n; i++) { const p = (i + 0.5) * dphi, cx = Math.abs(Math.cos(p)), sy = Math.sin(p); const s = cx > 1e-12 ? (W / 2) / cx : Infinity, y = s * sy, tanTop = Math.abs(y) <= L / 2 ? (H - z0) / s : 0;
    for (let j = 0; j < ne; j++) { const e = (j + 0.5) * de; if (Math.tan(e) < tanTop) continue; cosw += Math.sin(e) * Math.cos(e) * de * dphi / Math.PI; solid += Math.cos(e) * de * dphi / (2 * Math.PI); } }
  return { oke: cosw, exposure: solid }; }
// the Workspace sunGrid loop for one ground point, with the sky-view weights
function workspaceSky(res) {
  const dome = LB_DOME[res], N = dome.length, dirs = dome.map(([x, y, z, k]) => ({ vec: [x, y, z], w: 2 * z * k * 100 / N })).filter((d) => d.vec[2] > 0 && d.w > 0).map((d) => rayDir(d, 0));
  const pr = blocks.map((o) => prismOf(o, H)), q = [0, 0]; let sum = 0, open = 0;
  for (const d of dirs) { open += d.w; let shade = false;
    for (const P of pr) { if (P.h <= z0) continue; const din = rayEnter(q, d.v, P.outer); if (din < Infinity && z0 + din * d.t < P.h) { shade = true; break; } }
    if (!shade) sum += d.w; }
  return { value: sum, open };
}

test('canyon H/W = 1: analytic factors', () => {
  const F = finite(); console.log(`infinite: Oke ${okeInf.toFixed(4)}, solid-angle share ${expInf.toFixed(4)}; finite 40W: Oke ${F.oke.toFixed(4)}, share ${F.exposure.toFixed(4)}`);
  assert.ok(Math.abs(1 / Math.sqrt(1 + 4) - 0.4472) < 1e-4, 'cos(atan 2) = 0.4472 for H/W = 1 at ground level');
  assert.ok(Math.abs(F.oke - okeInf) < 0.002 && Math.abs(F.exposure - expInf) < 0.002, 'the numerical integration reproduces the closed forms');
});

const TODO_LB = 'documented: Ladybug resolution-3 patch vectors sit above their weight bands (open ground 103.34 %); see the header';
test('Workspace sky view: the method is the cosine-weighted factor on Ladybug patches (definition checks)', () => {
  for (const res of [1, 2, 3]) { const d = LB_DOME[res], N = d.length; assert.ok(Math.abs(d.reduce((s, p) => s + p[3], 0) - N) < 1e-6, 'weights are solid-angle shares: Σk = N');
    const q = workspaceSky(res); console.log(`resolution ${res} (${N} patches): canyon raw ${q.value.toFixed(2)} %, open ground ${q.open.toFixed(2)} %, normalised ${(100 * q.value / q.open).toFixed(2)} %`); }
  assert.ok(Math.abs(workspaceSky(3).open - 103.34) < 0.01, 'Ladybug resolution 3 open ground, as the Workspace method text states');
});
test('Workspace sky view at the canyon centre vs Oke analytic, 1 point', { todo: TODO_LB }, () => {
  const F = finite(), r = workspaceSky(3), norm = 100 * r.value / r.open;
  console.log(`workspace raw ${r.value.toFixed(2)} % (open ground ${r.open.toFixed(2)} %), normalised ${norm.toFixed(2)} %; analytic (finite) ${(100 * F.oke).toFixed(2)} %`);
  assert.ok(Math.abs(r.value - 100 * F.oke) <= 1, `raw sky view ${r.value} vs ${100 * F.oke}`);
});
test('Workspace sky view normalised by its own open-ground value vs Oke analytic, 1 point', { todo: TODO_LB }, () => {
  const F = finite(), r = workspaceSky(3), norm = 100 * r.value / r.open;
  assert.ok(Math.abs(norm - 100 * F.oke) <= 1, `normalised sky view ${norm} vs ${100 * F.oke}`);
});

const envSky = () => { const tri = (p) => p.flat();
  const wall = (x) => ({ key: 'w' + x, positions: [...tri([[x, -L / 2, 0], [x, L / 2, 0], [x, L / 2, H]]), ...tri([[x, -L / 2, 0], [x, L / 2, H], [x, -L / 2, H]])] });
  return E.skyAt(E.geometry([wall(-W / 2), wall(W / 2)]), [0, 0, z0], E.hemisphere(384)); };
test('environment module skyAt (384 rays): exposure is the solid-angle share, within 1 point', () => {
  const F = finite(), r = envSky();
  console.log(`skyAt 384: svf ${r.svf.toFixed(4)} (Oke ${F.oke.toFixed(4)}), exposure ${r.exposure.toFixed(4)} (share ${F.exposure.toFixed(4)})`);
  assert.ok(Math.abs(100 * r.exposure - 100 * F.exposure) <= 1, `exposure ${r.exposure} vs ${F.exposure}`);
});
test('environment module skyAt (384 rays): svf is the cosine-weighted factor, within 1 point', { todo: 'documented: 16 × 24 directions sample the wall edge coarsely (≈ 1.5 points high here)' }, () => {
  const F = finite(), r = envSky();
  assert.ok(Math.abs(100 * r.svf - 100 * F.oke) <= 1, `svf ${r.svf} vs ${F.oke}`);
});
