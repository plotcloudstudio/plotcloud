// Camera range reference (30 November 2026): the DORI distance of each camera type in Camera coverage (mvp/js/interior/cameras.js),
// computed here independently. IEC 62676-4:2014 (Video surveillance systems for use in security applications — Part 4: Application
// guidelines), Annex on DORI: Detect 25 px/m, Observe 62.5 px/m, Recognise 125 px/m, Identify 250 px/m across the scene.
// For a rectilinear lens of horizontal field of view fov and P horizontal pixels, the scene width at slant distance s is
// 2·s·tan(fov/2), so the pixel density is P / (2 s tan(fov/2)) and the level is reached up to s = P / (2·tan(fov/2)·PPM).
// The engine reports the horizontal (plan) distance at the watched height: r = √(s² − (camh − tgt)²).
// Fisheye (fov 360°): the engine's own definition is that the sensor's pixels spread over 180° of view, i.e. an equidistant lens with
// P pixels across π radians, so the density at slant s is P / (π s) and s = P / (π·PPM). This is a definitional choice of the engine,
// not part of IEC 62676-4 (which gives densities, not lens models); the test documents it.
import test from 'node:test'; import assert from 'node:assert/strict';
const C = await import('../mvp/js/interior/cameras.js');
const PPM = { detect: 25, observe: 62.5, recognise: 125, identify: 250 };   // IEC 62676-4:2014
const SPEC = { dome: { fov: 100, px: 2560 }, bullet: { fov: 85, px: 2560 }, fish: { fov: 360, px: 2560 } };   // the engine's catalogue entries (TYPES)
const room = () => { const w = (a, b) => ({ a, b, h: 2.7, glass: false }); return { bounds: { w: 10, h: 8 }, walls: [w([1, 1], [9, 1]), w([9, 1], [9, 7]), w([9, 7], [1, 7]), w([1, 7], [1, 1])], furn: [] }; };
const expected = (k, level, camh, tgt) => { const T = SPEC[k], ppm = PPM[level], s = T.fov >= 360 ? T.px / (Math.PI * ppm) : T.px / (2 * Math.tan(T.fov / 2 * Math.PI / 180) * ppm), dz = camh - tgt; return s > dz ? Math.sqrt(s * s - dz * dz) : 0; };

test('the catalogue matches the specs used here and the IEC 62676-4 densities', () => {
  for (const [k, v] of Object.entries(PPM)) assert.equal(C.LEVELS[k].ppm, v, k);
  for (const T of C.TYPES) { assert.equal(T.fov, SPEC[T.k].fov, T.k); assert.equal(T.px, SPEC[T.k].px, T.k); }
});

test('Dome at Recognise, camera 2.7 m, watched height 1.0 m: about 8.42 m', async () => {
  const r = await C.run(room(), { camh: 2.7, tgt: 1.0, level: 'recognise', types: { dome: true }, mode: 'budget', n: 1 });
  const e = expected('dome', 'recognise', 2.7, 1.0); console.log(`dome recognise: expected ${e.toFixed(4)} m, engine ${r.cams[0].range.toFixed(4)} m`);
  assert.ok(Math.abs(e - 8.42) < 0.01, 'the hand value'); assert.ok(Math.abs(r.cams[0].range - e) <= 0.01, `${r.cams[0].range} vs ${e}`);
});

test('every type and level, two mounting cases', async () => {
  for (const [camh, tgt] of [[2.7, 1.0], [3.5, 1.6]]) for (const level of Object.keys(PPM)) for (const k of Object.keys(SPEC)) {
    const r = await C.run(room(), { camh, tgt, level, types: { [k]: true }, mode: 'budget', n: 1 }), e = expected(k, level, camh, tgt);
    assert.ok(Math.abs(r.cams[0].range - e) <= 0.01, `${k} ${level} ${camh}/${tgt}: engine ${r.cams[0].range} vs ${e}`);
    if (camh === 2.7) console.log(`${k} ${level} (2.7/1.0): expected ${e.toFixed(3)} m, engine ${r.cams[0].range.toFixed(3)} m`);
  }
});
