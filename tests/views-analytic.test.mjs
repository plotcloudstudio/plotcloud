// View analysis reference cases (30 November 2026): the LEED v4.1 Quality Views screening (mvp/js/interior/views.js) against floor
// shares worked out here from the room geometry. The engine's definitions, read from spotEval():
//   criterion 3 ("within a distance of 3 times the head height of the vision glazing", LEED v4.1 EQ Quality Views): a spot passes when
//     some horizontal sight line from it reaches a pane that opens to the outdoors within 3 × head height — in an empty room every
//     point of the window is visible, so this is the set of floor points within 3·head of the window SEGMENT (nearest point on it);
//   criterion 1 ("multiple lines of sight to vision glazing in different directions at least 90 degrees apart"): a spot passes when it
//     has a view ray and another view ray between 90° and 270° away from it. The engine does not group rays by window, so the two ends
//     of ONE wide window count as two directions when they subtend 90° or more (known interpretation; this test documents the current
//     behaviour). For a window of length L the points that see its two ends at ≥ 90° are, by Thales' theorem, exactly those inside the
//     half-disc whose diameter is the window: area π L² / 8.
// Shares are of the spots over the occupied floor, i.e. of the floor area inside the walls.
import test from 'node:test'; import assert from 'node:assert/strict';
const V = await import('../mvp/js/interior/views.js');
const wall = (a, b, h, glass = false) => ({ a, b, h, glass });
// an 8 × 10 m room at (2, 2)–(10, 12) in a 12 × 14 m scene; walls 2.7 m; the window is a glass segment whose h is the sill (0.9 m)
const oneWindow = () => ({ bounds: { w: 12, h: 14 }, furn: [], walls: [wall([2, 2], [4, 2], 2.7), wall([4, 2], [8, 2], 0.9, true), wall([8, 2], [10, 2], 2.7), wall([10, 2], [10, 12], 2.7), wall([10, 12], [2, 12], 2.7), wall([2, 12], [2, 2], 2.7)] });
// a corner room: glazing the full length of the south and the west walls
const corner = () => ({ bounds: { w: 12, h: 14 }, furn: [], walls: [wall([2, 2], [10, 2], 0.9, true), wall([10, 2], [10, 12], 2.7), wall([10, 12], [2, 12], 2.7), wall([2, 12], [2, 2], 0.9, true)] });
// ∫_0^a √(r² − u²) du
const circInt = (a, r) => (a * Math.sqrt(r * r - a * a) + r * r * Math.asin(a / r)) / 2;

test('one 4 m window centred on an 8 m wall, head 2.4 m: criterion 3 and criterion 1 against exact areas', async () => {
  const head = 2.4, R = 3 * head, roomA = 8 * 10;
  // points within R = 7.2 m of the window (local x 2…6 on y = 0), clipped to the 8 × 10 m room: a 4 × 7.2 m band in front of it plus
  // two quarter-disc pieces of radius 7.2 m over the 2 m either side (7.2 < 10, so the room's far wall does not clip)
  const near3 = 4 * R + 2 * circInt(2, R), e3 = near3 / roomA;
  const e1 = Math.PI * 4 * 4 / 8 / roomA;   // half-disc on the 4 m window
  const { sm, plan } = await V.run(oneWindow(), { level: 'standard', eye: 1.07, head, far: 7.5, nature: false, motion: false });
  console.log(`spacing ${plan.sp} m, ${plan.nr} rays; floor ${sm.area.toFixed(2)} m² (exact ${roomA}); c3 expected ${(100 * e3).toFixed(2)} %, engine ${(100 * sm.crit[2]).toFixed(2)} %; c1 expected ${(100 * e1).toFixed(2)} %, engine ${(100 * sm.crit[0]).toFixed(2)} %; line of sight ${(100 * sm.los).toFixed(1)} %`);
  assert.ok(Math.abs(sm.area - roomA) / roomA < 0.03, 'the occupied floor is the room');
  assert.ok(Math.abs(100 * sm.crit[2] - 100 * e3) <= 2, `criterion 3: ${100 * sm.crit[2]} vs ${100 * e3}`);
  assert.ok(Math.abs(100 * sm.crit[0] - 100 * e1) <= 2, `criterion 1 (one window's two ends): ${100 * sm.crit[0]} vs ${100 * e1}`);
  assert.ok(sm.los > 0.99, 'every spot of an empty room sees the window');
});

test('corner room glazed along two perpendicular walls: criterion 1 everywhere', async () => {
  // for a spot (x, y) measured from the glazed corner, the vectors to the west glazing (−x, yw − y) and to the south glazing (xs − x, −y)
  // have dot product x(x − xs) + y(y − yw) ≤ 0 for xs ≥ x, yw ≥ y, which always exist: every spot has two views ≥ 90° apart → 100 %
  const { sm } = await V.run(corner(), { level: 'standard', eye: 1.07, head: 2.4, far: 7.5 });
  console.log(`corner room: c1 expected 100 %, engine ${(100 * sm.crit[0]).toFixed(2)} %`);
  assert.ok(100 * sm.crit[0] >= 98, `criterion 1: ${100 * sm.crit[0]}`);
});
