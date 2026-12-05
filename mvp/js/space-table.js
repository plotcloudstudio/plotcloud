// Results space by space (2026-12-05), for a reviewer who checks each room: the daylight and the quality-views studies already
// split their floor into rooms (the closed areas between walls) and counted each room's spots; this names the rooms (from the room
// names of the plan, by the room each name falls in) and turns the counts into shares of the room's floor area.
// A screening table: the values against thresholds the method cites; no LEED points (those need the rating system's own text).
// sm: the study's summary() (rooms with counts); names: [{ x, y, name }] in the study's coordinates; roomOf([x, y]) → room index or -1
const pct = (v) => (Number.isFinite(v) ? `${Math.round(v * 100)}%` : '–');
const m2 = (v) => (Number.isFinite(v) ? (v >= 100 ? Math.round(v).toLocaleString('en-CA') : (+v.toFixed(1)).toString()) : '–');

export function namesOf(rooms, names, roomOf) {
  const by = new Map(); for (const n of names || []) { let k = -1; try { k = roomOf([n.x, n.y]); } catch { } if (k == null || k < 0 || !n.name) continue; if (!by.has(k)) by.set(k, []); if (!by.get(k).includes(n.name)) by.get(k).push(n.name); }
  let u = 0; return rooms.map((r) => (by.has(r.k) ? by.get(r.k).join(' / ') : `Unnamed space ${++u}`));
}

// daylight: per room sDA300/50 % (share of the area with daylight autonomy ≥ 50 %), ASE1000,250 (share over 250 h), the
// 300–3,000 lux check at 9:00 and 15:00 (share in range at both), the mean daylight factor
export function daylightSpaces(sm, names, roomOf) {
  const R = (sm && sm.rooms) || [], label = namesOf(R, names, roomOf);
  const spaces = R.map((r, i) => ({ name: label[i], area: r.area, n: r.n, sda: r.n ? r.sda / r.n : NaN, ase: r.n ? r.ase / r.n : NaN, o2: r.n ? r.o2 / r.n : NaN, df: r.n ? r.df / r.n : NaN, counted: !r.out }));
  // the counted rooms together, weighted by their spots (equal spacing, so by area)
  const C = R.filter((r) => !r.out), n = C.reduce((a, r) => a + r.n, 0), sum = (k) => C.reduce((a, r) => a + r[k], 0);
  const total = { name: 'Counted spaces together', area: C.reduce((a, r) => a + r.area, 0), sda: n ? sum('sda') / n : NaN, ase: n ? sum('ase') / n : NaN, o2: n ? sum('o2') / n : NaN, df: n ? sum('df') / n : NaN };
  const table = { title: 'Daylight space by space (screening)', head: ['Space', 'Area m²', 'sDA300/50%', 'ASE1000,250h', '300–3,000 lux 9:00 & 15:00', 'Mean DF', 'Counted'], widths: [0.3, 0.1, 0.12, 0.12, 0.16, 0.1, 0.1],
    rows: [...spaces.map((s) => [s.name, m2(s.area), pct(s.sda), pct(s.ase), pct(s.o2), Number.isFinite(s.df) ? s.df.toFixed(2) + '%' : '–', s.counted ? 'Yes' : 'Left out']),
      [total.name, m2(total.area), pct(total.sda), pct(total.ase), pct(total.o2), Number.isFinite(total.df) ? total.df.toFixed(2) + '%' : '–', '']],
    note: 'Shares of each space\'s floor area on the analysis grid. sDA300/50%: daylight autonomy of 300 lux for at least half of the occupied hours; ASE1000,250h: direct sun of 1,000 lux for more than 250 hours; the thresholds as cited for IES LM-83 and LEED v4.1. Spaces are the closed areas between walls, named from the plan\'s room names; spaces left out of the study are listed but not counted. Screening estimate, not a LEED submission: LEED points and space-type rules are not assessed here.' };
  return { spaces, total, table };
}

// quality views: per room the share with a line of sight out, with a quality view (2 of the 4 criteria), and each criterion
export function viewSpaces(sm, names, roomOf) {
  const R = (sm && sm.rooms) || [], label = namesOf(R, names, roomOf);
  const spaces = R.map((r, i) => ({ name: label[i], area: r.area, n: r.n, los: r.n ? r.los / r.n : NaN, q: r.n ? r.q / r.n : NaN, c: (r.c || [0, 0, 0, 0]).map((v) => (r.n ? v / r.n : NaN)), counted: !r.out }));
  const C = R.filter((r) => !r.out), n = C.reduce((a, r) => a + r.n, 0), s = (f) => (n ? C.reduce((a, r) => a + f(r), 0) / n : NaN);
  const total = { name: 'Counted spaces together', area: C.reduce((a, r) => a + r.area, 0), los: s((r) => r.los), q: s((r) => r.q), c: [0, 1, 2, 3].map((i) => s((r) => (r.c || [])[i] || 0)) };
  const row = (x, counted) => [x.name, m2(x.area), pct(x.los), pct(x.q), ...x.c.map(pct), counted];
  const table = { title: 'Quality views space by space (screening)', head: ['Space', 'Area m²', 'View out', 'Quality view', '1 · 90° apart', '2 · 2+ kinds', '3 · near window', '4 · view factor 3+', 'Counted'], widths: [0.22, 0.08, 0.09, 0.1, 0.1, 0.1, 0.11, 0.11, 0.09],
    rows: [...spaces.map((x) => row(x, x.counted ? 'Yes' : 'Left out')), row(total, '')],
    note: 'Shares of each space\'s floor area on the analysis grid: a line of sight to the outdoors through vision glazing, and a quality view (at least two of the four criteria), as cited for LEED v4.1 Quality Views. Spaces are the closed areas between walls, named from the plan\'s room names; spaces left out are listed but not counted. Screening estimate, not a LEED submission.' };
  return { spaces, total, table };
}
