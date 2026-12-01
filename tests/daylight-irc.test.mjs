// Daylight, light reflected inside the room (2026-12-01): the hours of the year use the general split flux with the light that
// comes in through each pane in that hour (sky and sun from above the horizon, ground from below). Checks: (1) the ground below
// the horizon and a uniform sky above it give a vertical pane the same light (they are mirror images); (2) under the CIE overcast
// sky the downward flux per unit of outdoor illuminance is about the BRE C value of 39 % for an open window, and the upward
// flux about the BRE 5 % (with ground reflectance 0.15 here, 0.1 in BRE): the overcast hours agree with the old table within
// 20 %; (3) with the sun in front of the pane, the room gets much more reflected light than with the sun behind it; (4) with the
// pane obstructed above the sun's altitude, no sunlight comes in (only the brighter ground and obstruction); (5) a building opposite
// a south window shows the window its north face, in its own shadow at noon: darker than if it were lit like the open ground, and
// several times darker than its south face would be.
import test from 'node:test';
import assert from 'node:assert/strict';
const D = await import('../mvp/js/interior/daylight.js');
const I = D._irc; I.setTau(0.6);
const pane = (azn, ob = 0) => ({ area: 1, azn, oa: ob, ...I.paneCoef(azn, ob) });
const room = (w, Rfw, Rcw) => ({ wins: [w], K: 1, Rfw, Rcw });

test('a uniform sky above and the ground below light a vertical pane the same', () => {
  const w = pane(180), L = new Float32Array(145).fill(1); let sky = 0; for (let q = 0; q < 145; q++) sky += w.cp[q] * L[q];
  assert.ok(Math.abs(sky - w.cGr) / w.cGr < 0.03, `sky ${sky.toFixed(4)} ground ${w.cGr.toFixed(4)}`);
  assert.ok(w.cGr > 0.8 * Math.PI / 2 && w.cGr < Math.PI / 2, 'π/2 at most, less the glass at grazing angles: ' + w.cGr);
});

test('overcast: the downward and upward flux agree with the BRE split flux within 20 %', () => {
  const Ed = 10000, L = I.cieOvercast(Ed), w = pane(180);   // the CIE overcast sky of the BRE tables
  const down = I.irFlux(room(w, 1, 0), 45, 180, 0, Ed, L) / Ed, up = I.irFlux(room(w, 0, 1), 45, 180, 0, Ed, L) / Ed;
  console.log(`  overcast, open pane: down ${(100 * down).toFixed(1)} % of Eo (BRE C 39 %), up ${(100 * up).toFixed(1)} % (BRE 5 % for ground 0.1)`);
  assert.ok(Math.abs(down - 0.39) / 0.39 < 0.2, 'down ' + down); assert.ok(up > 0.05 && up < 0.08, 'up ' + up);
});

test('the sun in front of the pane adds its reflected light; behind it, nothing', () => {
  const alt = 30, Eb = 60000, Ed = 15000, w = pane(180), r = room(w, 0.3, 0.6);
  const front = I.irFlux(r, alt, 180, Eb, Ed, I.skyLum(alt, 180, Eb, Ed)), back = I.irFlux(r, alt, 0, Eb, Ed, I.skyLum(alt, 0, Eb, Ed));
  const sunOnly = 0.3 * Eb * Math.cos(alt * Math.PI / 180);
  console.log(`  sun in front ${front.toFixed(0)}, behind ${back.toFixed(0)} (the sun's own share about ${sunOnly.toFixed(0)})`);
  assert.ok(front - back > 0.8 * sunOnly, `front ${front} back ${back}`);
});

test('a pane obstructed above the sun gets no sun', () => {
  // the same sky; with the sun's beam the ground and the obstruction are brighter (their light only), but no sunlight comes in
  const alt = 30, Eb = 60000, w = pane(180, 40 * Math.PI / 180), r = room(w, 0.3, 0), L = I.skyLum(alt, 180, Eb, 15000), sunOnly = 0.3 * Eb * Math.cos(alt * Math.PI / 180);
  const d = I.irFlux(r, alt, 180, Eb, 15000, L) - I.irFlux(r, alt, 180, 0, 15000, L); assert.ok(d >= 0 && d < 0.1 * sunOnly, 'added ' + d);
  const open = pane(180), d2 = I.irFlux(room(open, 0.3, 0), alt, 180, Eb, 15000, L) - I.irFlux(room(open, 0.3, 0), alt, 180, 0, 15000, L); assert.ok(d2 > 0.8 * sunOnly, 'open pane ' + d2);
});

test('the face of a building opposite is lit as it faces, not like the open ground', () => {
  const alt = 50, Eb = 80000, Ed = 15000, L = I.skyLum(alt, 180, Eb, Ed), Eo = Ed + Eb * Math.sin(alt * Math.PI / 180);
  const north = I.obsLum(180, L, alt, 180, Eb, Ed), south = I.obsLum(0, L, alt, 180, Eb, Ed), ground = 0.15 * Eo / Math.PI;   // pane facing south: the face opposite faces north; pane facing north: it faces south, to the sun
  console.log(`  noon, sun south at 50°: face in shadow ${north.toFixed(0)} cd/m², sunlit face ${south.toFixed(0)}, as open ground ${ground.toFixed(0)}`);
  assert.ok(north < 0.5 * ground, 'shadowed face ' + north); assert.ok(south > 3 * north, 'sunlit face ' + south);
});
