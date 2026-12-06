// Scale figures (mvp/js/human-figure.js, 2026-12-06): the CC0 Quaternius man and woman, standing and walking, standardised
// (on the ground, adult height, facing +x), without clothing colours, light enough for hundreds in Evacuation.
import test from 'node:test'; import assert from 'node:assert/strict';
import * as T from '../furniture/three.module.min.js';
import { FIG, CLAY, TONE, figureGeometry, figureSet, stepper } from '../mvp/js/human-figure.js';

test('both poses stand on y = 0 at adult height, feet centred, both figures', () => {
  for (const [build, h] of [['a', 1.75], ['b', 1.65]]) { const S = figureSet(T, { build });
    assert.equal(S.walk.length, FIG.frames);
    for (const g of [S.stand, ...S.walk]) { const b = g.boundingBox; assert.ok(Math.abs(b.min.y) < 0.002, 'on the ground ' + b.min.y);
      assert.ok(b.max.y > h - 0.05 && b.max.y < h + 0.12, build + ' height ' + b.max.y);
      assert.ok(Math.abs((b.min.z + b.max.z) / 2) < 0.15, 'centred'); } }
});
test('the walking pose faces +x: its stride is along x', () => {
  const g = figureGeometry(T, { pose: 'walking' }).boundingBox, s = figureGeometry(T).boundingBox;
  assert.ok(g.max.x - g.min.x > s.max.x - s.min.x + 0.15, 'stride along x');
});
test('no clothing colours: CLAY is achromatic; under 2,000 triangles; colour attribute present', () => {
  for (const v of Object.values(CLAY)) { const n = parseInt(v.slice(1), 16), r = n >> 16, g2 = (n >> 8) & 255, b = n & 255; assert.ok(Math.max(r, g2, b) - Math.min(r, g2, b) <= 6 && r > 180, v + ' is a light neutral'); }
  for (const v of Object.values(TONE)) { const n = parseInt(v.slice(1), 16); assert.equal(n >> 16, n & 255, v + ' is grey'); }
  for (const build of ['a', 'b']) { const g = figureGeometry(T, { build }), tris = g.attributes.position.count / 3; assert.ok(tris > 500 && tris < 2000, tris + ' triangles');
    const c = g.attributes.color.array; for (let i = 0; i < c.length; i += 3) assert.ok(Math.abs(c[i] - c[i + 2]) < 0.06, 'grey vertex colour'); }
});
test('the walker faces its way and stands when it stops', () => {
  const st = stepper(); st(0, 0); let r; for (let i = 1; i <= 30; i++) r = st(0, i * 0.05);   // walking towards plan +y
  assert.ok(Math.abs(r.heading - Math.PI / 2) < 0.05, 'heading ' + r.heading); assert.equal(r.frame, 0);
  for (let i = 0; i < 20; i++) r = st(0, 1.5, 1 / 60); assert.equal(r.frame, -1, 'stands still');
  assert.equal(st(10, 10).frame, -1, 'a jump to a new walk is not a step');
});
