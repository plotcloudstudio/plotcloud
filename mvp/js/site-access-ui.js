// Site access studies in the Workspace (2026-11-18): Vehicle swept path and Parking layout. The engines are pure modules
// (swept-path.js, parking.js, geom2d.js, vehicles.js); this module holds the cards, the drawing by clicks on the plan, the painting on
// the study sheet (2D plan and 3D ground), the timeline, stall editing, the link between the two, and the exports (JSON, SVG, DXF).
// Everything drawn is computed geometry. Both are screenings for early design, not certified swept-path or bylaw studies.
import * as G from './geom2d.js';
import * as V from './vehicles.js?v=acc-20261130-2';
import * as SP from './swept-path.js?v=acc-20261130-2';
import * as RP from './route-plan.js?v=acc-20261130-2';
import { planAsync } from './route-plan-async.js?v=acc-20261130-2';
import * as VM from './vehicle-mesh.js';
import * as SR from './site-routes.js?v=semi-20261126-1';
import * as PK from './parking.js?v=park3d-20261130-1';
import * as CAD from './cad-export.js';

export const VEH = 'vehicle-swept-path', PARK = 'parking-layout';
export const VEH_VIEWS = [['path', 'Swept path'], ['clear', 'Clearance']];
export const PARK_VIEWS = [['layout', 'Layout'], ['types', 'Stall types']];
const RCOL = ['#d8402a', '#2563eb'], CATCOL = { standard: '#bfdbfe', compact: '#a7f3d0', large: '#fde68a', accessible: '#2563eb', ev: '#86efac', van: '#1e40af' };
// the route search under way (2026-11-26): Stop (the run bar, or Stop in Try every vehicle) ends its worker
const RUN = { ctl: null };
export function stop() { RUN.ctl?.abort(); }
const QK = (q) => (q === 'refined' ? 'refined' : q === 'standard' ? 'standard' : 'draft');
const snap = (p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10];
const PARAMS = [['length', 'Length', 'm'], ['width', 'Width', 'm'], ['wheelbase', 'Wheelbase', 'm'], ['frontOverhang', 'Front overhang', 'm'], ['rearOverhang', 'Rear overhang', 'm'], ['track', 'Track', 'm'], ['steer', 'Steering angle', '°'], ['lockTime', 'Lock to lock time', 's'], ['speed', 'Speed', 'km/h']];
const TPARAMS = [['wheelbase', 'Trailer wheelbase (kingpin to axle)', 'm'], ['frontOverhang', 'Trailer front overhang', 'm'], ['rearOverhang', 'Trailer rear overhang', 'm'], ['width', 'Trailer width', 'm'], ['hitch', 'Hitch ahead of the rear axle', 'm'], ['maxArticulation', 'Maximum articulation', '°']];

// ---- the settings, kept with the project (2026-11-30): the routes, the parking area, its edits and the layouts kept, and the
// account's own vehicles the routes use, so they open on any device and follow the project's versions and cloud copy. They were
// kept in this browser only; a project opened here the first time since takes what this browser kept for it.
export function init(ST, pid, proj, store) {
  if (ST.va && ST.pk && ST._saPid === pid) return; ST._saPid = pid; ST._saProj = proj && store ? { p: proj, S: store } : null; let saved = proj && proj.siteAccess && (proj.siteAccess.va || proj.siteAccess.pk) ? proj.siteAccess : null;
  if (!saved) try { saved = JSON.parse(localStorage.getItem('pc-site-access:' + pid) || 'null'); } catch { }
  if (saved && Array.isArray(saved.vehicles) && saved.vehicles.length) { const mine = V.loadCustom(), have = new Set(mine.map((v) => v.id)), add = saved.vehicles.filter((v) => v && v.id && !have.has(v.id)); if (add.length) V.saveCustom([...mine, ...add]); }
  const R0 = (veh, on) => ({ pts: [], rev: [], radii: [], veh, delay: 0, speed: '', on });
  ST.va = { routes: [R0('box', true), R0('car', false)], cur: 0, prof: {}, clear: 0.3, obs: { proposed: true, context: true, parking: true, columns: false, drawn: true }, drawn: [], task: 'entrance', ent: 0, thr: [], jn: { j: 0, from: 0, to: 1 }, ...(saved && saved.va) };
  if (saved && saved.va && !saved.va.task) ST.va.task = saved.va.routes && saved.va.routes[0] && saved.va.routes[0].pts.length >= 2 ? 'draw' : 'entrance';   // (2026-11-25) a route drawn before stays the route
  ST.pk = { kind: 'surface', area: 'draw', poly: [], holes: [], ramps: [], ent: [], std: 'na', cats: PK.categoriesFor('na'), angle: 90, aisle: '', oneWay: false, setback: 0, wall: 0.3, mode: 'A', seed: 1, opt: 'A', edits: {}, sel: null, locked: [], islandEnds: true, islandEvery: 0, deadEnds: 'turnaround', adaAuto: true, ...(saved && saved.pk), ...(saved && saved.pk && !saved.pk.std ? { std: 'eu' } : {}) };   // (2026-11-28) North American sizes, islands, turnarounds and the ADA count by default; a lot saved before keeps its European sizes
  ST.sk = null; if (ST._saProj && saved && !(proj.siteAccess && (proj.siteAccess.va || proj.siteAccess.pk))) save(ST); }   // what this browser kept moves into the project once
export function save(ST) {
  const used = new Set((ST.va.routes || []).map((r) => r.veh)), vehicles = V.loadCustom().filter((v) => used.has(v.id)), data = JSON.parse(JSON.stringify({ va: { ...ST.va }, pk: { ...ST.pk, sel: null, editOn: false, geoHist: null, geoFut: null }, vehicles }));
  const J = ST._saProj; if (J) { J.p.siteAccess = data; try { J.S.save(); } catch { } } else try { localStorage.setItem('pc-site-access:' + ST._saPid, JSON.stringify(data)); } catch { } }
export const sig = (ST, id) => (id === VEH ? [ST.va.routes, ST.va.prof, ST.va.clear, ST.va.obs, ST.va.drawn, ST.va.task, ST.va.ent, ST.va.thr, ST.va.jn, ST.va.tr, ST.va.stop, ST.va.rev, ST.va.obs.parking ? (ST.pkLast && ST.pkLast.sig) : 0] : [{ ...ST.pk, sel: null, edits: null, opt: null, cars: null, occ: null, editOn: null, saved: null, geoHist: null, geoFut: null }]);   // what only shows (cars, editing, kept layouts) does not ask for a new run
const vehOf = (ST, i) => ST.va.prof[i] || JSON.parse(JSON.stringify(V.byId(ST.va.routes[i].veh) || V.CUSTOM_BASE));
// ---- what the site offers for a route without drawing (2026-11-25): the doors to outside, the roads, their junctions ----
export const TASKS = [['entrance', 'To an entrance'], ['through', 'Through the site'], ['junction', 'Turn at a junction'], ['turnround', 'Turn round'], ['draw', 'Draw it']];
const doorsOf = (ctx) => { try { return ctx.ws().entrances?.() || []; } catch { return []; } };
const roadsOf = (S) => S.roads.filter((r) => r.pts && r.pts.length >= 2);
const compass = (d) => ['east', 'north-east', 'north', 'north-west', 'west', 'south-west', 'south', 'south-east'][((Math.round(Math.atan2(d[1], d[0]) / (Math.PI / 4)) % 8) + 8) % 8];
function siteFound(ctx) { const S = sceneOf(ctx), roads = roadsOf(S), J = SR.junctions(roads), rd = (d) => { const q = SR.nearestRoad(roads, d.p); return q ? q.q.d : Infinity; }, doors = doorsOf(ctx).map((d) => ({ ...d, road: rd(d) })).sort((a, b) => a.road - b.road); return { S, roads, doors, J }; }   // doors nearest a road first
// the task in use: one chosen by hand, else To an entrance where the site has roads, else Draw it (2026-11-25)
// (2026-11-28) one way of working: the route is drawn on the plan and the vehicle drives it (the tasks that found a route from the
// roads are no longer offered; their code is kept for the planner that takes a drawn route round an obstacle)
const taskOf = () => 'draw';
const armName = (a) => `from the ${compass(a.dir)}${a.road.name ? ' (' + a.road.name + ')' : ''}`;
/** the start and the end of route 1 from the task chosen: { start, end, what } or an error in words */
function taskEnds(ctx, v) { const A = ctx.ST.va, { roads, doors, J } = siteFound(ctx); if (taskOf(ctx, roads) === 'draw') return { error: 'draw' };
  if (!roads.length) return { error: 'There are no roads in this site’s data. Add the site from the map (Edit site), or draw the route (Draw it).' };
  if (A.task === 'entrance') { if (!doors.length) return { error: 'No door to outside on the ground floor. Add a door in Plan Studio, or draw the route (Draw it).' };
    const k = Math.min(+A.ent || 0, doors.length - 1), d = doors[k], back = A.stop === 'back', T = SR.entranceTask(roads, d, v, { back }), T2 = back ? null : SR.entranceTask(roads, d, v, { flip: true }); if (T.error) return T; return { ...T, alt: T2, reverse: back, what: (back ? 'backed up ' : '') + `from ${T.road.name || 'the nearest road'} to door ${k + 1}${d.room ? ' (' + d.room + ')' : ''}` }; }
  if (A.task === 'through') { if ((A.thr || []).length < 2) return { error: 'Pick two points on the roads: Pick on the plan, then click where the vehicle comes in and where it leaves.' };
    const T = SR.throughTask(roads, A.thr[0], A.thr[1]); if (T.error) return T; return { ...T, what: `through the site, ${T.roads[0].name || 'a road'} to ${T.roads[1].name || 'a road'}` }; }
  if (A.task === 'turnround') { if ((A.tr || []).length < 2) return { error: 'Pick where the vehicle turns round: Pick on the plan, then click where it stands and a point ahead of it.' };
    const T = SR.turnRoundTask(roads, A.tr[0], A.tr[1]); if (T.error) return T; return { ...T, reverse: true, roadsOnly: true, what: `turning round on ${T.road.name || 'the road'}, within its width (${(+T.road.width || 6).toFixed(1)} m)` }; }
  if (A.task === 'junction') { if (!J.length) return { error: 'No road junction in this site’s data. Pick another task, or draw the route.' }; const j = J[Math.min(+A.jn.j || 0, J.length - 1)], ar = SR.arms(roads, j);
    const T = SR.turnTask(roads, j, Math.min(+A.jn.from || 0, ar.length - 1), Math.min(+A.jn.to || 0, ar.length - 1), v); if (T.error) return T; return { ...T, what: `a ${T.kind} at junction ${(+A.jn.j || 0) + 1}` }; }
  return { error: 'draw' }; }
function taskHTML(ctx) { const { ST, esc } = ctx, { S, roads } = siteFound(ctx);
  const found = `Obstacles from the site: ${S.proposed.length ? 'the proposed building' : 'no proposed building'}, ${S.context.length} building${S.context.length === 1 ? '' : 's'} around it${roads.length ? `; ${roads.length} road${roads.length === 1 ? '' : 's'} drawn for reference` : ''}.`;
  void ST; return `<p class="sp-flabel">Draw the route</p><p class="sp-note">Click where the vehicle starts, each turn and where it stops, on the plan; double-click or Finish to end. It drives that route: corners are rounded to its turning circle, and the swept path is shown as you draw. A corner too tight for it turns red. Drag a point afterwards to change the route.</p><p class="sp-note sp-found">${esc(found)}</p>`; }
function taskMarks(ctx) { const ST = ctx.ST, A = ST.va, m = { dots: [], labels: [], lines: [] }; if (ST.id !== VEH || A.cur !== 0) return m; const t = taskOf(ctx);
  if (t === 'entrance') siteFound(ctx).doors.forEach((d, k) => { const on = k === (+A.ent || 0); m.dots.push({ p: d.p, col: on ? '#16a34a' : '#64748b', r: on ? 0.7 : 0.5, label: 'D' + (k + 1), al: 1, ring: true, tag: 'door' }); if (on) m.lines.push({ a: d.p, b: [d.p[0] + d.n[0] * 3, d.p[1] + d.n[1] * 3], col: '#16a34a', w: 0.1, head: true, al: 1 }); });
  if (t === 'through') (A.thr || []).forEach((p, k) => m.dots.push({ p, col: '#2563eb', r: 0.7, label: k ? 'B' : 'A', al: 1, ring: true, tag: 'thr' }));
  if (t === 'turnround' && (A.tr || []).length >= 2) { m.dots.push({ p: A.tr[0], col: '#7c3aed', r: 0.8, label: 'T', al: 1, ring: true, tag: 'turnround' }); m.lines.push({ a: A.tr[0], b: A.tr[1], col: '#7c3aed', w: 0.12, head: true, al: 1 }); }
  if (t === 'junction') { const { roads, J } = siteFound(ctx); J.forEach((j, k) => m.dots.push({ p: j.p, col: k === (+A.jn.j || 0) ? '#f97316' : '#64748b', r: k === (+A.jn.j || 0) ? 0.9 : 0.6, label: 'J' + (k + 1), al: 1, ring: true, tag: 'junction' })); void roads; }
  return m; }

// ---- the site, as plan geometry: buildings (proposed footprints at the ground, the site's own), roads, the boundary ----
export function sceneOf(ctx) { let sc = null; try { sc = ctx.ws().planScene('noise'); } catch { }
  const masses = (sc && sc.masses) || [], low = masses.filter((m) => m.role === 'proposed').reduce((m, x) => Math.min(m, x.base), Infinity);
  const seen = new Set(), proposed = masses.filter((m) => m.role === 'proposed' && m.base <= low + 1.5 && m.outer && m.outer.length >= 3).filter((m) => { const k = JSON.stringify(m.outer.map(snap)); if (seen.has(k)) return false; seen.add(k); return true; });
  const context = masses.filter((m) => m.role === 'context' && m.outer && m.outer.length >= 3);
  const bd = sc && sc.site && sc.site.boundary; return { proposed, context, roads: (sc && sc.roads) || [], boundary: bd && bd.kind === 'polygon' && bd.pts && bd.pts.length >= 3 ? bd.pts : null, boundaryKind: bd ? bd.kind : null, hasSite: !!(sc && sc.site) }; }
function boxOf(ST, S, extra = []) { const P = [...S.proposed.flatMap((m) => m.outer), ...ST.va.routes.flatMap((r) => r.pts), ...ST.pk.poly, ...ST.pk.ent, ...ST.va.drawn.flat(), ...extra, ...(ST.sk ? ST.sk.pts : [])];
  if (!P.length) P.push([-30, -30], [30, 30]); const b = G.bbox(P), pad = 20; return { x0: b.x0 - pad, y0: b.y0 - pad, x1: b.x1 + pad, y1: b.y1 + pad }; }
const near = (box, P) => { const b = G.bbox(P); return G.boxesMeet(b, box, 0); };

// ---- painting on the study sheet ----
function show(ctx, box, marks, fit) { ctx.views2().forEach((w2) => { w2.clearStudy?.(); w2.walkShow?.({ walks: [], T: 0, box, z: 0, view: 'routes', fit: !!fit, fit2: !!fit, solid: false, people: false, density: { X0: box.x0, Y0: box.y0, cell: 1, nx: 0, ny: 0, vals: new Float32Array(0), lo: 0, hi: 1 }, polys: [], paths: [], dots: [], lines: [], labels: [], ...marks }); }); }
function siteMarks(ST, S, box, o = {}) { const polys = [], paths = [], labels = [];
  for (const r of S.roads) if (r.pts && near(box, r.pts)) paths.push({ pts: r.pts, col: '#cbd5e1', w: Math.max(3, r.width || 6), al: 0.45, tag: 'road' });
  for (const m of S.context) if (near(box, m.outer)) polys.push({ pts: m.outer, fill: o.ctxFill || '#d1d5db', fal: 0.7, col: '#6b7280', w: 0.06, tag: 'context' });
  for (const m of S.proposed) polys.push({ pts: m.outer, fill: o.propFill || '#e5e7eb', fal: 0.8, col: '#111827', w: 0.1, tag: 'proposed' });
  if (S.boundary) paths.push({ pts: S.boundary, closed: true, col: '#64748b', w: 0.08, dash: [1.2, 0.6], al: 0.8, tag: 'boundary' });
  return { polys, paths, labels }; }
