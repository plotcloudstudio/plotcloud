// Natural ventilation reference cases (30 November 2026): the Plan Studio airflow network (STC.airflow, emb/modeler.html) against the
// textbook orifice formulas for a single zone with two openings (CIBSE AM10 (2005) §4.2 / ASHRAE Handbook — Fundamentals (2021)
// ch. 16 "Ventilation and infiltration", natural ventilation; Etheridge & Sandberg 1996). The expected values are computed here from
// those formulas, not taken from the engine:
//   stack only:  Q = Cd·A*·√(2 g H ΔT / T̄)     wind only:  Q = Cd·A*·U·√ΔCp      with 1/A*² = 1/A1² + 1/A2²
// Engine conventions this test checks against (read from the code, not tuned): Cd = 0.6 (const Cd in airflow()); air densities from
// the ideal-gas law at Tin and Tout (rhoOf), so the stack driving pressure is (ρout − ρin) g H, which equals ρ g H ΔT/T to within
// ~1 % for a few kelvin — the textbook form uses the mean absolute temperature T̄; each window is split into 6 horizontal strips,
// so the openings here are kept 0.1 m tall and the point-opening formula applies; the reference wind speed is ONE speed for every
// opening, taken at the building's top height (Href = max(3 m, top of the highest level)), from the met-station 10 m speed by the
// ASHRAE power-law boundary layer: U = U10 · (δmet/10)^αmet · (H/δ)^α, met station in open country (αmet = 0.14, δmet = 270 m),
// site terrain open 0.14/270 m, suburban 0.22/370 m, city 0.33/460 m (ASHRAE Fundamentals 2021 ch. 24, Table 1).
// Cp: the AIVC low-rise table (Liddament 1996, AIC-TN-44 / Orme et al. 1994): exposed building windward (0°) 0.7, leeward (180°) −0.2;
// surrounded by buildings half as tall ("suburban") windward 0.4, leeward −0.2.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const html = fs.readFileSync(new URL('../emb/modeler.html', import.meta.url), 'utf8'), start = html.indexOf('const STC = (() => {'), end = html.indexOf('\n})();', start) + 6;
const STC = Function(html.slice(start, end) + '\nreturn STC;')();

const g = 9.81, Cd = 0.6;
// one 4 × 4 m room, walls 0.2 m thick; plan +y is north (north = 0)
const room = (h, ops, climate) => ({ units: 'm', north: 0, climate, levels: [{ id: 'L1', name: 'L1', z: 0, h }],
  walls: [{ id: 's', lv: 'L1', a: [0, 0], b: [4, 0], t: 0.2 }, { id: 'e', lv: 'L1', a: [4, 0], b: [4, 4], t: 0.2 }, { id: 'n', lv: 'L1', a: [4, 4], b: [0, 4], t: 0.2 }, { id: 'w', lv: 'L1', a: [0, 4], b: [0, 0], t: 0.2 }],
  ops, floors: [], voids: [], furn: [], names: [] });
const win = (id, wall, pos, sill, head) => ({ id, wall, pos, w: 1, kind: 'win', sill, head, open: 1 });
const near = (x, y, rel, m) => assert.ok(Math.abs(x - y) <= rel * Math.abs(y), `${m}: engine ${x.toFixed(4)} vs analytic ${y.toFixed(4)} (±${rel * 100}%)`);

test('stack only: two 0.1 m² openings 5.2 m apart in one room, no wind, ΔT = 8 K', () => {
  const Tout = 16, Tin = 24, M = room(6, [win('lo', 's', 1, 0.2, 0.3), win('hi', 's', 3, 5.4, 5.5)], { Tout, Tin, U10: 0, from: 180, terrain: 'open' });
  const S = STC.build(M); assert.equal(S.rooms.length, 1); assert.equal(S.ops.filter((o) => o.ext).length, 2);
  const A1 = 0.1, A2 = 0.1, Astar = 1 / Math.sqrt(1 / A1 ** 2 + 1 / A2 ** 2), H = 5.45 - 0.25, dT = Tin - Tout, Tm = (Tin + Tout) / 2 + 273.15;
  const Q = Cd * Astar * Math.sqrt(2 * g * H * dT / Tm) * 1000;   // L/s
  const r = STC.airflow(M, S); console.log(`stack: analytic ${Q.toFixed(2)} L/s, engine ${r.total.toFixed(2)} L/s, neutral level ${r.zn.toFixed(3)} m`);
  near(r.total, Q, 0.05, 'stack-driven flow');
  // two equal openings: the neutral plane sits half-way between them (to within the density ratio)
  assert.ok(Math.abs(r.zn - (0.25 + 5.45) / 2) < 0.15, `neutral level ${r.zn}`);
});

test('wind only: cross ventilation, isothermal, open terrain, wind from the south', () => {
  const U10 = 4, M = room(3, [win('s1', 's', 2, 1.2, 1.3), win('n1', 'n', 2, 1.2, 1.3)], { Tout: 20, Tin: 20, U10, from: 180, terrain: 'open' });
  const S = STC.build(M); assert.equal(S.ops.filter((o) => o.ext).length, 2);
  const Href = 3, U = U10 * Math.pow(270 / 10, 0.14) * Math.pow(Href / 270, 0.14);   // ASHRAE power law, open site, open met station
  const dCp = 0.7 - (-0.2), Astar = 1 / Math.sqrt(2 / 0.1 ** 2), Q = Cd * Astar * U * Math.sqrt(dCp) * 1000;
  const r = STC.airflow(M, S); console.log(`wind open: Uref analytic ${U.toFixed(4)} m/s engine ${r.Uref.toFixed(4)}; Q analytic ${Q.toFixed(2)} L/s, engine ${r.total.toFixed(2)} L/s`);
  near(r.Uref, U, 1e-9, 'reference speed'); near(r.total, Q, 0.05, 'wind-driven flow');
});

test('wind only, suburban terrain: suburban profile and the suburban Cp row', () => {
  const U10 = 5, M = room(3, [win('s1', 's', 2, 1.2, 1.3), win('n1', 'n', 2, 1.2, 1.3)], { Tout: 20, Tin: 20, U10, from: 180, terrain: 'suburban' });
  const U = U10 * Math.pow(27, 0.14) * Math.pow(3 / 370, 0.22), dCp = 0.4 - (-0.2), Q = Cd * (0.1 / Math.SQRT2) * U * Math.sqrt(dCp) * 1000;
  const r = STC.airflow(M, STC.build(M)); console.log(`wind suburban: Uref analytic ${U.toFixed(4)} engine ${r.Uref.toFixed(4)}; Q analytic ${Q.toFixed(2)} L/s, engine ${r.total.toFixed(2)} L/s`);
  near(r.total, Q, 0.05, 'wind-driven flow, suburban');
});
