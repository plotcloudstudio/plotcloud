// Space by space (2026-12-05): room counts turned into shares of each room's area, rooms named from the plan's names, rooms left
// out listed but not counted, and the counted rooms together equal to the whole floor's figure.
import test from 'node:test';
import assert from 'node:assert/strict';
import { daylightSpaces, viewSpaces, namesOf, roomNear } from '../mvp/js/space-table.js';

const rooms = [{ k: 0, n: 40, sda: 30, ase: 4, o2: 20, df: 80, area: 10 }, { k: 1, n: 20, sda: 5, ase: 0, o2: 2, df: 10, area: 5 }, { k: 2, n: 8, sda: 8, ase: 8, o2: 0, df: 40, area: 2, out: true }];
const sm = { rooms, sda: 35 / 60, ase: 4 / 60, o2: 22 / 60, df: 90 / 60 };
const names = [{ x: 1, y: 1, name: 'Ward 1' }, { x: 2, y: 2, name: 'Ward 1' }, { x: 9, y: 9, name: 'Store' }, { x: 50, y: 50, name: 'Outside' }];
const roomOf = ([x]) => (x < 5 ? 0 : x < 10 ? 2 : -1);

test('names: from the name points inside each room; the rest numbered', () => { assert.deepEqual(namesOf(rooms, names, roomOf), ['Ward 1', 'Unnamed space 1', 'Store']); });
test('daylight: shares of each room, left-out rooms listed, the counted ones together equal the floor', () => {
  const D = daylightSpaces(sm, names, roomOf); assert.equal(D.spaces.length, 3);
  assert.equal(D.spaces[0].sda, 0.75); assert.equal(D.spaces[1].sda, 0.25); assert.equal(D.spaces[2].counted, false);
  for (const k of ['sda', 'ase', 'o2', 'df']) assert(Math.abs(D.total[k] - sm[k]) < 1e-12, k);
  assert.equal(D.total.area, 15);
  assert.deepEqual(D.table.rows[0], ['Ward 1', '10', '75%', '10%', '50%', '2.00%', 'Yes']); assert.equal(D.table.rows[2].at(-1), 'Left out');
  assert.equal(D.table.rows.at(-1)[0], 'Counted spaces together'); assert.match(D.table.note, /not a LEED submission/);
  for (const r of D.table.rows) assert.equal(r.length, D.table.head.length);
});
test('quality views: view out and quality view shares, the four criteria', () => {
  const V = viewSpaces({ rooms: [{ k: 0, n: 10, los: 9, q: 6, c: [5, 6, 7, 8], area: 4 }, { k: 1, n: 10, los: 1, q: 0, c: [0, 0, 1, 0], area: 4 }] }, names, roomOf);
  assert.equal(V.spaces[0].los, 0.9); assert.deepEqual(V.spaces[0].c, [0.5, 0.6, 0.7, 0.8]); assert.equal(V.total.los, 0.5); assert.equal(V.total.q, 0.3);
  for (const r of V.table.rows) assert.equal(r.length, V.table.head.length);
});
test('no rooms: an empty table, no failure', () => { const D = daylightSpaces({ rooms: [] }, [], () => -1); assert.equal(D.spaces.length, 0); });
test('a name drawn over furniture takes the nearest room', () => {
  // room 0 left of x = 10, room 1 right of it; a table (no room) over 3 < x < 5, 3 < y < 5
  const ro = ([x, y]) => (x > 3 && x < 5 && y > 3 && y < 5 ? -1 : x < 10 ? 0 : x < 20 ? 1 : -1);
  assert.equal(roomNear(ro, 4, 4), 0); assert.equal(roomNear(ro, 12, 4), 1); assert.equal(roomNear(ro, 40, 4), -1);
  assert.deepEqual(namesOf([{ k: 0 }, { k: 1 }], [{ x: 4, y: 4, name: 'Studio room' }, { x: 12, y: 4, name: 'Office room' }], ro), ['Studio room', 'Office room']);
});