function sketchMarks(ST) { const sk = ST.sk; if (!sk || !sk.pts.length) return { paths: [], dots: [] }; return { paths: [{ pts: sk.kind === 'route' ? sk.pts : [...sk.pts, sk.pts[0]], col: '#f97316', w: 0.12, al: 1, dash: sk.kind === 'route' ? null : [0.5, 0.3], tag: 'sketch' }], dots: sk.pts.map((p, i) => ({ p, col: '#f97316', r: 0.35, label: String(i + 1), ink: '#fff', al: 1 })) }; }
const merge = (...ms) => { const o = { polys: [], paths: [], dots: [], lines: [], labels: [] }; for (const m of ms) for (const k of Object.keys(o)) if (m && m[k]) o[k].push(...m[k]); return o; };
/** the plan before a run (or while drawing): the site, what has been drawn, the sketch in progress */
export function preview(ctx, fit) { const ST = ctx.ST, S = sceneOf(ctx), box = boxOf(ST, S), id = ST.id, drawn = { polys: [], paths: [], dots: [], labels: [] };
  if (id === VEH) { ST.va.routes.forEach((r, i) => { if (r.pts.length >= 2 && (i === 0 ? taskOf(ctx) === 'draw' : r.on)) { drawn.paths.push({ pts: r.pts, col: RCOL[i], w: 0.1, dash: [0.6, 0.4], al: 0.9, tag: 'route' }); drawn.dots.push({ p: r.pts[0], col: RCOL[i], r: 0.5, label: String(i + 1), al: 1, ring: true }); } });
    ST.va.drawn.forEach((P) => drawn.polys.push({ pts: P, fill: '#fca5a5', fal: 0.5, col: '#b91c1c', w: 0.06, tag: 'drawn' }));
    // (2026-11-28) while a route is being drawn: the vehicle driven along it so far (draft), its swept path, and any corner too tight
    const sk = ST.sk; if (sk && sk.kind === 'route' && sk.pts.length >= 2) { try { const v = vehOf(ST, sk.target), r = SP.simulate(v, { pts: sk.pts, radii: [], reverse: [] }, { quality: 'draft', obstacles: obstaclesFor(ctx).obstacles, clearance: +ST.va.clear || 0.3 });
      if (r.ok) { for (const L of r.envelope.loops || []) drawn.polys.push({ pts: L, fill: '#fdba74', fal: 0.4, col: '#ea580c', w: 0.04, tag: 'livepath' });
        const at = (sv) => { let b = r.poses[0]; for (const q of r.poses) { if (Math.abs(q.s - sv) < Math.abs(b.s - sv)) b = q; } return [b.x, b.y]; };
        for (const x of r.infeasible || []) { const p = at((x.s0 + x.s1) / 2); drawn.dots.push({ p, col: '#dc2626', r: 0.8, label: '!', al: 1, ring: true, tag: 'livebad' }); drawn.polys.push({ pts: Array.from({ length: 16 }, (_, k) => [p[0] + 2.2 * Math.cos(k * Math.PI / 8), p[1] + 2.2 * Math.sin(k * Math.PI / 8)]), fill: '#fecaca', fal: 0.35, col: '#dc2626', w: 0.08, tag: 'livebad' }); drawn.labels.push({ p: [p[0], p[1] + 1.4], text: x.why === 'corner' || x.why === 'uturn' ? 'too tight for this vehicle' : x.why === 'track' ? 'cannot follow the line here' : x.why, size: 0.5, col: '#b91c1c' }); }
        for (const c of r.collisions || []) drawn.labels.push({ p: c.at || at(c.s0 ?? 0), text: 'hits ' + (c.name || 'an obstacle'), size: 0.5, col: '#b91c1c' });
        ST.vaLive = { status: r.status, length: r.length, bad: (r.infeasible || []).length, hits: (r.collisions || []).length }; } } catch (e) { console.warn(e); } } else ST.vaLive = null; }
  if (id === PARK) parkInputsMarks(ST, drawn);
  show(ctx, box, merge(siteMarks(ST, S, box), drawn, id === VEH ? taskMarks(ctx) : null, sketchMarks(ST)), fit); }
function parkInputsMarks(ST, m) { const P = ST.pk; if (P.poly.length >= 2) m.paths.push({ pts: P.poly, closed: P.poly.length >= 3, col: '#111827', w: 0.12, al: 1, tag: 'parea' });
  P.holes.forEach((h) => m.polys.push({ pts: h, fill: '#f3f4f6', fal: 0.9, hatch: '#9ca3af', col: '#6b7280', w: 0.05, tag: 'hole' }));
  if (P.kind === 'underground') P.ramps.forEach((h) => m.polys.push({ pts: h, fill: '#fde68a', fal: 0.8, hatch: '#b45309', col: '#b45309', w: 0.06, tag: 'ramp' }));
  P.ent.forEach((p, i) => m.dots.push({ p, col: '#16a34a', r: 0.6, label: 'E', al: 1, ring: true, tag: 'entrance' + i })); }

// ---- drawing by clicks on the plan: routes, areas, holes, ramps, obstacles; one click for an entrance ----
export function sketchStart(ctx, kind, target) { const ST = ctx.ST; ST.sk = { kind, pts: [], target }; arm(ctx); ctx.drawStudy(); preview(ctx); }
function arm(ctx) { const ST = ctx.ST, panes = ctx.views2(); const f = (pt) => { panes.forEach((w) => w.pickPoint?.(null)); const sk = ST.sk; if (!sk) return; const q = snap(pt);
    if (sk.kind === 'entrance') { ST.pk.ent.push(q); ST.sk = null; save(ST); ctx.drawStudy(); preview(ctx); return; }
    if (sk.kind === 'tr') { sk.pts.push(q); if (sk.pts.length >= 2) { ST.va.tr = sk.pts.slice(0, 2); ST.sk = null; save(ST); ctx.drawStudy(); preview(ctx); return; } arm(ctx); ctx.drawStudy(); preview(ctx); return; }
    if (sk.kind === 'thr') { sk.pts.push(q); if (sk.pts.length >= 2) { ST.va.thr = sk.pts.slice(0, 2); ST.sk = null; save(ST); ctx.drawStudy(); preview(ctx); return; } arm(ctx); ctx.drawStudy(); preview(ctx); return; }
    // (2026-11-28) moving a point of a drawn route: a click near one picks it, the next click puts it there; the route is driven again
    if (sk.kind === 'movept') { const r = ST.va.routes[sk.target];
      if (sk.k == null) { let k = -1, bd = 4; r.pts.forEach((p, i) => { const d = G.dist(p, q); if (d < bd) { bd = d; k = i; } }); if (k < 0) { ST.saMsg = 'No point of the route there: click on one of its points.'; ctx.drawStudy(); arm(ctx); return; } sk.k = k; sk.pts = [r.pts[k]]; ST.saMsg = `Point ${k + 1} picked: click where it goes.`; arm(ctx); ctx.drawStudy(); preview(ctx); return; }
      r.pts = r.pts.map((p, i) => (i === sk.k ? q : p)); ST.sk = null; ST.saMsg = ''; save(ST); ctx.drawStudy(); preview(ctx); if (ST.res) ctx.run?.(); return; }
    if (sk.kind === 'pickstall') { ST.sk = null; const o = ST.pkLast, s = o && o.stalls.find((x) => x.valid && G.inPoly(q, x.footprint)); ST.pk.sel = s ? s.id : null; if (!s) ST.pkMsg = 'No stall there: click inside a stall of the layout.'; else ST.pkMsg = ''; ctx.drawStudy(); if (ST.res) ctx.paintRes(ST.res); return; }
    sk.pts.push(q); arm(ctx); ctx.drawStudy(); preview(ctx); };
  panes.forEach((w) => w.pickPoint?.(f)); }
export function sketchEnd(ctx, ok) { const ST = ctx.ST, sk = ST.sk; ST.sk = null; ctx.views2().forEach((w) => w.pickPoint?.(null)); let err = '';
  if (ok && sk) { const P = sk.pts;
    if (sk.kind === 'route') { if (P.length < 2) err = 'A route needs at least two points.'; else { const r = ST.va.routes[sk.target]; r.pts = P; r.rev = P.slice(1).map(() => false); r.radii = P.map(() => null); if (sk.target === 1) r.on = true; } }
    else if (P.length < 3) err = 'An area needs at least three points.';
    else { const C = G.clean(P); if (!C) err = 'That outline has no area.'; else if (G.selfCrossing(C)) err = 'That outline crosses itself: draw it again without crossing.';
      else if (sk.kind === 'vobs') ST.va.drawn.push(C); else if (sk.kind === 'parea') ST.pk.poly = C; else if (sk.kind === 'phole') ST.pk.holes.push(C); else if (sk.kind === 'pramp') ST.pk.ramps.push(C); } }
  ST.saMsg = err; save(ST); ctx.drawStudy(); if (ST.res) ctx.paintRes(ST.res); else preview(ctx); }
const sketchBar = (ST, esc) => { const sk = ST.sk; if (!sk) return ''; const what = { route: 'the route: the start first, then each turn, then the end', thr: 'where the vehicle comes in, then where it leaves (two clicks, each near a road)', tr: 'where the vehicle stands on the road, then a point ahead of it (two clicks)', vobs: 'the obstacle’s outline', parea: 'the parking area’s outline', phole: 'the outline of an area to keep free', pramp: 'the ramp’s outline', entrance: 'the entrance, where cars come in (one click)', pickstall: 'the stall to edit', movept: sk.k == null ? 'a point of the route to move' : 'where the point goes' }[sk.kind];
  return `<div class="sp-sfpick sp-sketch"><b>Click ${esc(what)} on the plan</b><p class="sp-note">${sk.pts.length} point${sk.pts.length === 1 ? '' : 's'} · snapped to 0.1 m</p><div class="sp-acts sp-acts1">${['entrance', 'pickstall', 'thr', 'tr'].includes(sk.kind) ? '' : `<button type="button" class="btn sm primary" data-sa="finish">Finish</button><button type="button" class="btn sm" data-sa="undo" ${sk.pts.length ? '' : 'disabled'}>Undo point</button>`}<button type="button" class="btn sm" data-sa="cancel">Cancel</button></div></div>`; };

// ---- the cards' settings ----
export function inputsHTML(ctx) { const { ST, esc } = ctx; return ST.id === VEH ? vehInputs(ctx) : parkInputs(ctx); void esc; }
const num = (attr, val, ph, step = 0.1) => `<input class="sp-in sp-num" type="number" step="${step}" ${attr} value="${val ?? ''}" placeholder="${ph ?? ''}">`;
const chk = (attr, on, label) => `<label class="sp-chk"><input type="checkbox" ${attr} ${on ? 'checked' : ''}> ${label}</label>`;
function vehInputs(ctx) { const { ST, esc, fmt } = ctx, A = ST.va, i = A.cur, R = A.routes[i], v = vehOf(ST, i), errs = V.check(v), list = V.all();
  const len = R.pts.length >= 2 ? G.plLength(R.pts) : 0;
  const auto = i === 0 && taskOf(ctx) !== 'draw';
  return `${sketchBar(ST, esc)}${ST.saMsg ? `<p class="sp-note sp-warn">${esc(ST.saMsg)}</p>` : ''}${i === 0 ? taskHTML(ctx) : ''}
    <div class="sp-tabs" role="tablist">${A.routes.map((r, k) => `<button type="button" role="tab" data-va-route="${k}" aria-selected="${k === i}">Route ${k + 1}${k && !r.on ? ' (off)' : ''}</button>`).join('')}</div>
    ${i === 1 ? chk('data-va="on2"', R.on, 'Check a second vehicle on its own route (at the same time, or later)') : ''}
    <p class="sp-flabel">Vehicle</p><select class="sp-sel" data-va="veh">${list.map((x) => `<option value="${esc(x.id)}" ${x.id === R.veh ? 'selected' : ''}>${esc(x.name)}${x.custom ? ' · mine' : x.source ? '' : ' · typical'}</option>`).join('')}<option value="custom" ${R.veh === 'custom' ? 'selected' : ''}>Custom vehicle…</option></select>
    <details class="sp-adv" data-adv="va-params" ${ST.advOpen['va-params'] ? 'open' : ''}><summary>Vehicle dimensions${A.prof[i] ? ' <i class="sp-dot"></i><span class="sp-dotl">changed</span>' : ''}</summary>
      <table class="sp-codesum sp-vehtab"><tbody>${PARAMS.map(([k, n, u]) => `<tr><td>${n}</td><td>${num(`data-va-p="${k}"`, v[k])}</td><td>${u}</td></tr>`).join('')}${v.kind === 'artic' ? TPARAMS.map(([k, n, u]) => `<tr><td>${n}</td><td>${num(`data-va-t="${k}"`, v.trailer[k])}</td><td>${u}</td></tr>`).join('') : ''}</tbody></table>
      <p class="sp-note">Turning radius at full lock ${fmt(V.rMin(v), 2)} m (rear axle), outer front corner ${fmt(V.rOuter(v), 2)} m. ${esc(V.PRESET_NOTE)}</p>
      ${errs.length ? `<p class="sp-note sp-warn">${esc(errs.join('; '))}</p>` : ''}<div class="sp-acts sp-acts1"><button type="button" class="btn sm" data-va="savecustom">Save as my vehicle</button>${A.prof[i] ? '<button type="button" class="btn sm" data-va="resetprof">Back to the preset</button>' : ''}</div></details>
    <div class="sp-drawsec" ${auto ? 'hidden' : ''}><p class="sp-flabel">Route ${i + 1}</p><p class="sp-note">${R.pts.length >= 2 ? `${R.pts.length} points, ${fmt(len, 1)} m along the drawn line${R.rev.some(Boolean) ? `, ${R.rev.filter(Boolean).length} reversing segment${R.rev.filter(Boolean).length === 1 ? '' : 's'}` : ''}. The rear axle follows it; each corner is driven as an arc of 1.25 × its least radius (less where the segments leave no room), or the radius you set.` : 'Not drawn yet.'}</p>
    <div class="sp-acts sp-acts1"><button type="button" class="btn sm primary" data-va="draw">${R.pts.length ? 'Draw again' : 'Draw route'}</button>${R.pts.length ? '<button type="button" class="btn sm" data-va="movept">Move a point</button><button type="button" class="btn sm" data-va="clearroute">Clear</button>' : ''}</div>
    ${R.pts.length >= 2 ? `<details class="sp-adv" data-adv="va-segs" ${ST.advOpen['va-segs'] ? 'open' : ''}><summary>Segments and corners</summary><table class="sp-codesum"><tbody>${R.pts.slice(1).map((p, k) => `<tr><td>Segment ${k + 1}, ${fmt(G.dist(R.pts[k], p), 1)} m</td><td>${chk(`data-va-rev="${k}"`, R.rev[k], 'reversing')}</td></tr>${k + 2 < R.pts.length ? `<tr><td>Corner ${k + 1} radius</td><td>${num(`data-va-rad="${k + 1}"`, R.radii[k + 1], 'auto')} m</td></tr>` : ''}`).join('')}</tbody></table></details>` : ''}
    </div>
    <div class="sp-kv"><span>Speed</span><b>${num('data-va="speed"', R.speed, v.speed, 1)} km/h</b></div>${i === 1 ? `<div class="sp-kv"><span>Starts after route 1 by</span><b>${num('data-va="delay"', R.delay, 0, 1)} s</b></div>` : ''}
    <p class="sp-flabel">Obstacles</p>${chk('data-va-obs="proposed"', A.obs.proposed, 'The proposed buildings')}${chk('data-va-obs="context"', A.obs.context, 'The site’s buildings')}${chk('data-va-obs="parking"', A.obs.parking, `Parked cars in the parking layout${ST.pkLast ? ` (option ${esc(ST.pkLast.label)}, ${ST.pkLast.total} stalls)` : ' (none generated yet)'}`)}${chk('data-va-obs="columns"', A.obs.columns, 'Columns of the structure grid')}${chk('data-va-obs="drawn"', A.obs.drawn, `Drawn obstacles (${A.drawn.length})`)}
    <div class="sp-acts sp-acts1"><button type="button" class="btn sm" data-va="drawobs">Draw an obstacle</button>${A.drawn.length ? '<button type="button" class="btn sm" data-va="clearobs">Clear drawn</button>' : ''}</div>
    <div class="sp-kv"><span>Clearance to keep</span><b>${num('data-va="clear"', A.clear, 0.3, 0.05)} m</b></div>
    ${chk('data-va="avoid"', A.avoid !== false, 'Drive round obstacles the drawn route runs into')}<p class="sp-note">Where the drawn line hits an obstacle, a way round it the vehicle can drive is found (turns no tighter than its least radius, the clearance kept) and driven instead; the drawn line stays on the plan for comparison.</p>`; }
