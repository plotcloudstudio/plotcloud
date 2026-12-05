// Results space by space (2026-12-05), for a reviewer who checks each room: the daylight and the quality-views studies already
// split their floor into rooms (the closed areas between walls) and counted each room's spots; this names the rooms (from the room
// names of the plan, by the room each name falls in) and turns the counts into shares of the room's floor area.
// A screening table: the values against thresholds the method cites; no LEED points (those need the rating system's own text).
// sm: the study's summary() (rooms with counts); names: [{ x, y, name }] in the study's coordinates; roomOf([x, y]) → room index or -1
const pct = (v) => (Number.isFinite(v) ? `${Math.round(v * 100)}%` : '–');
const m2 = (v) => (Number.isFinite(v) ? (v >= 100 ? Math.round(v).toLocaleString('en-CA') : (+v.toFixed(1)).toString()) : '–');

// the room a name point falls in; a name drawn over furniture or a column (a cell the study leaves out) takes the room found nearest
// to it, ring by ring every 25 cm up to 2 m, the room most of that ring's points fall in (2026-12-05: the guided example's Studio room)
export function roomNear(roomOf, x, y, step = 0.25, max = 2) {
  const at = (px, py) => { try { const k = roomOf([px, py]); return k == null ? -1 : k; } catch { return -1; } };
  const k0 = at(x, y); if (k0 >= 0) return k0;
  for (let r = step; r <= max + 1e-9; r += step) { const n = Math.max(8, Math.round(2 * Math.PI * r / step)), c = new Map();
    for (let i = 0; i < n; i++) { const a = (2 * Math.PI * i) / n, k = at(x + r * Math.cos(a), y + r * Math.sin(a)); if (k >= 0) c.set(k, (c.get(k) || 0) + 1); }
    if (c.size) return [...c].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0]; }
  return -1;
}
export function namesOf(rooms, names, roomOf) {
  const by = new Map(); for (const n of names || []) { if (!n.name) continue; const k = roomNear(roomOf, n.x, n.y); if (k < 0) continue; if (!by.has(k)) by.set(k, []); if (!by.get(k).includes(n.name)) by.get(k).push(n.name); }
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

// (2026-12-05) the study against the thresholds its method cites, as one table for a reviewer: criterion, the value cited, where it
// is cited from, this model's value, and whether it reaches it. A screening: the values are those the method cites (to be checked
// against the rating system's own text); LEED points, regularly occupied space types and exclusions are not assessed.
const SCREEN_NOTE = 'Thresholds as cited in the method of this study; check them against the current text of IES LM-83 and the LEED rating system before relying on them. Screening estimate, not a LEED submission or review: LEED points, which spaces count as regularly occupied, space-type exclusions and documentation requirements are not assessed here.';
const meets = (ok) => (ok ? 'Reaches it (screening)' : 'Below it (screening)');
export function daylightScreen(sm, S) {
  if (!sm || !Number.isFinite(sm.sda)) return null;
  const C = S && S.spaces ? S.spaces.filter((x) => x.counted && Number.isFinite(x.sda)) : [], n55 = C.filter((x) => x.sda >= 0.55).length;
  const rows = [
    ['sDA300/50%, occupied floor', '≥ 55% (nominally accepted)', 'IES LM-83-12; LEED v4.1 BD+C EQ Daylight, Option 1 (as cited)', pct(sm.sda), meets(sm.sda >= 0.55)],
    ['sDA300/50%, occupied floor', '≥ 75% (preferred)', 'IES LM-83-12; LEED v4.1 BD+C EQ Daylight, Option 1 (as cited)', pct(sm.sda), meets(sm.sda >= 0.75)],
    ['ASE1000,250h, occupied floor', '≤ 10%', 'IES LM-83-12; LEED v4.1 BD+C EQ Daylight, Option 1 (as cited)', pct(sm.ase), Number.isFinite(sm.ase) ? (sm.ase <= 0.1 ? 'Within it (screening)' : 'Over it (screening)') : '–'],
    ...(C.length ? [['Spaces at sDA300/50% ≥ 55%', 'none applied', 'reported for review', `${n55} of ${C.length} counted spaces`, 'Not assessed']] : []),
    ...(Number.isFinite(sm.o2) ? [['300–3,000 lux at 9:00 and 15:00', 'none applied', 'LEED v4.1 BD+C EQ Daylight, Option 2 (as cited)', `${pct(sm.o2)} of the floor`, 'Not assessed']] : [])];
  return { title: 'Daylight against the cited thresholds (screening)', head: ['Criterion', 'Value cited', 'Cited from', 'This model', 'Status'], widths: [0.24, 0.16, 0.28, 0.14, 0.18], rows, note: SCREEN_NOTE };
}
export function viewScreen(sm, S) {
  if (!sm || !Number.isFinite(sm.q)) return null;
  const C = S && S.spaces ? S.spaces.filter((x) => x.counted && Number.isFinite(x.q)) : [], n75 = C.filter((x) => x.q >= 0.75).length;
  const rows = [
    ['Line of sight to the outdoors, occupied floor', '≥ 75%', 'LEED v4.1 BD+C EQ Quality Views (as cited)', pct(sm.los), Number.isFinite(sm.los) ? meets(sm.los >= 0.75) : '–'],
    ['Quality view (2 of the 4 criteria), occupied floor', '≥ 75%', 'LEED v4.1 BD+C EQ Quality Views (as cited)', pct(sm.q), meets(sm.q >= 0.75)],
    ...(C.length ? [['Spaces with quality views on ≥ 75% of their floor', 'none applied', 'reported for review', `${n75} of ${C.length} counted spaces`, 'Not assessed']] : [])];
  return { title: 'Quality views against the cited thresholds (screening)', head: ['Criterion', 'Value cited', 'Cited from', 'This model', 'Status'], widths: [0.26, 0.12, 0.28, 0.14, 0.2], rows, note: SCREEN_NOTE };
}
