// Scale figures (mvp/js/human-figure.js, 2026-12-06): every pose stands on the ground at adult height, the legs and arms swing
// in turn through a step, a figure stays light enough for hundreds in Evacuation, and the walker turns to face where it goes.
import test from 'node:test'; import assert from 'node:assert/strict';
import * as T from '../furniture/three.module.min.js';
import { FIG, CLAY, TONE, poseAt, figureGeometry, figureSet, stepper } from '../mvp/js/human-figure.js';

test('every pose stands on y = 0 and is about 1.74 m tall, both builds', () => {
  for (const build of ['a', 'b']) { const S = figureSet(T, { build, colors: CLAY });
    for (const g of [S.stand, ...S.walk]) { g.computeBoundingBox(); const b = g.boundingBox; assert.ok(Math.abs(b.min.y) < 1e-6, 'on the ground'); assert.ok(b.max.y > 1.66 && b.max.y < 1.8, 'height ' + b.max.y);
      assert.ok(b.max.z - b.min.z > 0.4 && b.max.z - b.min.z < 0.62, 'shoulder width ' + (b.max.z - b.min.z)); }
    assert.equal(S.walk.length, FIG.frames); }
});
test('a step: the legs swing in opposite directions, arms against the legs; the swing knee bends; the stand is still', () => {
  const q = poseAt(0.25); assert.ok(q.L.hip > 15 && q.R.hip < -15); assert.ok(q.L.sh < 0 && q.R.sh > 0);
  const s = poseAt(0); assert.ok(s.L.knee > 30, 'swing knee ' + s.L.knee); assert.ok(s.R.knee < 15, 'stance knee ' + s.R.knee);
  const st = poseAt(null); assert.equal(st.L.hip, 0); assert.equal(st.R.hip, 0);
  // the feet move apart and back across the cycle (stride about 0.6–0.9 m between the feet at its widest)
  let wide = 0; for (let i = 0; i < FIG.frames; i++) { const g = figureGeometry(T, { phase: i / FIG.frames }); g.computeBoundingBox(); wide = Math.max(wide, g.boundingBox.max.x - g.boundingBox.min.x); }
  assert.ok(wide > 0.6 && wide < 1.1, 'step length ' + wide);
});
test('no clothing colours: CLAY is achromatic; light: under 2,000 triangles per figure, colour attribute present, TONE keeps a material colour', () => {
  for (const v of Object.values(CLAY)) { const n = parseInt(v.slice(1), 16), r = n >> 16, g2 = (n >> 8) & 255, b = n & 255; assert.ok(Math.max(r, g2, b) - Math.min(r, g2, b) <= 6 && r > 180, v + ' is a light neutral'); }
  const g = figureGeometry(T, { colors: TONE }), tris = g.attributes.position.count / 3; assert.ok(tris < 2000, tris + ' triangles'); assert.ok(tris > 500);
  assert.ok(g.attributes.color && g.attributes.normal); const c = g.attributes.color.array; assert.ok(Math.max(...c) <= 1 && Math.max(...c) > 0.85);
});
test('the walker faces its way and stands when it stops', () => {
  const st = stepper(); st(0, 0); let r; for (let i = 1; i <= 30; i++) r = st(0, i * 0.05);   // walking towards plan +y
  assert.ok(Math.abs(r.heading - Math.PI / 2) < 0.05, 'heading ' + r.heading); assert.ok(r.frame >= 0);
  for (let i = 0; i < 20; i++) r = st(0, 1.5, 1 / 60); assert.equal(r.frame, -1, 'stands still');
  assert.equal(st(10, 10).frame, -1, 'a jump to a new walk is not a step');
});