function parkInputs(ctx) { const { ST, esc } = ctx, P = ST.pk, U = P.kind === 'underground';
  const catRow = (c, k) => `<tr><td>${chk(`data-pk-cat="${k}" data-k="enabled"`, c.enabled, esc(c.name))}</td><td>${num(`data-pk-cat="${k}" data-k="w"`, c.w, '', 0.05)}</td><td>${num(`data-pk-cat="${k}" data-k="l"`, c.l, '', 0.05)}</td><td>${c.accessible ? num(`data-pk-cat="${k}" data-k="count"`, c.count, 0, 1) + ' stalls' : P.mode === 'C' ? num(`data-pk-cat="${k}" data-k="share"`, c.share != null ? Math.round(c.share * 100) : '', 'rest', 1) + ' %' : ''}</td></tr>`;
  return `${sketchBar(ST, esc)}${ST.saMsg ? `<p class="sp-note sp-warn">${esc(ST.saMsg)}</p>` : ''}
    <div class="sp-tabs" role="tablist">${[['surface', 'Surface parking'], ['underground', 'Underground parking']].map(([k, n]) => `<button type="button" role="tab" data-pk-kind="${k}" aria-selected="${P.kind === k}">${n}</button>`).join('')}</div>
    <p class="sp-flabel">Parking area</p><div class="sp-tabs" role="tablist">${[['draw', 'Drawn'], ['boundary', 'Site boundary'], ['around', 'Around the building']].map(([k, n]) => `<button type="button" role="tab" data-pk-area="${k}" aria-selected="${P.area === k}">${n}</button>`).join('')}</div>
    <p class="sp-note">${P.area === 'draw' ? (P.poly.length >= 3 ? `Drawn: ${ctx.fmt(Math.abs(G.area(P.poly)))} m².` : 'Draw the area’s outline on the plan.') : P.area === 'boundary' ? 'The site boundary of the site data.' : 'The drawn area (or the site boundary) less the proposed buildings.'}</p>
    <div class="sp-acts sp-acts1">${P.area !== 'boundary' ? `<button type="button" class="btn sm primary" data-pk="drawarea">${P.poly.length ? 'Draw again' : 'Draw area'}</button>` : ''}<button type="button" class="btn sm" data-pk="drawhole">Keep an area free</button>${U ? '<button type="button" class="btn sm" data-pk="drawramp">Draw a ramp</button>' : ''}${P.holes.length || P.ramps.length ? '<button type="button" class="btn sm" data-pk="clearholes">Clear those</button>' : ''}</div>
    <p class="sp-flabel">Entrances</p><p class="sp-note">${P.ent.length ? `${P.ent.length} set (green E on the plan): aisles are kept only where a car from one can reach them.` : 'Set where cars come in: one click at the area’s edge.'}</p><div class="sp-acts sp-acts1"><button type="button" class="btn sm" data-pk="addent">Add an entrance</button>${P.ent.length ? '<button type="button" class="btn sm" data-pk="clearent">Clear</button>' : ''}</div>
    ${U ? `<p class="sp-note">Underground: the columns of the Structure grid, the stairs and lifts (as cores) and the ramps drawn here are obstacles; walls kept ${num('data-pk="wall"', P.wall, 0.3, 0.05)} m clear.</p>` : `<div class="sp-kv"><span>Setback from the area’s edge</span><b>${num('data-pk="setback"', P.setback, 0, 0.1)} m</b></div>`}
    <p class="sp-flabel">Stall types</p><table class="sp-codesum sp-pktab"><thead><tr><th>Type</th><th>Width</th><th>Length</th><th>${P.mode === 'C' ? 'Share' : ''}</th></tr></thead><tbody>${P.cats.map(catRow).join('')}</tbody></table>
    <div class="sp-kv"><span>Sizes from</span><b><select class="sp-sel" data-pk="std">${Object.values(PK.STANDARDS).map((x) => `<option value="${x.id}" ${P.std === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></b></div>
    <p class="sp-note">${esc((PK.STANDARDS[P.std] || PK.STANDARDS.eu).src)}. Sizes edited in the table are your own; compact, large and EV sizes are assumptions. Accessible stalls include their access aisle (blue hatch), shared by two side by side.</p>
    <div class="sp-kv"><span>Stall angle</span><b><select class="sp-sel" data-pk="angle">${[90, 60, 45, 30].map((a) => `<option value="${a}" ${+P.angle === a ? 'selected' : ''}>${a}°</option>`).join('')}</select></b></div>
    <div class="sp-kv"><span>Aisle width</span><b>${num('data-pk="aisle"', P.aisle, PK.aisleFor(+P.angle, P.oneWay, P.std), 0.1)} m</b></div>${chk('data-pk="oneway"', P.oneWay, 'One-way aisles (in loops; angled stalls lean with the traffic)')}
    ${chk('data-pk="dead"', P.deadEnds !== 'allow', 'A turnaround at every dead-end aisle')}${chk('data-pk="islends"', P.islandEnds !== false, 'Islands at the ends of each row')}
    <div class="sp-kv"><span>Landscape island every</span><b><select class="sp-sel" data-pk="islevery">${[[0, 'none'], [10, '10 stalls'], [15, '15 stalls'], [20, '20 stalls']].map(([v, n]) => `<option value="${v}" ${+P.islandEvery === v ? 'selected' : ''}>${n}</option>`).join('')}</select></b></div>
    ${chk('data-pk="ada"', P.adaAuto !== false, 'Accessible spaces raised to the 2010 ADA count (208.2), nearest the building’s doors')}
    ${chk('data-pk="cars"', P.cars !== false, 'Parked cars in 3D (an illustration)')}<div class="sp-kv"><span>Occupancy shown</span><b><select class="sp-sel" data-pk="occ">${[[0.5, '50 %'], [0.85, '85 %'], [1, '100 %']].map(([v, n]) => `<option value="${v}" ${Math.abs((Number.isFinite(+P.occ) ? +P.occ : 0.85) - v) < 1e-6 ? 'selected' : ''}>${n}</option>`).join('')}</select></b></div>
    <p class="sp-flabel">Goal</p><div class="sp-tabs" role="tablist">${[['A', 'Most stalls'], ['B', 'Large first'], ['C', 'Target mix'], ['D', 'Options']].map(([k, n]) => `<button type="button" role="tab" data-pk-mode="${k}" aria-selected="${P.mode === k}">${n}</button>`).join('')}</div>
    <p class="sp-note">${{ A: 'As many stalls as the rows hold, of the narrowest type enabled.', B: 'As many of the first type in the list as the rows hold, then the next in what is left.', C: 'The shares set above, each within one stall, with the most stalls that meets them.', D: 'Distinct layouts to compare, ranked by the number of stalls.' }[P.mode]}</p>
    <div class="sp-kv"><span>Seed</span><b>${num('data-pk="seed"', P.seed, 1, 1)}</b></div>${P.locked.length ? `<p class="sp-note">${P.locked.length} locked stall${P.locked.length === 1 ? '' : 's'} kept when the rest is generated.</p>` : ''}`; }

// ---- obstacles for a vehicle ----
function obstaclesFor(ctx) { const ST = ctx.ST, A = ST.va, S = sceneOf(ctx), out = [], src = [];
  if (A.obs.proposed) { S.proposed.forEach((m, i) => out.push({ id: 'bld' + i, kind: 'building', name: m.level ? `the proposed building (${m.level})` : 'the proposed building', poly: m.outer })); if (S.proposed.length) src.push(`${S.proposed.length} proposed footprint${S.proposed.length === 1 ? '' : 's'}`); }
  // imported models (2026-12-02): an OBJ, 3DM or other mesh is part of the proposal too; it was left out, so a route through it showed
  // no collision while the vehicle drove through it in the 3D. Its footprint cells (all of one file under one id, so it is one obstacle)
  if (A.obs.proposed) { let F = []; try { F = ctx.ws().importFootprints?.() || []; } catch { } F.forEach((f) => out.push({ id: 'imp:' + f.imp, kind: 'building', name: f.name ? `the imported model ${f.name}` : 'the imported model', poly: f.outer })); const nI = new Set(F.map((f) => f.imp)).size; if (nI) src.push(`${nI} imported model${nI === 1 ? '' : 's'}`); }
  if (A.obs.context) { S.context.forEach((m, i) => out.push({ id: 'ctx' + i, kind: 'building', name: m.ref ? `site building ${m.ref}` : 'a site building', poly: m.outer })); if (S.context.length) src.push(`${S.context.length} site building${S.context.length === 1 ? '' : 's'}`); }
  if (A.obs.parking && ST.pkLast) { const s = ST.pkLast.stalls.filter((x) => x.valid); s.forEach((x) => out.push({ id: 'stall:' + x.id, kind: 'stall', name: `stall ${x.id.slice(1)} (${x.name})`, poly: x.footprint })); src.push(`${s.length} parked stalls (option ${ST.pkLast.label})`); }
  if (A.obs.columns) { const C = ctx.columns(); C.forEach((c, i) => { const h = (c.size || 0.4) / 2; out.push({ id: 'col' + i, kind: 'column', name: `column ${c.axis || i + 1}`, poly: [[c.x - h, c.y - h], [c.x + h, c.y - h], [c.x + h, c.y + h], [c.x - h, c.y + h]] }); }); if (C.length) src.push(`${C.length} columns`); }
  if (A.obs.drawn) { A.drawn.forEach((P, i) => out.push({ id: 'drawn' + i, kind: 'drawn', name: `drawn obstacle ${i + 1}`, poly: P })); if (A.drawn.length) src.push(`${A.drawn.length} drawn obstacle${A.drawn.length === 1 ? '' : 's'}`); }
  const complete = S.context.length > 0 || A.drawn.length > 0;
  return { obstacles: out, complete, src, S }; }

// ---- the runs ----
export async function compute(ctx) { return ctx.ST.id === VEH ? computeVeh(ctx) : computePark(ctx); }
// one vehicle on one route (2026-11-25, shared by the run and Try every vehicle): route 1 from the task chosen (the planner finds the
// drive between the ends it gives, keeping to the roads), or the route drawn (driven as drawn, round obstacles where it hits one)
async function driveOne(ctx, v, i, obstacles, so, roads) { const ST = ctx.ST, A = ST.va, r = A.routes[i], yieldUI = () => new Promise((res) => setTimeout(res, 0));
  if (i === 0 && taskOf(ctx, roads) !== 'draw') { const T = taskEnds(ctx, v); if (T.error) return { ok: false, error: T.error };
    const art = v.kind === 'artic', rev = A.rev !== false;
    if (T.reverse && !rev) return { ok: false, error: `${T.what} needs reversing: tick Allow reversing` };
    // (2026-11-26) planned in the background (route-worker.js): the page keeps answering, the card shows how far the search has got and
    // Stop ends it; a semi-trailer backing up to a door is planned as a pull-out from the door driven the other way (route-plan.js)
    const sig = (RUN.ctl ||= new AbortController()).signal, said = (n) => { ST.progress = `finding the route for the ${v.name.toLowerCase()}: ${Math.round(n).toLocaleString('en')} positions tried`; const e = document.querySelector('.sp-studycard .sp-stage.run .sp-note'); if (e) e.textContent = ST.progress; const e2 = document.querySelector('.sp-studycard .sp-vaprog'); if (e2) e2.textContent = `${Math.round(n).toLocaleString('en')} positions tried`; };
    const plan = (E) => art && E.back ? planAsync('planBackIn', [v, { start: T.start, via: T.via, vias: T.vias, viaHeading: T.viaHeading, end: E }, obstacles, { clearance: +A.clear || 0.3, roads, maxExpand: 60000 }], { onProgress: said, signal: sig })
      : planAsync('planAround', [v, { pts: [T.start.p, E.p] }, obstacles, { clearance: +A.clear || 0.3, startHeading: T.start.heading, goalHeading: E.heading, goalTol: 0.3, roads, roadsOnly: !!T.roadsOnly, reverse: rev, maxExpand: T.reverse ? 150000 : 60000 }], { onProgress: said, signal: sig });
    await yieldUI(); let pl = await plan(T.end); if (!pl.ok && T.alt && !T.alt.error) { const p2 = await plan(T.alt.end); if (p2.ok) { pl = p2; T.end = T.alt.end; } }   // stopping facing the other way along the wall
    if (!pl.ok) { const room = T.end.back && T.door ? SR.roomInFront(T.door, [Math.cos(T.end.heading), Math.sin(T.end.heading)], obstacles) : null, vl = V.overallLength(v);   // (2026-11-26) backing up: how much room there is in front of the door
      return { ok: false, error: `no drivable route ${T.what} for the ${v.name.toLowerCase()}: ${pl.error}${pl.closest && Number.isFinite(pl.gap) ? `; it gets to within ${pl.gap.toFixed(1)} m of the end` : ''}${room && Number.isFinite(room.d) ? `; in front of the door there are ${room.d.toFixed(1)} m to ${room.name}, for a vehicle ${vl.toFixed(1)} m long` : ''}`, closest: pl.closest, task: T }; }
    const out = SP.simulate(v, { pts: [T.start.p, T.end.p], planned: pl.path, heading0: pl.heading0 }, so); if (!out.ok) return out;
    const lp = out.poses.at(-1), endGap = Math.hypot(lp.x - T.end.p[0], lp.y - T.end.p[1]), endTurn = Math.abs(Math.atan2(Math.sin(lp.th - T.end.heading), Math.cos(lp.th - T.end.heading))) * 180 / Math.PI;   // how near the stop asked it ends
    out.auto = { what: T.what, length: pl.length, onRoad: pl.onRoad, under: !!pl.underClearance, end: T.end, start: T.start, cusps: pl.cusps || 0, reverseLength: pl.reverseLength || 0, endGap, endTurn, trailerSeam: pl.trailerSeam, pullOut: pl.method === 'pull-out reversed', artRev: art && (pl.reverseLength || 0) > 0 }; out.drawnPts = null; return out; }
  if (r.pts.length < 2) return { ok: false, error: 'Draw a route first: Draw route, click the start, each turn and the end on the plan, then Finish.' };
  let out = SP.simulate(v, { pts: r.pts, radii: r.radii, reverse: r.rev }, so);
  // the drawn route runs into an obstacle: a way round it, driven instead (2026-11-18); none found: the drawn route as driven, and why
  if (out.ok && out.collisions.length && A.avoid !== false) { const hitBy = [...new Set(out.collisions.map((c) => c.name))];
    if (r.rev.some(Boolean)) out.planFail = 'a route with reversing is driven as drawn'; else { await yieldUI(); const pl = await planAsync('planAround', [v, { pts: r.pts }, obstacles, { clearance: +A.clear || 0.3 }], { signal: (RUN.ctl ||= new AbortController()).signal });
      if (pl.ok) { const o2 = SP.simulate(v, { pts: r.pts, planned: pl.path }, so); if (o2.ok) { o2.planned = { length: pl.length, drawn: SP.plLength ? SP.plLength(r.pts) : 0, hitBy, under: !!pl.underClearance, moved: pl.moved || [] }; out = o2; } } else out.planFail = pl.error; }
    out.hitBy = hitBy; }
  out.drawnPts = r.pts; return out; }
async function computeVeh(ctx) { const ST = ctx.ST, A = ST.va, use = A.routes.map((r, i) => ({ r, i })).filter(({ r, i }) => i === 0 || (r.on && r.pts.length >= 2));
  const { obstacles, complete, src, S } = obstaclesFor(ctx), q = QK(ctx.qualOf().k), runs = [], roads = roadsOf(S); ST.vaAll = null; RUN.ctl = new AbortController();
  for (const { r, i } of use) { const v = vehOf(ST, i), e = V.check(v); if (e.length) throw Error(`Route ${i + 1} (${v.name}): ${e.join('; ')}.`);
    await new Promise((res) => setTimeout(res, 0)); const so = { quality: q, obstacles, clearance: +A.clear || 0.3, speed: +r.speed || v.speed, delay: i ? +r.delay || 0 : 0, complete };
    const out = await driveOne(ctx, v, i, obstacles, so, roads);
    if (!out.ok) throw Error(`Route ${i + 1}: ${out.error}.`); out.routeNo = i; out.col = RCOL[i]; runs.push(out); }
  const pair = runs.length === 2 ? SP.pairConflict(runs[0], runs[1]) : null;
  ST.vehLast = { pk: ST.pkLast && ST.pkLast.sig, runs: runs.map((x) => ({ route: x.routeNo + 1, vehicle: x.vehicle.name, stalls: [...new Set([...x.collisions, ...x.tooNear].filter((c) => /^stall:/.test(c.id)).map((c) => c.id.slice(6)))] })) };
  return vehResult(ctx, runs, pair, obstacles, src, S); }
// Try every vehicle (2026-11-25): route 1 with each preset in turn; which can make it, and how close each comes
async function tryAll(ctx) { const ST = ctx.ST, A = ST.va; if (ST.busy || ST.vaAll?.busy) return; const { obstacles, complete, S } = obstaclesFor(ctx), roads = roadsOf(S), list = V.PRESETS, rows = [];
  ST.vaAll = { busy: true, rows, n: list.length }; RUN.ctl = new AbortController(); ctx.drawStudy();
  for (const p of list) { const v = JSON.parse(JSON.stringify(p)), so = { quality: 'draft', obstacles, clearance: +A.clear || 0.3, speed: v.speed, delay: 0, complete };
    let out; try { out = await driveOne(ctx, v, 0, obstacles, so, roads); } catch (e) { out = { ok: false, error: e.message }; }
    if (RUN.ctl.signal.aborted) { ST.vaAll.stopped = true; break; }
    const row = { id: v.id, name: v.name, len: +V.overallLength(v).toFixed(2) };
    if (!out.ok) Object.assign(row, { result: 'No route', why: out.error });
    else Object.assign(row, { result: out.status === 'feasible' ? 'Feasible' : out.status === 'infeasible' ? 'Infeasible' : 'Not verified', clear: out.minClear ? +out.minClear.d.toFixed(2) : null, turn: Number.isFinite(out.rReached) ? +out.rReached.toFixed(2) : null, swept: +out.swept.toFixed(1), why: out.reasons[0] || '' });
    rows.push(row); ctx.drawStudy(); }
  ST.vaAll = { busy: false, rows, n: list.length, at: new Date().toISOString(), stopped: !!ST.vaAll.stopped }; ctx.drawStudy(); }
// the vehicle access sheet (2026-11-25): what the project report carries for this study, beside the 3D view that Add takes:
// the plan drawing (from the same CAD layers as the DXF), the route and its moves, every vehicle's result, the conflicts, the vehicles
async function accessSheet(ctx, runs, pair, src, layers) { const ST = ctx.ST, f2 = (x, d = 2) => (Number.isFinite(x) ? (+x).toFixed(d) : '–');
  const title = `Vehicle access · ${runs.map((r) => r.vehicle.name).join(' and ')}${runs[0].auto ? ' · ' + runs[0].auto.what : ''}`;
  // the plan drawing: the route's surroundings only (20 m round the swept envelope), not the whole site
  const env = runs.flatMap((r) => r.envelope.loops.flat()), eb = G.bbox(env.length ? env : [[0, 0]]), cx = (eb.x0 + eb.x1) / 2, cy = (eb.y0 + eb.y1) / 2, hw = Math.max((eb.x1 - eb.x0) / 2 + 15, ((eb.y1 - eb.y0) / 2 + 15) * 1.4), hh = hw / 1.4, bb = { x0: cx - hw, y0: cy - hh, x1: cx + hw, y1: cy + hh };   // landscape, 15 m round the envelope
  const L2 = layers().map((l) => ({ ...l, items: (l.items || []).filter((it) => it.pts && it.pts.length && G.boxesMeet(G.bbox(it.pts), bb, 0)), texts: (l.texts || []).filter((t) => t.p[0] >= bb.x0 && t.p[0] <= bb.x1 && t.p[1] >= bb.y0 && t.p[1] <= bb.y1) }));
  const svg = CAD.svg(L2, { title, box: bb, note: 'Kinematic screening for early design; not a certified swept-path or fire-access study.' });
  const plan = await new Promise((res) => { const img = new Image(); img.onload = () => { const W = 1800, H = Math.round(W * (img.height / img.width || 0.7)), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.drawImage(img, 0, 0, W, H); c.toBlob((b) => res(b), 'image/jpeg', 0.92); }; img.onerror = () => res(null); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
  const tables = [{ title: 'Route and moves', head: ['Route', 'Vehicle', 'Result', 'Length', 'Moves', 'Reversing', 'Least clearance'], widths: [0.1, 0.24, 0.12, 0.11, 0.17, 0.11, 0.15],
    rows: runs.map((r) => [String(r.routeNo + 1), r.vehicle.name, r.status === 'feasible' ? 'Feasible' : r.status === 'infeasible' ? 'Infeasible' : 'Not verified', f2(r.length, 1) + ' m', r.cusps ? `${r.moves} (${r.cusps} change${r.cusps === 1 ? '' : 's'} of direction)` : '1 (forward)', f2(r.reverseLength || 0, 1) + ' m', r.minClear ? `${f2(r.minClear.d)} m to ${r.minClear.name}` : '–']),
    note: runs[0].auto ? `Route found from the site: ${runs[0].auto.what}.` : 'Route drawn on the plan.' }];
  if (ST.vaAll && !ST.vaAll.busy && ST.vaAll.rows.length) tables.push({ title: 'Every vehicle on this route', head: ['Vehicle', 'Length', 'Result', 'Least clearance', 'Why it fails'], widths: [0.28, 0.1, 0.13, 0.15, 0.34], rows: ST.vaAll.rows.map((r) => [r.name, f2(r.len, 1) + ' m', r.result, r.clear != null ? f2(r.clear) + ' m' : '–', r.result === 'Feasible' ? '' : r.why || '']), note: 'Each preset driven on route 1 the same way (draft quality).' });
  const conf = runs.flatMap((r) => [...r.collisions.map((c) => [c, 'collision', r]), ...r.tooNear.map((c) => [c, 'under the clearance', r])]);
  tables.push({ title: 'Conflicts', head: ['Obstacle', 'Kind', 'Route', 'From', 'To'], widths: [0.4, 0.22, 0.12, 0.13, 0.13], rows: conf.length ? conf.map(([c, k, r]) => [c.name, k, String(r.routeNo + 1), f2(c.s0, 1) + ' m', f2(c.s1, 1) + ' m']) : [['None against the obstacles checked', '', '', '', '']], note: `Obstacles checked: ${src.join(', ') || 'none'}. Clearance kept: ${f2(+ST.va.clear || 0.3)} m.${pair && pair.simultaneous.length ? ' The two vehicles meet: one must wait.' : ''}` });
  tables.push({ title: 'Vehicle data', head: ['Vehicle', 'Length', 'Width', 'Wheelbase', 'Overhangs (front / rear)', 'Steering', 'Least radius (rear axle)'], widths: [0.24, 0.1, 0.09, 0.11, 0.18, 0.1, 0.18], rows: runs.map((r) => { const v = r.vehicle; return [V.vehLabel(v), f2(V.overallLength(v)) + ' m', f2(v.width) + ' m', f2(v.wheelbase) + ' m', `${f2(v.frontOverhang)} / ${f2(v.rearOverhang)} m`, f2(v.steer, 1) + '°', f2(V.rMin(v)) + ' m']; }), note: V.PRESET_NOTE });
  const notes = ['A kinematic screening at low speed: tyre slip and dynamics are not modelled; check the design vehicle the authority requires.', ...(runs.some((r) => r.auto) ? ['Roads are OpenStreetMap centrelines with a width: kerbs, lanes and turn restrictions are not known; a found route is one way in, not the only one.'] : []), ...(runs.some((r) => r.cusps) ? [(runs.some((r) => r.auto && r.auto.artRev) ? 'A semi-trailer backing up follows a path planned as a pull-out driven backwards, its trailer within 0.6 × the articulation limit, as a driver keeping it on the line would; backing one is a skilled manoeuvre. ' : '') + 'The moves shown assume a driver who stops to turn the wheel at each change of direction.'] : [])];
  return { title, tables, notes, noLegend: true, picturesFirst: plan ? [{ label: 'Plan drawing', blob: plan }] : [] }; }
const tryAllHTML = (ctx) => { const { ST, esc, fmt } = ctx, T = ST.vaAll;
  const head = `<p class="sp-flabel">Every vehicle on this route</p>`;
  if (!T) return `${head}<p class="sp-note">Which vehicles can make it: each preset driven on route 1 the same way (draft quality).</p><div class="sp-acts sp-acts1"><button type="button" class="btn sm" data-va="tryall">Try every vehicle</button></div>`;
  const ok = T.rows.filter((r) => r.result === 'Feasible'), big = ok.slice().sort((a, b) => b.len - a.len)[0];
  return `${head}${T.busy ? `<p class="sp-note">Driving ${T.rows.length + 1} of ${T.n}… <span class="sp-vaprog"></span></p><div class="sp-acts sp-acts1"><button type="button" class="btn sm" data-va="tryallstop">Stop</button></div>` : `<p class="sp-note">${T.stopped ? `Stopped after ${T.rows.length} of ${T.n}: ` : ''}${ok.length} of ${T.stopped ? T.rows.length : T.n} make it${big ? `; the longest: ${esc(big.name)} (${fmt(big.len, 1)} m)` : ''}.</p>`}
    <table class="sp-codesum sp-vehall"><thead><tr><th>Vehicle</th><th>Length</th><th>Result</th><th>Least clearance</th></tr></thead><tbody>${T.rows.map((r) => `<tr data-vehall="${esc(r.id)}"><td>${esc(r.name)}</td><td>${fmt(r.len, 1)} m</td><td class="${r.result === 'Feasible' ? '' : 'sp-bad'}" title="${esc(r.why || '')}">${esc(r.result)}</td><td>${r.clear != null ? fmt(r.clear, 2) + ' m' : '–'}</td></tr>`).join('')}</tbody></table>
    ${T.busy ? '' : '<div class="sp-acts sp-acts1"><button type="button" class="btn sm" data-va="tryallcsv">Download CSV</button><button type="button" class="btn sm" data-va="tryall">Run again</button></div>'}`; };

function vehMarks(ctx, runs, obstacles, S, box, view, t) { const ST = ctx.ST, m = merge(siteMarks(ST, S, box, { ctxFill: '#e5e7eb', propFill: '#f3f4f6' }), runs.some((r) => r.auto) ? taskMarks(ctx) : null);
  const hit = new Map(); for (const r of runs) for (const o of r.perObstacle) { const c = hit.get(o.id); if (!c || o.d < c.d) hit.set(o.id, o); }
  for (const o of obstacles) { if (o.kind === 'building' && !hit.has(o.id) && view !== 'clear') continue; const h = hit.get(o.id), d = h ? h.d : Infinity, thr = +ST.va.clear || 0.3;
    const col = d <= 0 ? '#dc2626' : d < thr ? '#f59e0b' : view === 'clear' ? '#16a34a' : '#6b7280'; m.polys.push({ pts: o.poly, fill: d <= 0 ? '#fecaca' : o.kind === 'stall' ? '#e2e8f0' : o.kind === 'column' ? '#374151' : null, fal: d <= 0 ? 0.45 : 0.8, col, w: d < thr ? 0.16 : 0.05, tag: 'obstacle' });   // a hit obstacle: light red with a red edge
    if (view === 'clear' && Number.isFinite(d) && d < 5) m.labels.push({ p: G.centroid(o.poly), text: d <= 0 ? 'hit' : `${d.toFixed(2)} m`, col, size: 0.6 }); }
  for (const r of runs) { const col = r.col;
    for (const L of r.envelope.loops) { m.polys.push({ pts: L, fill: col, fal: 0.07, tag: 'envfill' }); m.paths.push({ pts: L, closed: true, col, w: 0.07, dash: [0.6, 0.35], al: 1, tag: 'envelope' }); }
    for (const [n, P] of Object.entries(r.tracks)) m.paths.push({ pts: P.filter((_, i) => i % 2 === 0), col: /^T/.test(n) ? '#475569' : '#111827', w: 0.03, thin: true, al: 0.75, tag: 'track' });
    if (view !== 'clear') for (const o of r.outlines) for (const B of o.bodies) m.polys.push({ pts: B, col: '#111827', w: 0.035, al: o.end ? 0.9 : 0.45, tag: 'outline' });
    m.paths.push({ pts: r.ref.path.filter((_, i) => i % 4 === 0).map((x) => x.p), col: '#64748b', w: 0.04, dash: [0.4, 0.3], al: 0.9, tag: 'ref' });
    if (r.planned && r.drawnPts) m.paths.push({ pts: r.drawnPts, col: '#94a3b8', w: 0.035, dash: [0.2, 0.25], al: 0.8, tag: 'drawn' });   // the line as drawn, under the way round
    for (const x of r.infeasible) { const seg = r.poses.filter((p) => p.sRef >= x.s0 - 0.01 && p.sRef <= x.s1 + 0.01).map((p) => [p.x, p.y]); if (seg.length > 1) m.paths.push({ pts: seg, col: '#f97316', w: 0.35, al: 0.75, tag: 'infeasible' }); }
    // direction arrows every 10 m of the route, start and end
    for (let s = 5; s < r.length; s += 10) { const k = r.poses.findIndex((p) => p.s >= s); if (k < 1) continue; const a = r.poses[k - 1], b = r.poses[Math.min(r.poses.length - 1, k + 8)]; m.lines.push({ a: [a.x, a.y], b: [b.x, b.y], col, w: 0.08, head: true, al: 0.9 }); }
    const p0 = r.poses[0], p1 = r.poses.at(-1); m.dots.push({ p: [p0.x, p0.y], col, r: 0.55, label: String(r.routeNo + 1), al: 1, ring: true }); m.labels.push({ p: [p1.x, p1.y + 1.4], text: 'End', col, size: 0.6 });
    if (r.minClear && r.minClear.d < 3) { m.dots.push({ p: r.minClear.at, col: r.minClear.d <= 0 ? '#dc2626' : r.minClear.d < (+ST.va.clear || 0.3) ? '#f59e0b' : '#16a34a', r: 0.4, al: 1, ring: true }); m.labels.push({ p: [r.minClear.at[0], r.minClear.at[1] + 1.1], text: r.minClear.d <= 0 ? 'collision' : `${r.minClear.d.toFixed(2)} m`, col: '#111827', size: 0.55 }); } }
  if (t != null) for (const r of runs) { const q = SP.poseAt(r, t); if (!q) continue; for (const B of SP.shapesAt(r.vehicle, q).bodies) m.polys.push({ pts: B, fill: r.col, fal: 0.55, col: '#111827', w: 0.08, tag: 'body' }); }
  return m; }
function vehResult(ctx, runs, pair, obstacles, src, S) { const { ST, esc, fmt } = ctx, box = (() => { const P = runs.flatMap((r) => r.envelope.loops.flat()); const b = G.bbox(P.length ? P : [[0, 0]]), pad = 12; return { x0: b.x0 - pad, y0: b.y0 - pad, x1: b.x1 + pad, y1: b.y1 + pad }; })();
  const paint = (r, fit, t) => { show(ctx, box, vehMarks(ctx, runs, obstacles, S, box, r.view, t), fit); if (t == null && typeof putVeh === 'function') putVeh(T0); };   // the vehicles stand at the start until played
  const meet = !!(pair && pair.simultaneous.length), worst = meet || runs.some((r) => r.status === 'infeasible') ? 'infeasible' : runs.some((r) => r.status === 'unverified') ? 'unverified' : 'feasible', SN = { feasible: 'Feasible', infeasible: 'Infeasible', unverified: 'Not verified' };
  // the vehicles in motion (2026-11-25): a continuous timeline, played in real time (the speed of each route), the static sheet
  // painted once and only the vehicles moving: in 2D their bodies, wheels and the wheel tracks driven so far; in 3D schematic models
  const T0 = Math.min(...runs.map((r) => r.poses[0].t)), T1 = Math.max(...runs.map((r) => r.poses.at(-1).t)), NF = 1001, tAt = (i) => T0 + (T1 - T0) * i / (NF - 1);
  const specs = runs.map((r) => VM.vehicleParts(r.vehicle, r.col));
  const vehAt = (t) => runs.map((r, k) => { const q = SP.poseAt(r, Math.min(Math.max(t, r.poses[0].t), r.poses.at(-1).t)); if (!q) return null; const S2 = SP.shapesAt(r.vehicle, q), P = r.poses;
    let n = 0; while (n < P.length && P[n].t <= t) n++; const step = Math.max(1, Math.round(n / 300)), trail = (T) => { const o = []; for (let j = 0; j < n; j += step) o.push(T[j]); if (n) o.push(T[n - 1]); return o; };
    const hot = r.collisions.some((c) => q.s >= c.s0 - 0.05 && q.s <= c.s1 + 0.05), hw = (nm) => (/^T/.test(nm) ? q.phi : /^F/.test(nm) ? q.th + q.delta : q.th);
    const trails = Object.entries(r.tracks).filter(([nm]) => /^(FL|FR|RL|RR|TL|TR)$/.test(nm)).map(([, T]) => trail(T));
    return { d2: { col: r.col, hot, bodies: S2.bodies, wheels: Object.entries(S2.wheels).map(([nm, p]) => [p[0], p[1], hw(nm)]), trails, front: { p: [q.x + Math.cos(q.th) * (r.vehicle.wheelbase + r.vehicle.frontOverhang), q.y + Math.sin(q.th) * (r.vehicle.wheelbase + r.vehicle.frontOverhang)], h: q.th } },
      d3: { key: 'veh' + r.routeNo + ':' + r.vehicle.id, parts: specs[k], x: q.x, y: q.y, th: q.th, phi: q.phi, delta: q.delta, s: q.u ?? q.s, hot, len: V.overallLength(r.vehicle) } }; }).filter(Boolean);
  const follow = { on: false }, putVeh = (t) => ctx.views2().forEach((w2) => w2.vehicles?.(vehAt(t), { follow: follow.on }));
  const timeline = { n: NF, cont: true, fps: (NF - 1) / Math.max(0.5, T1 - T0), hint: `▶ drives the route${runs.length > 1 ? 's' : ''} in real time (${fmt(T1 - T0, 0)} s)`,
    label: (i) => { const t = tAt(i); return runs.map((r) => { const q = SP.poseAt(r, t); return q ? `Route ${r.routeNo + 1}: ${fmt(q.s, 1)} m${q.dir < 0 ? ', reversing' : ''}, steering ${fmt(q.delta * 180 / Math.PI, 0)}°` : `Route ${r.routeNo + 1}: ${t < r.poses[0].t ? 'waiting' : 'arrived'}`; }).join(' · ') + ` · ${fmt(t, 1)} s of ${fmt(T1, 1)} s`; },
    show: (i) => putVeh(tAt(i)), reset: () => { ctx.views2().forEach((w2) => w2.vehicles?.(null, { follow: false })); if (ST.res) ctx.paintRes(ST.res); },
    follow: (on) => { follow.on = !!on; }, followOn: false };
  const mc = (r) => (r.minClear ? `${fmt(r.minClear.d, 2)} m to ${esc(r.minClear.name)} at ${fmt(r.minClear.s, 1)} m${r.minClear.d < r.clearance ? ` <span class="sp-bad">(under ${fmt(r.clearance, 2)} m)</span>` : ''}` : 'no obstacle within reach');
  const rows = [['Status', `<span class="${worst === 'infeasible' ? 'sp-bad' : ''}">${SN[worst]}</span>`]];
  for (const r of runs) { const pre = runs.length > 1 ? `Route ${r.routeNo + 1} · ` : '';
    if (r.auto) rows.push([`${pre}Found route`, `${esc(r.auto.what)}: ${fmt(r.auto.length, 1)} m${r.auto.onRoad != null ? `, ${fmt(r.auto.onRoad * 100, 0)} % of it on the roads` : ''}${r.auto.under ? ' <span class="sp-bad">(only with less than the clearance asked)</span>' : ''}${r.auto.endGap > 0.15 || r.auto.endTurn > 3 ? `; it stops ${fmt(r.auto.endGap, 1)} m and ${fmt(r.auto.endTurn, 0)}° from the stop asked` : ''}`]);
    if (r.cusps > 0) rows.push([`${pre}Moves`, `${r.moves} (${r.cusps} change${r.cusps === 1 ? '' : 's'} of direction), ${fmt(r.reverseLength || 0, 1)} m reversing${r.moves === 3 ? ': a three-point turn' : r.moves > 3 ? ': backing and filling' : ''}`]);
    rows.push([`${pre}Vehicle`, `${esc(r.vehicle.name)}, ${fmt(V.overallLength(r.vehicle), 2)} × ${fmt(r.vehicle.width, 2)} m, R min ${fmt(r.rMin, 2)} m`], [`${pre}Route`, `${fmt(r.length, 1)} m driven in ${fmt(r.duration, 0)} s at ${fmt(r.speed, 0)} km/h${r.reversing ? `, ${r.reversing} reversing` : ''}`],
      ...(r.planned ? [[`${pre}Way round`, `the drawn route ran into ${esc(r.planned.hitBy.join(', '))}; driven round ${r.planned.hitBy.length === 1 ? 'it' : 'them'} instead, ${fmt(r.planned.length, 1)} m (the drawn line ${fmt(r.planned.drawn, 1)} m)${r.planned.moved.length ? `; ${r.planned.moved.map((x) => `${x.i === 0 ? 'the start' : x.i === r.drawnPts.length - 1 ? 'the end' : 'point ' + (x.i + 1)} moved ${fmt(x.d, 1)} m, where the vehicle fits`).join(', ')}` : ''}${r.planned.under ? ' <span class="sp-bad">(only with less than the clearance)</span>' : ''}`]] : r.planFail ? [[`${pre}Way round`, `<span class="sp-bad">none found</span>: ${esc(r.planFail)}; the drawn route is shown as driven`]] : []),
      [`${pre}Tightest turn`, Number.isFinite(r.rReached) ? `${fmt(r.rReached, 2)} m (rear axle; the vehicle's least is ${fmt(r.rMin, 2)} m)` : 'straight'], [`${pre}Least clearance`, mc(r)], [`${pre}Collisions`, r.collisions.length ? `<span class="sp-bad">${r.collisions.length}</span>: ${esc(r.collisions.map((c) => `${c.name} (${fmt(c.s0, 1)}–${fmt(c.s1, 1)} m)`).join(', '))}` : 'none'],
      [`${pre}Swept area`, `${fmt(r.swept, 1)} m² (${r.cell} m cells)`]); }
  if (pair) rows.push(['Two vehicles', pair.simultaneous.length ? `<span class="sp-bad">meet at ${pair.simultaneous.map((x) => fmt(x.t0, 1) + ' s').join(', ')}</span>` : pair.envelopesMeet ? 'their paths cross, at different times' : 'their paths do not cross']);
  const reasons = [...runs.flatMap((r) => r.reasons.map((x) => (runs.length > 1 ? `Route ${r.routeNo + 1}: ` : '') + x)), ...(meet ? [`the two vehicles are in the same place at ${pair.simultaneous.map((x) => fmt(x.t0, 1) + ' s').join(', ')}: one must wait`] : [])], unv = runs.filter((r) => r.status === 'unverified').map((r) => r.unverifiedWhy);
  const vdata = (v) => `<table class="sp-codesum sp-vehdata"><thead><tr><th colspan="2">${esc(V.vehLabel(v))}${v.note ? ` <small>(${esc(v.note)})</small>` : ''}</th></tr></thead><tbody>${[['Overall length', fmt(V.overallLength(v), 2) + ' m'], ['Width', fmt(v.width, 2) + ' m'], ['Track', fmt(v.track, 2) + ' m'], ['Wheelbase', fmt(v.wheelbase, 2) + ' m'], ['Overhangs (front / rear)', `${fmt(v.frontOverhang, 2)} / ${fmt(v.rearOverhang, 2)} m`], ['Steering angle', fmt(v.steer, 1) + '°'], ['Lock to lock time', fmt(v.lockTime, 1) + ' s'], ['Turning radius (rear axle)', fmt(V.rMin(v), 2) + ' m'], ...(v.kind === 'artic' ? [['Trailer (kingpin to axle)', fmt(v.trailer.wheelbase, 2) + ' m'], ['Articulation angle', fmt(v.trailer.maxArticulation, 0) + '°']] : [])].map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody></table>`;
  const sections = () => `${reasons.length ? `<p class="sp-flabel">Why ${worst === 'infeasible' ? 'it fails' : 'to check'}</p><ul class="sp-sflist">${reasons.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${unv.length ? `<p class="sp-note sp-warn">Not verified: ${esc(unv[0])}. Add the site's buildings or draw the obstacles that matter.</p>` : ''}
    <p class="sp-flabel">Conflicts</p>${runs.some((r) => r.collisions.length || r.tooNear.length) ? `<ul class="sp-sflist">${runs.flatMap((r) => [...r.collisions.map((c) => ['collision', c, r]), ...r.tooNear.map((c) => ['under the clearance', c, r])]).map(([k, c, r], j) => `<li><button type="button" class="sp-link" data-va-zoom="${j}">${esc(c.name)}</button>: ${k}, route ${r.routeNo + 1} at ${fmt(c.s0, 1)}–${fmt(c.s1, 1)} m</li>`).join('')}</ul>` : '<p class="sp-note">None against the obstacles checked.</p>'}
    ${tryAllHTML(ctx)}
    <p class="sp-flabel">Report</p><p class="sp-note">A vehicle access sheet for the project report: the plan drawing, the 3D view, the moves, ${ST.vaAll && !ST.vaAll.busy ? 'every vehicle’s result, ' : ''}the conflicts and the vehicle data, with the method and its limits.${ST.vaAll ? '' : ' Run Try every vehicle first to include that table.'}</p><div class="sp-acts sp-acts1"><button type="button" class="btn sm primary" data-va="sheet">Add the vehicle access sheet to the report</button></div>
    <p class="sp-flabel">Vehicle data</p>${runs.map((r) => vdata(r.vehicle)).join('')}
    <p class="sp-note">Obstacles checked: ${esc(src.join(', ') || 'none')}. Clearance kept: ${fmt(+ST.va.clear || 0.3, 2)} m.</p>
    <p class="sp-note">The geometry, to use in CAD: <button type="button" class="sp-link" data-sa-exp="dxf">DXF</button> · <button type="button" class="sp-link" data-sa-exp="svg">SVG</button> · <button type="button" class="sp-link" data-sa-exp="json">JSON</button></p>`;
  const zoomList = runs.flatMap((r) => [...r.collisions, ...r.tooNear].map((c) => ({ c, r })));
  const probe = (x, y) => { let best = null; for (const r of runs) for (const p of r.poses) { const d = Math.hypot(p.x - x, p.y - y); if (!best || d < best.d) best = { d, p, r }; } if (!best || best.d > 4) return null; const p = best.p; return `<div class="sp-kv"><span>Route ${best.r.routeNo + 1} at</span><b>${fmt(p.s, 1)} m, ${fmt(p.t, 1)} s</b></div><div class="sp-kv"><span>Steering</span><b>${fmt(p.delta * 180 / Math.PI, 1)}°${Math.abs(p.delta) > 1e-3 ? ` · radius ${fmt(best.r.vehicle.wheelbase / Math.tan(Math.abs(p.delta)), 1)} m` : ''}</b></div><div class="sp-kv"><span>Off the drawn route</span><b>${fmt(p.err, 2)} m</b></div>`; };
  const layers = () => { const L = [{ name: 'BOUNDARY', col: '#64748b', items: S.boundary ? [{ pts: S.boundary, closed: true }] : [] }, { name: 'OBSTACLES', col: '#6b7280', items: obstacles.map((o) => ({ pts: o.poly, closed: true })) }];
    for (const r of runs) { const n = r.routeNo + 1; L.push({ name: `R${n}_ROUTE`, label: `Route ${n} (rear axle path, drawn)`, col: '#64748b', dash: [0.4, 0.3], items: [{ pts: r.ref.path.filter((_, i) => i % 4 === 0).map((x) => x.p) }] }, { name: `R${n}_ENVELOPE`, label: `Route ${n} swept envelope`, col: r.col, dash: [0.6, 0.35], items: r.envelope.loops.map((P) => ({ pts: P, closed: true })) },
      { name: `R${n}_WHEELS`, label: `Route ${n} wheel tracks`, col: '#111827', w: 0.02, items: Object.values(r.tracks).map((P) => ({ pts: P.filter((_, i) => i % 2 === 0) })) }, { name: `R${n}_OUTLINES`, label: `Route ${n} vehicle outlines`, col: '#111827', w: 0.03, items: r.outlines.flatMap((o) => o.bodies.map((B) => ({ pts: B, closed: true }))) },
      { name: `R${n}_LABELS`, col: '#111827', items: [], texts: [...(r.minClear ? [{ p: r.minClear.at, text: `${r.minClear.d.toFixed(2)} m` }] : []), { p: [r.poses[0].x, r.poses[0].y], text: `${n} ${r.vehicle.name}` }] }); }
    return L; };
  const r = { X0: box.x0, Y0: box.y0, cell: 1, nx: 1, ny: 1, cells: 1, avg: runs[0].minClear ? runs[0].minClear.d : 0, timeline, chartHTML: sections, probe, saRuns: runs, saPair: pair,
    views: { path: { vals: new Float32Array([0]), unit: 'm', lo: 0, hi: 1, dec: 2, avg: 0, title: `Vehicle swept path · ${runs.map((x) => x.vehicle.name).join(' and ')}`, legendLabels: ['Swept envelope (dashed)', 'Wheel tracks', 'Vehicle outlines', 'Cannot follow the route', 'Under the clearance'], legendCols: [RCOL[0], '#111827', '#64748b', '#f97316', '#f59e0b'] },
      clear: { vals: new Float32Array([0]), unit: 'm', lo: 0, hi: 1, dec: 2, avg: 0, title: 'Vehicle swept path · clearance to each obstacle', legendLabels: ['Collision', `Under ${fmt(+ST.va.clear || 0.3, 2)} m`, 'Clear'], legendCols: ['#dc2626', '#f59e0b', '#16a34a'] } },
    xlExtra: () => accessSheet(ctx, runs, pair, src, layers),
    paint: (rr, fit) => paint(rr, fit), saZoom: (j) => { const z = zoomList[j]; if (!z) return; const at = z.r.poses.find((p) => p.s >= z.c.s0) || z.r.poses[0], b = { x0: at.x - 12, y0: at.y - 12, x1: at.x + 12, y1: at.y + 12 }; show(ctx, b, vehMarks(ctx, runs, obstacles, S, b, ST.res.view), true); },   // the sheet framed on the conflict; the next paint shows the whole again
    foot: `${runs.length} vehicle${runs.length > 1 ? 's' : ''} on ${runs.some((x) => x.auto) ? 'a route found from the site' : 'drawn routes'}, ${obstacles.length} obstacles`, rows, saLayers: layers,
    method: `${runs.some((x) => x.cusps && x.ref && x.ref.planned) ? `A route that reverses is driven as planned: its arcs one after another, the vehicle stopping at each change of direction and reversing at ${SP.REV_SPEED} km/h. ${runs.some((x) => x.auto && x.auto.artRev) ? `A semi-trailer backing up is planned as a drive forward out of the door with the trailer kept within 0.6 × its articulation limit, then driven the other way; going backwards the trailer follows the angles planned, as a driver steers to keep it on the line (left alone, a reversing trailer’s angle grows). ` : ''}` : ''}${runs.some((x) => x.auto) ? `The route was found from the site, not drawn: it starts in the right-hand half of the nearest road (OpenStreetMap centreline and width) and ends at the stop the task sets; a hybrid A* search drives between them, turning no tighter than 1.1 × the vehicle's least radius, keeping clear of the buildings and preferring the road corridors. ` : ''}A kinematic screening at low speed. The rear axle's centre follows the ${runs.some((x) => x.auto) ? 'found' : 'drawn'} route (corners rounded to arcs of 1.25 × the vehicle's least radius, or the radius set); the steering is pure pursuit, limited to the vehicle's maximum angle and to the rate its lock-to-lock time allows at the stated speed, on a ${runs[0].ds} m step. An articulated vehicle's trailer follows its hitch (θt′ = (sin(θ − θt) + h·tanδ/L·cos(θ − θt)) / Lt), so the off-tracking is computed. The envelope is the union of the vehicle's outlines on ${runs[0].cell} m cells; the clearance is the least gap between each outline and each obstacle at every step. Where the vehicle cannot keep within 0.30 m of the route, a corner is tighter than it can turn, or the trailer folds past its limit, the route is reported infeasible, never forced. No tyre slip or dynamics; the body is a plan outline (no mirrors or overhang heights); kerbs only as drawn. Vehicle presets are typical dimensions for early design, not manufacturer specifications. Not a certified (AutoTURN) or fire-access code study.`,
    results: { status: worst, collisions: runs.reduce((s, x) => s + x.collisions.length, 0), minClear: runs[0].minClear ? +runs[0].minClear.d.toFixed(3) : null, swept: +runs[0].swept.toFixed(1), length: +runs[0].length.toFixed(1) },
    settings: { vehicles: runs.map((x) => x.vehicle.name), clearance: +ST.va.clear || 0.3, quality: runs[0].quality, label: `Swept path, ${runs.map((x) => x.vehicle.name).join(' + ')} (Workspace)` } };
  return r; }

