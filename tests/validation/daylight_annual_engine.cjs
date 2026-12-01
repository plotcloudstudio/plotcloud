// The Daylight engine (mvp/js/interior/daylight.js, unchanged) on the test room of daylight_df.py, over a year of project
// weather: per point DA300 with the blinds open (daOpen), the occupied hours of direct sun of 1,000 lux or more (ase) and the
// room's sDA300/50 % and ASE1000/250. Called by daylight_annual.py. Prints JSON.
// argv[2]: { room (as daylight_df.py), epw (path), loc: { lat, lon, tz, name }, occ: [8, 18], spacing, bearings, hours: [hour of the
// year (0-8759) at which to report the illuminance per point, for diagnosis] }
// The grid is fixed by a validation-only detail level (spacing and bearings given), so the reference can run at the same points;
// the product's own Fine level is run as well and its sDA/ASE reported (its spacing is picked by the engine from its speed).
const path = require('node:path'), fs = require('node:fs'), { pathToFileURL } = require('node:url');
const A = JSON.parse(process.argv[2]), R = A.room;
(async () => {
  const D = await import(pathToFileURL(path.join(__dirname, '../../mvp/js/interior/daylight.js')).href);
  const ox = R.opposite ? 21 : 1, oy = 1 + (R.opposite ? R.opposite.d + 1 : 0), W = R.width, Dp = R.depth, w0 = R.win[0], w1 = R.win[1];
  const wall = (a, b, h, glass = false) => ({ a: [a[0] + ox, a[1] + oy], b: [b[0] + ox, b[1] + oy], h, glass });
  const oy2 = R.opposite ? R.opposite.d + 1 : 0, scene = { name: 'validation room', bounds: { w: W + 2 * ox, h: Dp + 2 + oy2 }, walls: [wall([0, 0], [w0, 0], R.ceil), wall([w0, 0], [w1, 0], R.sill, true), wall([w1, 0], [W, 0], R.ceil), wall([W, 0], [W, Dp], R.ceil), wall([W, Dp], [0, Dp], R.ceil), wall([0, Dp], [0, 0], R.ceil), ...(R.opposite ? [wall([-20, -R.opposite.d], [W + 20, -R.opposite.d], R.opposite.h)] : [])], furn: [] };
  const epw = fs.readFileSync(A.epw, 'utf8');
  const base = { head: R.head, ceil: R.ceil, wp: R.wp, tau: R.tau, rf: R.rf, rw: R.rw, rc: R.rc, north: R.north || 0, blind: 0, occ: A.occ, loc: A.loc, epw, epwName: path.basename(A.epw) };
  const inRoom = (q) => q.x > ox && q.x < ox + W && q.y > oy && q.y < oy + Dp;
  const pick = (res) => res.pts.map((q, k) => [q, res.ev[k]]).filter(([q]) => inRoom(q));
  const agg = (pp) => ({ n: pp.length, sdaOpen: pp.filter(([, e]) => e.daOpen >= 0.5).length / pp.length, ase: pp.filter(([, e]) => e.ase > 250).length / pp.length });
  D.LEVELS.validation = { name: 'Validation', T: 1e9, cand: [[A.spacing, A.bearings]] };   // validation-only level: a fixed grid
  const out = await D.run(scene, { ...base, level: 'validation' }), res = out.RES, pp = pick(res);
  const inR = res.pts.map(inRoom), MD = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31], md = (i) => { let dd = Math.floor(i / 24), m = 0; while (dd >= MD[m]) dd -= MD[m++]; return [m + 1, dd + 1, i % 24]; };
  const frames = (A.hours || []).map((i) => Array.from(D.luxFrame(...md(i), res)).filter((_, k) => inR[k]));   // illuminance (lux) at chosen hours
  const points = pp.map(([q, e], k) => ({ x: +(q.x - ox).toFixed(4), y: +(q.y - oy).toFixed(4), da: e.daOpen, ase_hours: e.ase, lux: frames.map((f) => f[k]) }));
  const fine = await D.run(scene, { ...base, level: 'fine' }), fp = pick(fine.RES);
  console.log(JSON.stringify({ epw_used: out.epw, spacing: res.spacing, bearings: res.nb, points, room: agg(pp), product_fine: { spacing: fine.RES.spacing, bearings: fine.RES.nb, ...agg(fp) } }));
})().catch((e) => { console.error(e); process.exit(1); });
