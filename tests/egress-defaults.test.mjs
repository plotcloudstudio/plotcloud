// Fire evacuation defaults (2026-11-30). The Workspace runs on a 0.25 m grid at every quality (on the 0.5 m grid a 1.8 m clear
// corridor kept only 1.0 m walkable and the hospital example's P90 came out 4 % longer; the 0.25 m grid was no slower there,
// 11.0 s against 13.7 s for 50 runs), with 50 runs when none is chosen; the P90 is checked for settling (the first half of the
// runs against all of them, within 3 %).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const E = await import('../mvp/js/interior/egress.js');

test('the P90 settles: within 3 % between the first half of the runs and all of them, and at least 20 runs', () => {
  const steady = Array.from({ length: 50 }, (_, i) => 300 + ((i * 37) % 50));   // the same spread in both halves
  const s = E.settled(steady); assert.equal(s.ok, true, JSON.stringify(s));
  const drift = Array.from({ length: 50 }, (_, i) => (i < 25 ? 300 : 400) + (i % 5));   // the second half much slower
  const d = E.settled(drift); assert.equal(d.ok, false); assert.ok(d.diff > 0.03);
  assert.equal(E.settled(steady.slice(0, 10)).ok, false, 'ten runs are too few to say');
});

test('the Workspace runs on the 0.25 m grid with 50 runs by default', () => {
  const src = fs.readFileSync('mvp/js/workspace-chrome.js', 'utf8');
  assert.doesNotMatch(src, /qualOf\(\)\.k === 'refined' \? 0\.25 : 0\.5/, 'no 0.5 m grid left for the evacuation runs');
  assert.equal((src.match(/cell: 0\.25\b/g) || []).length >= 3, true, 'code check, everyone out and hospital runs');
  assert.doesNotMatch(src, /\+ST\.egRuns \|\| 20/, 'no 20-run fallback');
  assert.match(src, /p90Text\(out, p90\)/, 'the P90 shown with its check');
});