// ---- parking ----
function regionFor(ctx, S) { const P = ctx.ST.pk; let outer = null; const holes = P.holes.map((h) => h.slice());
  if (P.area === 'boundary' || (P.area === 'around' && P.poly.length < 3)) { if (!S.boundary) throw Error(S.boundaryKind === 'radius' ? 'The site boundary is a circle around the site: draw the parking area instead (Drawn).' : 'This project has no site boundary: draw the parking area (Drawn).'); outer = S.boundary; }
  else { if (P.poly.length < 3) throw Error('Draw the parking area first: Draw area, click its corners on the plan, then Finish.'); outer = P.poly; }
  outer = G.clean(outer); if (!outer) throw Error('The parking area has no area.');
  return { outer, holes }; }
function obstaclesPark(ctx, S, region) { const P = ctx.ST.pk, out = [], src = [], inArea = (poly) => G.boxesMeet(G.bbox(poly), G.bbox(region.outer));
  S.proposed.forEach((m, i) => { if (inArea(m.outer)) out.push({ id: 'bld' + i, kind: 'building', poly: m.outer, clear: P.kind === 'underground' ? 0 : Math.max(0.5, +P.setback || 0) }); }); if (out.length && P.kind !== 'underground') src.push(`${out.length} proposed footprint${out.length === 1 ? '' : 's'} (kept clear)`);
  if (P.kind === 'underground') { out.length = 0; const C = ctx.columns(); C.forEach((c, i) => { const h = (c.size || 0.4) / 2; out.push({ id: 'col' + i, kind: 'column', poly: [[c.x - h, c.y - h], [c.x + h, c.y - h], [c.x + h, c.y + h], [c.x - h, c.y + h]], clear: 0.15 }); });
    if (C.length) src.push(`${C.length} columns of the Structure grid`); const cores = ctx.cores(); cores.forEach((q, i) => out.push({ id: 'core' + i, kind: 'core', poly: q.poly, clear: 0.3, name: q.name })); if (cores.length) src.push(`${cores.length} core${cores.length === 1 ? '' : 's'} (stairs and lifts)`);
    P.ramps.forEach((q, i) => out.push({ id: 'ramp' + i, kind: 'ramp', poly: q, clear: 0.3 })); if (P.ramps.length) src.push(`${P.ramps.length} ramp${P.ramps.length === 1 ? '' : 's'}`); }
  if (P.area === 'around' && P.kind !== 'underground') { /* the building footprints are already kept clear above */ }
  return { obstacles: out, src, grid: P.kind === 'underground' ? ctx.columns() : [] }; }
