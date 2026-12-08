// Trees (furniture/tree-data.js from tools/build-trees.mjs, 2026-12-08): the CC0 Quaternius trees in the app's standard — on the
// ground, trunk at the origin, light enough to place many, both forms usable from the Tree component, an outline for the plan.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { TREE_DATA } from '../furniture/tree-data.js';
import { MODELS, defaults, buildModel, bounds } from '../furniture/models.js';
const dec = (s, A) => new A(Uint8Array.from(Buffer.from(s, 'base64')).buffer);
const tree = MODELS.find((m) => m.id === 'tree');

test('each tree: on the ground, trunk at the origin, adult-tree size, under 13,000 triangles', () => {
  assert.deepEqual(Object.keys(TREE_DATA), ['round', 'spreading']);
  for (const [k, t] of Object.entries(TREE_DATA)) {
    const bv = dec(t.bark.v, Int16Array), bi = dec(t.bark.i, Uint16Array), lq = dec(t.leaves.q, Int16Array);
    assert.equal(bi.length % 3, 0); assert.equal(lq.length % 12, 0, k + ': four corners per leaf');
    assert.ok(Math.max(...bi) < bv.length / 3, k + ': indices in range');
    const tris = bi.length / 3 + (lq.length / 12) * 4; assert.ok(tris > 5000 && tris < 13000, k + ' ' + tris + ' triangles');
    let zMin = Infinity; for (let i = 2; i < bv.length; i += 3) zMin = Math.min(zMin, bv[i]); assert.equal(zMin, 0, k + ' on the ground');
    const b = t.box; assert.ok(b[5] > 6000 && b[5] < 8000, k + ' height ' + b[5]); assert.ok(b[3] - b[0] > 3000 && b[4] - b[1] > 3000, k + ' crown');
    // the trunk at the origin: the bark up to 0.3 m (above the roots, which lie flat at 0) is centred within 0.1 m
    let x = 0, y = 0, n = 0; for (let i = 0; i < bv.length; i += 3) if (bv[i + 2] > 0 && bv[i + 2] < 300) { x += bv[i]; y += bv[i + 1]; n++; }
    assert.ok(Math.hypot(x / n, y / n) < 100, k + ' trunk at the origin');
    assert.ok(t.outline.length >= 8 && t.outline.length <= 26, k + ' plan outline');
  }
});

test('the Tree component: both forms, crown and height as asked, small saved parts, an outline in plan', () => {
  const def = defaults(tree); assert.equal(def.form, 'round');
  const fp = {};
  for (const form of ['round', 'spreading']) for (const [crown, H] of [[2000, 3000], [4000, 5500], [6000, 8000]]) {
    const r = buildModel(tree, { ...def, form, crown, H });
    assert.equal(r.parts.length, 2); assert.ok(r.parts.every((p) => p.kind === 'mesh' && p.asset === `tree-${form}-${p.name === 'Leaves' ? 'leaves' : 'bark'}`));
    const b = bounds(r.parts); assert.ok(Math.abs(b[3] - b[0] - crown) <= 1 && Math.abs(b[4] - b[1] - crown) <= 1 && Math.abs(b[5] - b[2] - H) <= 1, form + ' size');
    assert.ok(JSON.stringify(r.parts).length < 2000, 'a part names its mesh; the data is not saved with the project');
    assert.ok(r.parts.find((p) => p.name === 'Leaves').outline.length >= 8);
    fp[form] = JSON.stringify(r.parts);
  }
  assert.notEqual(fp.round, fp.spreading);
  // an older saved tree, without a form, is the round crown
  const { form, ...old } = def; void form; assert.deepEqual(buildModel(tree, old).parts.map((p) => p.asset), ['tree-round-bark', 'tree-round-leaves']);
});

test('the sources are CC0 and named', () => {
  assert.match(fs.readFileSync(new URL('../assets/trees/quaternius/License.txt', import.meta.url), 'utf8'), /CC0 1\.0 Universal/);
  for (const t of Object.values(TREE_DATA)) assert.ok(fs.existsSync(new URL(`../assets/trees/quaternius/${t.source}.gltf`, import.meta.url)));
});