async function computePark(ctx) { const ST = ctx.ST, P = ST.pk, S = sceneOf(ctx), region = regionFor(ctx, S), { obstacles, src, grid } = obstaclesPark(ctx, S, region);
  if (!P.ent.length) throw Error('Set an entrance first: Add an entrance, then click where cars come in, at the area’s edge.');
  const cats = P.cats.map((c) => ({ ...c, w: +c.w, l: +c.l, count: c.count != null ? +c.count : c.count, share: c.share != null && c.share !== '' ? +c.share : null })).filter((c) => c.w > 0 && c.l > 0);
  await new Promise((res) => setTimeout(res, 0));
  const doors = (() => { try { return (doorsOf(ctx) || []).map((x) => x.p).filter(Boolean); } catch { return []; } })();
  const R = PK.generate({ region, obstacles, entrances: P.ent, doors, standard: P.std, deadEnds: P.deadEnds, adaAuto: P.adaAuto !== false, islands: { ends: P.islandEnds !== false, every: +P.islandEvery || 0 }, categories: cats, angle: +P.angle, aisle: +P.aisle || null, oneWay: P.oneWay, setback: +P.setback || 0, wallClear: +P.wall || 0.3, underground: P.kind === 'underground', mode: P.mode, seed: +P.seed || 1, quality: QK(ctx.qualOf().k), grid: grid.length ? { angle: 0, pts: grid.map((c) => [c.x, c.y]) } : null, locked: P.locked.map((s) => ({ cat: s.cat, poly: s.footprint })), ...(P.geo ? { fixed: P.geo.fixed, lineShift: P.geo.lineShift, trims: P.geo.trims, options: 1 } : {}) });
  if (!R.ok) throw Error(R.error + '.' + (P.geo ? ' Undo (Ctrl+Z) or Clear the edits to go back.' : ''));
  if (P.geo && P.geo.fixed.offset == null && R.options[0]) P.geo.fixed.offset = R.options[0].offset;   // rows turned: the offset found at the new direction is kept, so the next drag moves from it
  ST.pkGen = R; if (!P.geo) P.edits = {}; P.sel = null; if (!R.options.some((o) => o.label === P.opt)) P.opt = 'A';
  return parkResult(ctx, R, obstacles, src, S, region); }
/** the chosen option with the edits (types changed, stalls removed) and the locked stalls */
export function chosen(ST) { const R = ST.pkGen; if (!R) return null; const o = R.options.find((x) => x.label === ST.pk.opt) || R.best, E = ST.pk.edits || {}, cats = Object.fromEntries(ST.pk.cats.map((c) => [c.id, c]));
  const stalls = o.stalls.filter((s) => !(E[s.id] && E[s.id].del)).map((s) => (E[s.id] && E[s.id].cat ? { ...s, cat: E[s.id].cat, name: (cats[E[s.id].cat] || {}).name || s.name, edited: true } : s));
  const locked = ST.pk.locked.map((s, i) => ({ ...s, id: 'L' + (i + 1), valid: true, locked: true })), all = [...stalls, ...locked], ok = all.filter((s) => s.valid), by = {}; for (const s of ok) by[s.cat] = (by[s.cat] || 0) + 1;
  return { ...o, stalls: all, total: ok.length, byCat: by, sig: JSON.stringify([o.label, o.angle, o.offset, o.total, E, ST.pk.locked.length]) }; }
// (2026-11-30) the layout in 3D: raised islands, and parked cars in a share of the stalls (which ones: by a hash of the stall's number,
// so the same layout always looks the same); an illustration of occupancy, not a demand estimate
const CARCOL = ['#e5e7eb', '#9ca3af', '#1f2937', '#991b1b', '#1e3a8a', '#f8fafc', '#6b7280', '#065f46'];
const hash = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
export function parkCars(o, P) { if (!o || P.cars === false) return []; const occ = Number.isFinite(+P.occ) ? +P.occ : 0.85, out = [];
  for (const s of o.stalls) { if (!s.valid || !s.no) continue; const k = hash(s.no + ':' + s.cat); if (k >= occ) continue; const B = s.poly, c = G.centroid(B);
    // the stall's long axis: its longest pair of opposite sides, pointing into the stall from the aisle
    const e = [0, 1, 2, 3].map((i) => [B[i], B[(i + 1) % B.length]]).map(([a, b]) => ({ a, b, L: G.dist(a, b) })), long = e.reduce((m, x) => (x.L > m.L ? x : m), e[0]), th = Math.atan2(long.b[1] - long.a[1], long.b[0] - long.a[0]);
    out.push({ x: c[0], y: c[1], th, l: Math.max(3.6, (s.l || 5) - 0.4), w: Math.max(1.6, Math.min(2.0, (s.w || 2.5) - 0.5)), col: CARCOL[Math.floor(hash(s.no) * CARCOL.length) % CARCOL.length], no: s.no }); }
  return out; }
function park3d(ctx, o) { const P = ctx.ST.pk; try { ctx.views2().forEach((w) => w.parkShow?.({ islands: (o.islands || []).map((x) => ({ pts: x.poly, h: 0.15 })), cars: parkCars(o, P) })); } catch (e) { console.warn(e); } }
// ---- editing the layout by hand (2026-11-30), as ParkCAD and TestFit allow: drag an aisle line across, a row end along, an
// entrance along the area's edge; turn the rows; each drop solves that one layout again (P.geo: the fixed direction and offset,
// the lines moved, the ends trimmed). Undo and redo; layouts kept by name. Plan pane only: capture listeners on its stage.
const ED = { ctx: null, win: null, off: null, sel: null, drag: null, ghost: null, t: 0 };
const planPane = () => { try { const I = window.__ws2 && window.__ws2.inst && window.__ws2.inst.plan; return I && I.ready ? I : null; } catch { return null; } };
// the plan ↔ frame-client mapping is affine in the 2D plan: three points of screenOf give it, and its inverse
function screenMap(ws) { const o = ws.screenOf([0, 0]), ex = ws.screenOf([1, 0]), ey = ws.screenOf([0, 1]), a = ex[0] - o[0], b = ey[0] - o[0], c = ex[1] - o[1], d = ey[1] - o[1], det = a * d - b * c || 1e-12;
  return { to: (p) => ws.screenOf(p), from: (x, y) => { const X = x - o[0], Y = y - o[1]; return [(d * X - b * Y) / det, (-c * X + a * Y) / det]; }, mPerPx: 1 / Math.hypot(a, c) }; }
// the lot framed in the part of the plan pane the study card and the results panel leave clear, so every handle can be reached
function editFrame(I, ST) { try { const fr = [...document.querySelectorAll('iframe')].find((f) => f.contentWindow === I.win); if (!fr || !I.ws.frame2d || !ST.pkRegion) return;
  const R = fr.getBoundingClientRect(); let x0 = R.left, x1 = R.right; const y0 = R.top + 70, y1 = R.bottom - 60;
  for (const el of document.querySelectorAll('.sp-studycard, .sp-studyres')) { const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue; if (r.left + r.width / 2 < (R.left + R.right) / 2) x0 = Math.max(x0, r.right); else x1 = Math.min(x1, r.left); }
  if (x1 - x0 < 200) return; const pad = 36; I.ws.frame2d(G.bbox(ST.pkRegion.outer), { x0: x0 - R.left + pad, y0: y0 - R.top, x1: x1 - R.left - pad, y1: y1 - R.top }); } catch { } }
function geoPush(P) { P.geoHist = [...(P.geoHist || []), JSON.stringify(P.geo)].slice(-60); P.geoFut = []; }
export function parkEdit(ctx, on) { const ST = ctx.ST, P = ST.pk; editOff();
  if (!on) { P.editOn = false; save(ST); ctx.drawStudy(); return; }
  const o = ST.pkLast; if (!o) return; if (!P.geo) P.geo = { fixed: { angle: o.angle, offset: o.offset }, lineShift: {}, trims: {} };
  P.editOn = true; save(ST); const I = planPane(); if (!I) { ST.pkMsg = 'Open the 2D plan to edit the layout by hand.'; ctx.drawStudy(); return; }
  ED.ctx = ctx; ED.win = I.win; const st = I.win.document.getElementById('stage') || I.win.document.body, ws = I.ws;
  const hit = (p) => { const o2 = ST.pkLast; if (!o2) return null; const M = screenMap(ws), tol = Math.max(1.2, 10 * M.mPerPx);
    for (let i = 0; i < P.ent.length; i++) if (G.dist(P.ent[i], p) < tol * 1.4) return { k: 'ent', i };
    for (const h of o2.handles || []) { for (const [end, q] of [['u0', h.a], ['u1', h.b]]) if (G.dist(q, p) < tol * 1.4) return { k: 'end', line: h.k, end, h }; }
    for (const h of o2.handles || []) if (G.segDist(p, h.a, h.b).d < tol) return { k: 'line', line: h.k, h };
    return null; };
  const down = (e) => { if (e.button !== 0 || !P.editOn || ST.id !== PARK || !st.contains(e.target)) return; const M = screenMap(ws), p = M.from(e.clientX, e.clientY), t = hit(p); if (!t) return;
    e.preventDefault(); e.stopImmediatePropagation(); ED.drag = { ...t, p0: p, p, M }; ED.sel = t.k === 'line' ? t.line : ED.sel; try { st.setPointerCapture(e.pointerId); } catch { } };
  const move = (e) => { if (!ED.drag) return; e.preventDefault(); e.stopImmediatePropagation(); ED.drag.p = ED.drag.M.from(e.clientX, e.clientY); const now = performance.now(); if (now - ED.t > 60) { ED.t = now; ghost(ctx); } };
  const up = (e) => { const D = ED.drag; if (!D) return; e.preventDefault(); e.stopImmediatePropagation(); ED.drag = null; ED.ghost = null;
    const o2 = ST.pkLast, F = o2.frame, dv = G.dot(G.sub(D.p, D.p0), F.n), du = G.dot(G.sub(D.p, D.p0), F.d), r1 = (x) => Math.round(x * 10) / 10;
    if (Math.hypot(...G.sub(D.p, D.p0)) < 0.15) { ctx.drawStudy(); if (ST.res) ctx.paintRes(ST.res); return; }   // a click: the line is selected
    geoPush(P);
    if (D.k === 'line') P.geo.lineShift[D.line] = r1((P.geo.lineShift[D.line] || 0) + dv);
    else if (D.k === 'end') { const T = { ...(P.geo.trims[D.line] || {}) }; T[D.end] = r1(D.h[D.end] + du); if (T.u1 != null && T.u0 != null && T.u1 - T.u0 < 6) T[D.end] = D.end === 'u1' ? T.u0 + 6 : T.u1 - 6; P.geo.trims[D.line] = T; }
    else if (D.k === 'ent') { const R2 = ST.pkRegion.outer; let best = null; R2.forEach((a, i) => { const q = G.segDist(D.p, a, R2[(i + 1) % R2.length]); if (!best || q.d < best.d) best = q; }); P.ent[D.i] = best && best.q ? [r1(best.q[0]), r1(best.q[1])] : [r1(D.p[0]), r1(D.p[1])]; }
    save(ST); ctx.run?.(); };
  const key = (e) => { if (!P.editOn || ST.id !== PARK) return; const z = (e.ctrlKey || e.metaKey) && !e.altKey;
    if (z && e.key.toLowerCase() === 'z') { e.preventDefault(); e.stopImmediatePropagation(); parkUndo(ctx, e.shiftKey ? 1 : -1); return; } if (z && e.key.toLowerCase() === 'y') { e.preventDefault(); e.stopImmediatePropagation(); parkUndo(ctx, 1); return; }
    if (e.key === 'Escape') { e.preventDefault(); parkEdit(ctx, false); return; }
    const ar = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (ar == null || ED.sel == null) return; e.preventDefault(); e.stopImmediatePropagation();
    geoPush(P); const st2 = (e.shiftKey ? 1 : 0.1) * ar; P.geo.lineShift[ED.sel] = Math.round(((P.geo.lineShift[ED.sel] || 0) + st2) * 10) / 10; save(ST); ctx.run?.(); };
  // on the pane's window, in the capture phase: before Plan Studio's own selection and gizmo handlers (on its document, also capturing)
  const W = I.win; W.addEventListener('pointerdown', down, true); W.addEventListener('pointermove', move, true); W.addEventListener('pointerup', up, true); W.addEventListener('keydown', key, true); window.addEventListener('keydown', key, true);
  ED.off = () => { W.removeEventListener('pointerdown', down, true); W.removeEventListener('pointermove', move, true); W.removeEventListener('pointerup', up, true); I.win.removeEventListener('keydown', key, true); window.removeEventListener('keydown', key, true); };
  ctx.drawStudy(); if (ST.res) ctx.paintRes(ST.res); editFrame(I, ST); }
function editOff() { if (ED.off) ED.off(); ED.off = null; ED.drag = null; ED.ghost = null; }
export function parkUndo(ctx, dir) { const P = ctx.ST.pk, from = dir < 0 ? 'geoHist' : 'geoFut', to = dir < 0 ? 'geoFut' : 'geoHist'; const a = P[from] || []; if (!a.length) return; P[to] = [...(P[to] || []), JSON.stringify(P.geo)]; P.geo = JSON.parse(a.at(-1)); P[from] = a.slice(0, -1); save(ctx.ST); ctx.run?.(); }
// while dragging: the plan drawn again with the dragged line, end or entrance where it would go
function ghost(ctx) { const D = ED.drag, ST = ctx.ST, o = ST.pkLast; if (!D || !o || !ST.res) return; const F = o.frame, dv = G.dot(G.sub(D.p, D.p0), F.n), du = G.dot(G.sub(D.p, D.p0), F.d);
  ED.ghost = D.k === 'line' ? { a: G.add(D.h.a, G.mul(F.n, dv)), b: G.add(D.h.b, G.mul(F.n, dv)), text: `${dv >= 0 ? '+' : ''}${dv.toFixed(1)} m` } : D.k === 'end' ? { a: D.end === 'u0' ? G.add(D.h.a, G.mul(F.d, du)) : D.h.a, b: D.end === 'u1' ? G.add(D.h.b, G.mul(F.d, du)) : D.h.b, text: `${du >= 0 ? '+' : ''}${du.toFixed(1)} m` } : { p: D.p, text: 'entrance' };
  ctx.paintRes(ST.res); }
function parkMarks(ctx, o, S, box, view) { const ST = ctx.ST, P = ST.pk, m = merge(siteMarks(ST, S, box), {}), cats = Object.fromEntries(P.cats.map((c) => [c.id, c])), hitIds = new Set(ST.vehLast && ST.vehLast.pk === o.sig ? ST.vehLast.runs.flatMap((r) => r.stalls) : []);
  m.paths.push({ pts: ctx.ST.pkRegion.outer, closed: true, col: '#111827', w: 0.14, al: 1, tag: 'parea' });
  for (const h of ctx.ST.pkRegion.holes) m.polys.push({ pts: h, fill: '#f3f4f6', fal: 0.9, hatch: '#9ca3af', col: '#6b7280', w: 0.05, tag: 'hole' });
  for (const x of ctx.ST.pkObs) m.polys.push({ pts: x.poly, fill: x.kind === 'column' ? '#374151' : x.kind === 'ramp' ? '#fde68a' : '#d1d5db', fal: 0.9, hatch: x.kind === 'core' || x.kind === 'ramp' ? '#6b7280' : null, col: '#374151', w: 0.05, tag: x.kind });
  // (2026-11-28) drawn as a parking plan is: grey drive aisles with the traffic's arrows, turnarounds hatched, white stalls outlined
  // by their stripes and numbered, accessible and EV marked, islands green
  o.aisles.forEach((a) => { const turn = a.kind === 'turnaround'; m.polys.push({ pts: a.poly, fill: turn ? '#e5e7eb' : '#eef0f3', fal: 1, col: '#cbd5e1', w: 0.03, hatch: turn ? '#9ca3af' : null, tag: turn ? 'turnaround' : 'aisle' });
    if (turn) { m.labels.push({ p: G.centroid(a.poly), text: 'turnaround', size: 0.42, col: '#6b7280' }); return; }
    const flow = a.flow || 0, dir = a.dir || (G.unit(G.sub(a.poly[1], a.poly[0]))), c = G.centroid(a.poly), ext = Math.max(...a.poly.map((q) => Math.abs(G.dot(G.sub(q, c), dir)))), L = Math.min(2.2, ext / 3);
    if (flow) for (const k of ext > 14 ? [-0.5, 0.5] : [0]) { const m0 = [c[0] + dir[0] * ext * k, c[1] + dir[1] * ext * k]; m.lines.push({ a: [m0[0] - dir[0] * L * flow, m0[1] - dir[1] * L * flow], b: [m0[0] + dir[0] * L * flow, m0[1] + dir[1] * L * flow], col: '#475569', w: 0.14, head: true, al: 0.95 }); }
    else if (a.kind === 'aisle' && ext > 10) { for (const sg of [-1, 1]) { const m0 = [c[0] - dir[0] * ext * 0.35 * sg, c[1] - dir[1] * ext * 0.35 * sg]; m.lines.push({ a: m0, b: [m0[0] + dir[0] * 1.6 * sg, m0[1] + dir[1] * 1.6 * sg], col: '#94a3b8', w: 0.1, head: true, al: 0.8 }); } } });
  for (const x of o.islands || []) m.polys.push({ pts: x.poly, fill: '#bbf7d0', fal: 0.95, hatch: '#16a34a', col: '#15803d', w: 0.05, tag: 'island' });
  let dimDone = false;
  for (const s of o.stalls) { const sel = P.sel === s.id, acc = cats[s.cat]?.accessible || s.cat === 'van', tint = view === 'types' || acc || s.cat === 'ev' ? CATCOL[s.cat] || '#ffffff' : '#ffffff';
    m.polys.push({ pts: s.footprint && !s.access ? s.footprint : s.poly, fill: s.valid ? tint : '#fee2e2', fal: acc ? 0.6 : 0.95, col: hitIds.has(s.id) ? '#dc2626' : sel ? '#f97316' : s.locked ? '#111827' : '#1f2937', w: sel || hitIds.has(s.id) ? 0.14 : s.locked ? 0.1 : 0.06, hatch: s.valid ? null : '#dc2626', tag: s.valid ? 'stall' : 'invalid' });
    if (s.access) m.polys.push({ pts: s.access, fill: '#dbeafe', fal: 0.9, hatch: '#2563eb', col: '#2563eb', w: 0.03, tag: 'access' });
    if (s.valid && s.no) m.labels.push({ p: G.centroid(s.poly), text: acc ? `${s.no} · ADA` : s.cat === 'ev' ? `${s.no} · EV` : s.no, size: 0.36, col: acc ? '#1d4ed8' : s.cat === 'ev' ? '#15803d' : '#374151', tag: 'stallno' });
    if (!dimDone && s.valid && !acc) { dimDone = true; const c = G.centroid(s.poly); m.labels.push({ p: [c[0], c[1] - 0.9], text: `${s.w} × ${s.l} m`, size: 0.34, col: '#111827' }); } }
  const aisle0 = o.aisles.find((a) => a.kind === 'aisle'); if (aisle0) m.labels.push({ p: G.centroid(aisle0.poly), text: `${ctx.fmt(ST.pkGen.module.aisle, 1)} m aisle`, size: 0.5, col: '#475569' });
  P.ent.forEach((p) => m.dots.push({ p, col: '#16a34a', r: 0.7, label: 'E', al: 1, ring: true, tag: 'entrance' }));
  // editing by hand: each aisle line's handles (drag the line across, its ends along), the one selected, and the drag in progress
  if (P.editOn) { for (const h of o.handles || []) { const sel = ED.sel === h.k; m.paths.push({ pts: [h.a, h.b], col: sel ? '#f97316' : '#2563eb', w: sel ? 0.22 : 0.12, dash: [0.8, 0.5], al: 0.95, tag: 'edline' });
      m.dots.push({ p: h.mid, col: sel ? '#f97316' : '#2563eb', r: 0.55, label: '↕', al: 1, ring: true, tag: 'edmid' }); for (const q of [h.a, h.b]) m.dots.push({ p: q, col: '#2563eb', r: 0.45, label: '', al: 1, ring: true, tag: 'edend' }); }
    const g = ED.ghost; if (g && g.a) { m.paths.push({ pts: [g.a, g.b], col: '#f97316', w: 0.3, al: 0.9, tag: 'edghost' }); m.labels.push({ p: g.b, text: g.text, size: 0.6, col: '#c2410c' }); } else if (g && g.p) m.dots.push({ p: g.p, col: '#f97316', r: 0.8, label: 'E', al: 0.9, ring: true, tag: 'edghost' }); }
  return m; }
function parkResult(ctx, R, obstacles, src, S, region) { const { ST, esc, fmt } = ctx; ST.pkRegion = region; ST.pkObs = obstacles; const box = (() => { const b = G.bbox(region.outer), pad = 10; return { x0: b.x0 - pad, y0: b.y0 - pad, x1: b.x1 + pad, y1: b.y1 + pad }; })();
  const cur = () => chosen(ST), paint = (r, fit) => { const o = cur(); ST.pkLast = o; show(ctx, box, parkMarks(ctx, o, S, box, r.view), fit && !ST.pk.editOn); park3d(ctx, o); };   // while editing by hand the plan keeps its framing
  const cats = Object.fromEntries(ST.pk.cats.map((c) => [c.id, c])), pct = (x) => `${fmt(x * 100, 0)} %`;
  const rowsOf = (o) => [['Stalls', `${o.total} in option ${o.label}`], ...Object.entries(o.byCat).map(([k, n]) => [`· ${esc((cats[k] || { name: k }).name)}`, `${n} (${pct(n / Math.max(1, o.total))})`]), ['Gross area', `${fmt(o.gross)} m²`], ['Stall area', `${fmt(o.stallArea)} m² (${pct(o.use)} of the area)`], ['Circulation', `${fmt(o.circArea)} m² (${pct(o.circShare)})`], ['Area per stall', `${fmt(o.gross / Math.max(1, o.total), 1)} m²`], ['Not reached', o.unreachedAisles ? `<span class="sp-bad">${o.unreachedAisles} aisle${o.unreachedAisles === 1 ? '' : 's'}</span> with no way from an entrance (no stalls there)` : 'every aisle reached from an entrance'], ['Invalid stalls', o.invalid ? `<span class="sp-bad">${o.invalid}</span> (hatched red, not counted)` : 'none'],
    // (2026-11-28) the circulation and the accessible spaces as a reviewer reads them
    ['Dead ends', o.deadEnds ? `${o.deadEnds}${(o.turnarounds || []).length ? `, each ending in a turnaround` : ' <span class="sp-bad">without a turnaround</span>: drivers reverse out'}` : 'none: every aisle joins another at both ends'],
    ...(ST.pk.oneWay ? [['One-way loops', o.oneWayOpen ? `<span class="sp-bad">${o.oneWayOpen} pair${o.oneWayOpen === 1 ? '' : 's'} of aisles joined at one end only</span>` : 'every pair of aisles joined at both ends']] : []),
    ['Islands', (o.islands || []).length ? `${o.islands.filter((x) => x.kind === 'end').length} at row ends, ${o.islands.filter((x) => x.kind === 'interior').length} landscape` : 'none'],
    ['Accessible (ADA 208.2)', (() => { const need = PK.adaRequired(o.total), have = o.stalls.filter((x) => x.valid && (cats[x.cat]?.accessible || x.cat === 'van')).length, vans = o.stalls.filter((x) => x.valid && x.cat === 'van').length; return `${have} placed (${vans} van) · ${need.accessible} asked (${need.van} van)${have < need.accessible || vans < need.van ? ' <span class="sp-bad">short</span>' : ''}`; })()],
    ['Sizes from', esc((R.standard && R.standard.name) || 'your own sizes')]];
  const sections = () => { const o = cur(), sel = o.stalls.find((s) => s.id === ST.pk.sel), hit = ST.vehLast && ST.vehLast.pk === o.sig ? ST.vehLast.runs : null;
    return `<p class="sp-flabel">Options (${R.options.length} of ${R.candidates} layouts tried)</p><div class="sp-pkopts">${R.options.map((x) => `<button type="button" class="sp-pkopt" data-pk-opt="${x.label}" aria-pressed="${x.label === o.label}"><b>${x.label}</b><span>${x.total} stalls</span><small>${fmt(x.angle, 0)}° rows · use ${pct(x.use)} · aisles ${pct(x.circShare)}</small></button>`).join('')}</div>
      ${o.notes.length ? `<ul class="sp-sflist">${o.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
      <p class="sp-flabel">Edit the layout</p>${ST.pk.editOn ? `<p class="sp-note">Editing in the 2D plan: drag an aisle line (blue, dashed) across, a dot at its end along, an entrance (E) along the edge; click a line, then the arrow keys move it 0.1 m (Shift: 1 m). Each change solves the layout again. Esc stops.</p>` : `<p class="sp-note">Move aisles, row ends and entrances by hand, turn the rows; the count updates.${ST.pk.geo ? ` <b>Edited by hand: ${Object.keys(ST.pk.geo.lineShift || {}).length + Object.keys(ST.pk.geo.trims || {}).length} change${Object.keys(ST.pk.geo.lineShift || {}).length + Object.keys(ST.pk.geo.trims || {}).length === 1 ? '' : 's'}</b>, rows at ${fmt(ST.pk.geo.fixed.angle, 0)}°.` : ''}</p>`}
      <div class="sp-acts sp-acts1"><button type="button" class="btn sm ${ST.pk.editOn ? '' : 'primary'}" data-pk="edit">${ST.pk.editOn ? 'Stop editing' : 'Edit the layout'}</button>${ST.pk.geo ? `<button type="button" class="btn sm" data-pk="undo" ${(ST.pk.geoHist || []).length ? '' : 'disabled'} title="Undo (Ctrl+Z)">Undo</button><button type="button" class="btn sm" data-pk="redo" ${(ST.pk.geoFut || []).length ? '' : 'disabled'} title="Redo (Ctrl+Y)">Redo</button>` : ''}</div>
      ${ST.pk.geo ? `<p class="sp-flabel">Turn the rows</p><div class="sp-acts" style="display:flex;align-items:center;gap:6px"><button type="button" class="btn sm" data-pk="rot" data-d="-5">−5°</button><label class="sp-num" style="flex:1"><input type="number" step="1" data-pk="rotto" value="${fmt(ST.pk.geo.fixed.angle, 0)}" aria-label="Row direction, degrees"> °</label><button type="button" class="btn sm" data-pk="rot" data-d="5">+5°</button></div>
      <div class="sp-acts sp-acts1"><button type="button" class="btn sm" data-pk="keep">Keep this layout</button><button type="button" class="btn sm" data-pk="cleargeo">Clear the edits</button></div>` : ''}
      ${(ST.pk.saved || []).length ? `<div class="sp-pkopts">${ST.pk.saved.map((x, i) => `<button type="button" class="sp-pkopt" data-pk-saved="${i}"><b>${esc(x.name)}</b><span>${x.total} stalls</span><small>${fmt(x.geo ? x.geo.fixed.angle : 0, 0)}° rows · ${x.geo ? 'edited' : 'generated'}</small></button>`).join('')}</div>` : ''}
      <p class="sp-flabel">Edit stalls</p><p class="sp-note">${ST.pkMsg ? esc(ST.pkMsg) : 'Pick a stall on the plan to change its type, remove it or lock it; locked stalls stay when the rest is generated again.'}</p>
      <div class="sp-acts sp-acts1"><button type="button" class="btn sm" data-pk="pickstall">Pick a stall</button>${ST.pk.locked.length ? `<button type="button" class="btn sm primary" data-pk="regen">Regenerate the unlocked</button><button type="button" class="btn sm" data-pk="unlockall">Unlock all</button>` : ''}</div>
      ${sel ? `<div class="sp-sfpick"><b>Stall ${esc(sel.id)} · ${esc(sel.name)}${sel.locked ? ' · locked' : ''}</b><div class="sp-kv"><span>Type</span><b><select class="sp-sel" data-pk="selcat" ${sel.locked ? 'disabled' : ''}>${ST.pk.cats.map((c) => `<option value="${c.id}" ${c.id === sel.cat ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></b></div><div class="sp-acts sp-acts1">${sel.locked ? '' : '<button type="button" class="btn sm" data-pk="lock">Lock</button><button type="button" class="btn sm" data-pk="del">Remove</button>'}</div><p class="sp-note">A changed type keeps the stall's size: check the row still fits it.</p></div>` : ''}
      <p class="sp-flabel">Check with a vehicle</p><p class="sp-note">${hit ? hit.map((h) => `Route ${h.route} (${esc(h.vehicle)}): ${h.stalls.length ? `<span class="sp-bad">${h.stalls.length} stall${h.stalls.length === 1 ? '' : 's'} hit or under the clearance</span> (red on the plan)` : 'no stall hit'}.`).join(' ') : 'Drive a vehicle through this layout: its stalls become obstacles in the Vehicle swept path.'}</p>
      <div class="sp-acts sp-acts1"><button type="button" class="btn sm" data-pk="checkveh">Check with a vehicle</button></div>
      <p class="sp-note">Obstacles: ${esc(src.join(', ') || 'none')}. Module ${fmt(R.module.depth, 2)} + ${fmt(R.module.aisle, 2)} + ${fmt(R.module.depth, 2)} m.</p>
      <p class="sp-note">The geometry, to use in CAD: <button type="button" class="sp-link" data-sa-exp="dxf">DXF</button> · <button type="button" class="sp-link" data-sa-exp="svg">SVG</button> · <button type="button" class="sp-link" data-sa-exp="json">JSON</button> · the stall schedule: <button type="button" class="sp-link" data-sa-exp="csv">CSV</button></p>`; };
  const probe = (x, y) => { const o = cur(), s = o.stalls.find((q) => G.inPoly([x, y], q.footprint || q.poly)); if (!s) return null; return `<div class="sp-kv"><span>Stall ${esc(s.id)}</span><b>${esc(s.name)}${s.locked ? ' · locked' : ''}</b></div><div class="sp-kv"><span>Size</span><b>${s.w} × ${s.l} m</b></div>${s.valid ? '' : `<p class="sp-note sp-bad">${esc(s.reason)}</p>`}`; };
  const layers = () => { const o = cur(), L = [{ name: 'PARKING_AREA', col: '#111827', w: 0.1, items: [{ pts: region.outer, closed: true }, ...region.holes.map((h) => ({ pts: h, closed: true }))] }, { name: 'OBSTACLES', col: '#374151', items: obstacles.map((q) => ({ pts: q.poly, closed: true })) }, { name: 'AISLES', col: '#94a3b8', items: o.aisles.map((a) => ({ pts: a.poly, closed: true })) }];
    for (const c of ST.pk.cats) { const its = o.stalls.filter((s) => s.valid && s.cat === c.id); if (its.length) L.push({ name: 'STALLS_' + c.id.toUpperCase(), label: `${c.name} stalls (${its.length})`, col: c.accessible ? '#2563eb' : '#475569', items: its.map((s) => ({ pts: s.poly, closed: true, fill: CATCOL[c.id] })) }); }
    const acc = o.stalls.filter((s) => s.valid && s.access); if (acc.length) L.push({ name: 'ACCESS_AISLES', col: '#2563eb', items: acc.map((s) => ({ pts: s.access, closed: true })) });
    if ((o.islands || []).length) L.push({ name: 'ISLANDS', col: '#15803d', items: o.islands.map((x) => ({ pts: x.poly, closed: true, fill: '#bbf7d0' })) });
    if ((o.turnarounds || []).length) L.push({ name: 'TURNAROUNDS', col: '#6b7280', items: o.turnarounds.map((p) => ({ pts: p, closed: true })) });
    const arrows = o.aisles.filter((a) => a.flow && a.dir).map((a) => { const c = G.centroid(a.poly), d = a.dir, f = a.flow; return { pts: [[c[0] - d[0] * 2 * f, c[1] - d[1] * 2 * f], [c[0] + d[0] * 2 * f, c[1] + d[1] * 2 * f], [c[0] + d[0] * 1.2 * f - d[1] * 0.6, c[1] + d[1] * 1.2 * f + d[0] * 0.6], [c[0] + d[0] * 2 * f, c[1] + d[1] * 2 * f], [c[0] + d[0] * 1.2 * f + d[1] * 0.6, c[1] + d[1] * 1.2 * f - d[0] * 0.6]] }; });
    if (arrows.length) L.push({ name: 'ARROWS', col: '#475569', items: arrows });
    L.push({ name: 'STALL_NUMBERS', col: '#374151', items: [], texts: o.stalls.filter((s) => s.valid && s.no).map((s) => ({ p: G.centroid(s.poly), text: s.no, size: 0.35 })) });
    L.push({ name: 'LABELS', col: '#111827', items: [], texts: [{ p: G.centroid(region.outer), text: `Option ${o.label}: ${o.total} stalls` }] }); return L; };
  const o0 = cur(); ST.pkLast = o0;
  const r = { X0: box.x0, Y0: box.y0, cell: 1, nx: 1, ny: 1, cells: 1, avg: o0.total, chartHTML: sections, probe, saLayers: layers, saRowsOf: () => rowsOf(cur()),
    views: { layout: { vals: new Float32Array([o0.total]), unit: 'stalls', lo: 0, hi: 1, dec: 0, avg: o0.total, title: `Parking layout · option ${o0.label}`, legendLabels: ['Stall (numbered)', 'Accessible stall and access aisle', 'Drive aisle (arrows: one-way)', 'Turnaround', 'Island', 'Invalid (not counted)', 'Entrance'], legendCols: ['#ffffff', '#2563eb', '#eef0f3', '#9ca3af', '#16a34a', '#dc2626', '#15803d'] },
      types: { vals: new Float32Array([o0.total]), unit: 'stalls', lo: 0, hi: 1, dec: 0, avg: o0.total, title: 'Parking layout · stall types', legendLabels: ST.pk.cats.filter((c) => c.enabled).map((c) => c.name), legendCols: ST.pk.cats.filter((c) => c.enabled).map((c) => CATCOL[c.id] || '#e2e8f0') } },
    paint, foot: `${R.options.length} layout option${R.options.length === 1 ? '' : 's'} in ${fmt(o0.gross)} m², ${ST.pk.kind}`, rows: rowsOf(o0),
    method: `Rows of stall | aisle | stall modules (${fmt(R.module.depth, 2)} + ${fmt(R.module.aisle, 2)} + ${fmt(R.module.depth, 2)} m at ${R.angle}°) laid across the area in ${R.candidates} positions (row directions from the area's longest edges${ST.pk.kind === 'underground' ? ' and the column grid' : ''}, offsets across the module, seed ${ST.pk.seed}); aisles cut to the free floor, cross aisles at the ends of neighbouring aisles, and only aisles reached from an entrance keep stalls. Along each row the free runs are found and the stall types assigned exactly for those runs (${{ A: 'the most stalls', B: 'large first, then the rest', C: 'the target mix by dynamic programming across the runs', D: 'the most stalls, distinct options' }[ST.pk.mode]}); accessible stalls go nearest an entrance. Every stall is checked again: inside the area, clear of obstacles, aisles and other stalls, on a reached aisle. The best found by this search, not a proven optimum. Dimensions are the design assumptions set in the card, not a bylaw; accessible-stall rules are not checked against a code.`,
    results: { stalls: o0.total, byCat: o0.byCat, use: +o0.use.toFixed(3), stallArea: Math.round(o0.stallArea || 0), stallShare: +((o0.use || 0) * 100).toFixed(1), option: o0.label }, settings: { kind: ST.pk.kind, angle: +ST.pk.angle, mode: ST.pk.mode, seed: +ST.pk.seed, label: `Parking layout, option ${o0.label} (Workspace)` } };
  return r; }
/** after an edit or another option: the rows and the plan again, without a new run */
export function refreshPark(ctx) { const ST = ctx.ST; if (!ST.res || !ST.res.saRowsOf) return; const o = chosen(ST); ST.pkLast = o; ST.res.rows = ST.res.saRowsOf(); ST.res.results = { stalls: o.total, byCat: o.byCat, use: +o.use.toFixed(3), stallArea: Math.round(o.stallArea || 0), stallShare: +((o.use || 0) * 100).toFixed(1), option: o.label }; ST.res.settings.label = `Parking layout, option ${o.label} (Workspace)`; ctx.paintRes(ST.res); ctx.drawStudy(); }

// ---- the card's buttons and fields ----
export function onClick(e, ctx) { const ST = ctx.ST; if (ST.id !== VEH && ST.id !== PARK) return false; const b = e.target.closest('[data-sa], [data-va], [data-va-task], [data-va-route], [data-va-zoom], [data-pk], [data-pk-kind], [data-pk-area], [data-pk-mode], [data-pk-opt], [data-pk-saved], [data-sa-exp]'); if (!b || b.tagName === 'INPUT' || b.tagName === 'SELECT' || ST.busy) return false; const d = b.dataset;
  if (d.sa === 'finish') { sketchEnd(ctx, true); return true; } if (d.sa === 'cancel') { sketchEnd(ctx, false); return true; } if (d.sa === 'undo') { if (ST.sk) { ST.sk.pts.pop(); ctx.drawStudy(); preview(ctx); } return true; }
  if (d.saExp) { exportAs(ctx, d.saExp); return true; }
  if (d.vaRoute != null) { ST.va.cur = +d.vaRoute; ctx.drawStudy(); return true; }
  if (d.vaZoom != null) { ST.res && ST.res.saZoom && ST.res.saZoom(+d.vaZoom); return true; }
  if (d.vaTask) { ST.va.task = d.vaTask; ST.va.taskSet = true; ST.va.cur = 0; save(ST); ctx.drawStudy(); preview(ctx); return true; }
  if (d.va === 'pickthr') { sketchStart(ctx, 'thr'); return true; }
  if (d.va === 'picktr') { sketchStart(ctx, 'tr'); return true; }
  if (d.va === 'tryall') { tryAll(ctx); return true; }
  if (d.va === 'tryallstop') { stop(); return true; }
  if (d.va === 'sheet') { b.disabled = true; Promise.resolve(ctx.xlAddView && ctx.xlAddView()).then((ok) => { b.textContent = ok ? 'Added to the report ✓ (Export list)' : 'Could not add'; ctx.toastXL && ctx.toastXL(ok ? 'Vehicle access sheet added to the Export list' : 'Could not add'); }); return true; }
  if (d.va === 'tryallcsv') { const T = ST.vaAll; if (T && T.rows) dl('swept-path-every-vehicle-' + new Date().toISOString().slice(0, 10) + '.csv', '\ufeff' + [['Vehicle', 'Overall length (m)', 'Result', 'Least clearance (m)', 'Tightest turn (m)', 'Swept area (m²)', 'Why'], ...T.rows.map((r) => [r.name, r.len, r.result, r.clear ?? '', r.turn ?? '', r.swept ?? '', r.why || ''])].map((l) => l.map((c) => /[",\n]/.test(String(c)) ? '"' + String(c).replace(/"/g, '""') + '"' : c).join(',')).join('\r\n'), 'text/csv'); return true; }
  if (d.va === 'draw') { sketchStart(ctx, 'route', ST.va.cur); return true; }
  if (d.va === 'movept') { sketchStart(ctx, 'movept', ST.va.cur); return true; }
  if (d.va === 'clearroute') { const r = ST.va.routes[ST.va.cur]; r.pts = []; r.rev = []; r.radii = []; save(ST); ctx.drawStudy(); preview(ctx); return true; }
  if (d.va === 'drawobs') { sketchStart(ctx, 'vobs'); return true; } if (d.va === 'clearobs') { ST.va.drawn = []; save(ST); ctx.drawStudy(); preview(ctx); return true; }
  if (d.va === 'savecustom') { const v = vehOf(ST, ST.va.cur), name = (globalThis.prompt ? globalThis.prompt('A name for this vehicle', v.custom ? v.name : v.name + ' (mine)') : v.name + ' (mine)'); if (!name) return true; const list = V.loadCustom(), nv = v.custom && list.some((x) => x.id === v.id) ? { ...v, name } : V.duplicate(v, name); V.saveCustom([...list.filter((x) => x.id !== nv.id), nv]); ST.va.routes[ST.va.cur].veh = nv.id; delete ST.va.prof[ST.va.cur]; save(ST); ctx.drawStudy(); return true; }
  if (d.va === 'resetprof') { delete ST.va.prof[ST.va.cur]; save(ST); ctx.drawStudy(); return true; }
  if (d.pkKind) { ST.pk.kind = d.pkKind; save(ST); ctx.drawStudy(); preview(ctx); return true; } if (d.pkArea) { ST.pk.area = d.pkArea; save(ST); ctx.drawStudy(); preview(ctx); return true; } if (d.pkMode) { ST.pk.mode = d.pkMode; save(ST); ctx.drawStudy(); return true; }
  if (d.pkOpt) { ST.pk.opt = d.pkOpt; ST.pk.edits = {}; ST.pk.sel = null; save(ST); refreshPark(ctx); return true; }
  const P = ST.pk;
  if (d.pk === 'drawarea') { sketchStart(ctx, 'parea'); return true; } if (d.pk === 'drawhole') { sketchStart(ctx, 'phole'); return true; } if (d.pk === 'drawramp') { sketchStart(ctx, 'pramp'); return true; }
  if (d.pk === 'clearholes') { P.holes = []; P.ramps = []; save(ST); ctx.drawStudy(); preview(ctx); return true; } if (d.pk === 'addent') { sketchStart(ctx, 'entrance'); return true; } if (d.pk === 'clearent') { P.ent = []; save(ST); ctx.drawStudy(); preview(ctx); return true; }
  if (d.pk === 'pickstall') { ST.pkMsg = ''; sketchStart(ctx, 'pickstall'); return true; }
  if (d.pk === 'del' || d.pk === 'lock') { const o = chosen(ST), s = o && o.stalls.find((x) => x.id === P.sel); if (!s) return true; if (d.pk === 'lock') P.locked.push({ cat: s.cat, name: s.name, w: s.w, l: s.l, poly: s.poly, footprint: s.footprint, access: s.access }); P.edits[s.id] = { del: true }; P.sel = null; save(ST); refreshPark(ctx); return true; }
  if (d.pk === 'unlockall') { P.locked = []; save(ST); refreshPark(ctx); return true; }
  if (d.pk === 'regen') { ctx.run(); return true; }
  if (d.pk === 'edit') { parkEdit(ctx, !P.editOn); return true; }
  if (d.pk === 'undo' || d.pk === 'redo') { parkUndo(ctx, d.pk === 'undo' ? -1 : 1); return true; }
  if (d.pk === 'rot' && P.geo) { geoPush(P); P.geo = { ...P.geo, fixed: { angle: (((P.geo.fixed.angle + (+b.dataset.d || 0)) % 180) + 180) % 180, offset: null }, lineShift: {}, trims: {} }; save(ST); ctx.run(); return true; }
  if (d.pk === 'cleargeo') { P.geo = null; P.geoHist = []; P.geoFut = []; editOff(); P.editOn = false; save(ST); ctx.run(); return true; }
  if (d.pk === 'keep') { const o = ST.pkLast; if (!o) return true; P.saved = [...(P.saved || []), { name: 'Layout ' + ((P.saved || []).length + 1), total: o.total, geo: P.geo ? JSON.parse(JSON.stringify(P.geo)) : null, ent: P.ent.map((q) => q.slice()), opt: P.opt, edits: { ...P.edits } }]; save(ST); ctx.drawStudy(); return true; }
  if (d.pkSaved != null) { const x = (P.saved || [])[+d.pkSaved]; if (!x) return true; P.geo = x.geo ? JSON.parse(JSON.stringify(x.geo)) : null; P.ent = x.ent.map((q) => q.slice()); P.opt = x.opt || 'A'; P.edits = { ...(x.edits || {}) }; save(ST); ctx.run(); return true; }
  if (d.pk === 'checkveh') { ST.va.obs.parking = true; save(ST); ctx.openStudy(VEH); return true; }
  return false; }
export function onChange(e, ctx) { const ST = ctx.ST; if (ST.id !== VEH && ST.id !== PARK) return false; const t = e.target, d = t.dataset, A = ST.va, P = ST.pk, i = A.cur, val = t.type === 'checkbox' ? t.checked : t.value;
  if (d.va === 'stop') A.stop = t.value; else if (d.va === 'rev') A.rev = !!val; else if (d.va === 'ent') A.ent = +t.value; else if (d.va === 'jn') A.jn = { j: +t.value, from: 0, to: 1 }; else if (d.va === 'jfrom') A.jn = { ...A.jn, from: +t.value }; else if (d.va === 'jto') A.jn = { ...A.jn, to: +t.value };
  else if (d.va === 'veh') { if (t.value === 'custom') { A.routes[i].veh = 'custom'; A.prof[i] = { ...JSON.parse(JSON.stringify(V.CUSTOM_BASE)) }; } else { A.routes[i].veh = t.value; delete A.prof[i]; } }
  else if (d.vaP) { const v = A.prof[i] || vehOf(ST, i); v[d.vaP] = +t.value; if (d.vaP === 'length') { /* the length is shown; the overhangs and wheelbase drive the outline */ } A.prof[i] = v; }
  else if (d.vaT) { const v = A.prof[i] || vehOf(ST, i); v.trailer[d.vaT] = +t.value; A.prof[i] = v; }
  else if (d.va === 'on2') A.routes[1].on = !!val; else if (d.va === 'speed') A.routes[i].speed = t.value; else if (d.va === 'delay') A.routes[i].delay = t.value; else if (d.va === 'clear') A.clear = +t.value || 0.3; else if (d.va === 'avoid') A.avoid = !!val;
  else if (d.vaObs) A.obs[d.vaObs] = !!val; else if (d.vaRev != null) A.routes[i].rev[+d.vaRev] = !!val; else if (d.vaRad != null) A.routes[i].radii[+d.vaRad] = t.value === '' ? null : +t.value;
  else if (d.pkCat != null) { const c = P.cats[+d.pkCat], k = d.k; c[k] = k === 'enabled' ? !!val : k === 'share' ? (t.value === '' ? null : +t.value / 100) : +t.value; }
  else if (d.pk === 'std') { P.std = t.value; const fresh = PK.categoriesFor(P.std); P.cats = fresh.map((c) => { const old = P.cats.find((x) => x.id === c.id); return old ? { ...c, enabled: old.enabled, count: old.count, share: old.share } : c; }); P.aisle = ''; }
  else if (d.pk === 'dead') P.deadEnds = val ? 'turnaround' : 'allow'; else if (d.pk === 'islends') P.islandEnds = !!val; else if (d.pk === 'islevery') P.islandEvery = +t.value || 0; else if (d.pk === 'ada') P.adaAuto = !!val; else if (d.pk === 'cars' || d.pk === 'occ') { if (d.pk === 'cars') P.cars = !!val; else P.occ = +t.value; save(ST); if (ST.pkLast) park3d(ctx, ST.pkLast); ctx.drawStudy(); return true; }
  else if (d.pk === 'rotto' && P.geo) { geoPush(P); P.geo = { ...P.geo, fixed: { angle: ((((+t.value || 0) % 180) + 180) % 180), offset: null }, lineShift: {}, trims: {} }; save(ST); ctx.run(); return true; }
  else if (d.pk === 'angle') { P.angle = +t.value; } else if (d.pk === 'aisle') P.aisle = t.value; else if (d.pk === 'oneway') P.oneWay = !!val; else if (d.pk === 'setback') P.setback = +t.value || 0; else if (d.pk === 'wall') P.wall = +t.value || 0;
  else if (d.pk === 'seed') P.seed = Math.max(1, Math.round(+t.value || 1));
  else if (d.pk === 'selcat') { if (P.sel) { P.edits[P.sel] = { cat: t.value }; save(ST); refreshPark(ctx); } return true; }
  else return false;
  save(ST); ctx.drawStudy(); if (!ST.res) preview(ctx); return true; }

// ---- exports ----
function exportAs(ctx, kind) { const ST = ctx.ST, r = ST.res; if (!r || !r.saLayers) return; const L = r.saLayers(), base = (ST.id === VEH ? 'swept-path' : 'parking-layout') + '-' + new Date().toISOString().slice(0, 10);
  const note = ST.id === VEH ? 'Kinematic screening for early design; not a certified swept-path or fire-access study.' : 'Layout screening for early design; dimensions are design assumptions, not a bylaw.';
  if (kind === 'svg') return dl(base + '.svg', CAD.svg(L, { title: r.views[r.view || Object.keys(r.views)[0]].title, note }), 'image/svg+xml');
  if (kind === 'dxf') return dl(base + '.dxf', CAD.dxf(L), 'application/dxf');
  // (2026-11-28) the stall schedule: one line per stall counted, numbered as on the plan
  if (kind === 'csv' && ST.id !== VEH) { const c = chosen(ST), q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`, rows = c.stalls.filter((s) => s.valid).map((s) => ({ s, c: G.centroid(s.poly) })).sort((a, b) => String(a.s.no).localeCompare(String(b.s.no), 'en', { numeric: true }));
    return dl(base + '-stall-schedule.csv', '\ufeff' + [['stall', 'type', 'width_m', 'length_m', 'row', 'shared_access_aisle', 'locked', 'x_m', 'y_m'], ...rows.map(({ s, c: p }) => [s.no || s.id, s.name, s.w, s.l, s.rowLabel || '', s.shared || s.sharedWith ? 'yes' : '', s.locked ? 'yes' : '', p[0].toFixed(2), p[1].toFixed(2)])].map((r) => r.map(q).join(',')).join('\n'), 'text/csv'); }
  const o = ST.id === VEH ? { study: 'Vehicle swept path', note, settings: { routes: ST.va.routes, vehicles: (r.saRuns || []).map((x) => x.vehicle), clearance: +ST.va.clear }, results: (r.saRuns || []).map((x) => ({ route: x.routeNo + 1, status: x.status, reasons: x.reasons, length: x.length, rMin: x.rMin, rReached: x.rReached, minClear: x.minClear, collisions: x.collisions, tooNear: x.tooNear, infeasible: x.infeasible, swept: x.swept, cell: x.cell, envelope: x.envelope.loops, path: x.poses.filter((_, i) => i % 4 === 0).map((p) => [+p.x.toFixed(3), +p.y.toFixed(3), +p.th.toFixed(4)]) })), pair: r.saPair }
    : (() => { const c = chosen(ST); return { study: 'Parking layout', note, settings: { ...ST.pk, sel: undefined }, option: { label: c.label, total: c.total, byCat: c.byCat, gross: c.gross, stallArea: c.stallArea, circArea: c.circArea, use: c.use, notes: c.notes, stalls: c.stalls.map((s) => ({ id: s.id, cat: s.cat, valid: s.valid, reason: s.reason, locked: !!s.locked, poly: s.poly })), aisles: c.aisles } }; })();
  dl(base + '.json', JSON.stringify(o, null, 1), 'application/json'); }
function dl(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
