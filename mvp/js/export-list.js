// The export list (2026-11-09): what a project's report will hold, collected from the studies (a view, a series of 12 months or
// 4 seasons, a section), kept per project in this browser (IndexedDB), then exported together: a report (PDF, US Letter portrait:
// cover with contents, one page per item with its pictures, legend, key results, method and basis, and a closing page on the
// basis and limits), editable slides (PPTX), or every picture (ZIP). Every item records what it was computed from, and the list
// marks an item whose model has changed since.
//   item: { id, kind: 'view' | 'series' | 'section', study, title, sub, pictures: [{ label, blob }], cols,
//           legend: { lo, hi, unit, dec, stops } | null, rows: [[label, value]], method, basis, notes: [..], modelKey, at (ISO),
//           tables?: [{ title, head, rows, widths?, note? }] (printed on the page after the item's own) }
import { zip } from './zip-store.js';
import { buildPptx } from './pptx.js';
import { legendModel, rgbAt, drawLegendBar } from './legend-model.js?v=fig2-20261205-1';
import { fieldSVG, fieldOnPdf } from './field-svg.js?v=fig2-20261205-1';
const csvOf = (T) => [T.head, ...T.rows].map((r) => r.map((c) => { const v = plain(String(c ?? '')); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',')).join('\r\n');

const DB = 'plotcloud-export-list', STORE = 'lists';
const idb = () => new Promise((res, rej) => { const q = indexedDB.open(DB, 1); q.onupgradeneeded = () => q.result.createObjectStore(STORE); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
async function tx(mode, fn) { const d = await idb(); return new Promise((res, rej) => { const t = d.transaction(STORE, mode), s = t.objectStore(STORE), r = fn(s); t.oncomplete = () => { d.close(); res(r && 'result' in r ? r.result : undefined); }; t.onerror = () => { d.close(); rej(t.error); }; }); }
const MEM = new Map();   // when IndexedDB is not available (a private window), the list lives while the page is open
export async function loadList(pid) { try { return (await tx('readonly', (s) => s.get(pid))) || { title: '', items: [] }; } catch { return MEM.get(pid) || { title: '', items: [] }; } }
export async function saveList(pid, list) { MEM.set(pid, list); try { await tx('readwrite', (s) => s.put(list, pid)); return true; } catch { return false; } }

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const plain = (v) => String(v ?? '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const num = (v, d = 1) => Number(v || 0).toLocaleString('en', { maximumFractionDigits: d, minimumFractionDigits: d });
const local = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const day = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const slug = (s) => String(s || 'plotcloud').replace(/[^\w-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').toLowerCase();
const KIND = { view: 'View', series: 'Series', section: 'Section' };
const bytes = async (b) => new Uint8Array(await b.arrayBuffer());
const dataURL = (b) => new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });
const imgOf = (b) => new Promise((res, rej) => { const u = URL.createObjectURL(b), i = new Image(); i.onload = () => { res(i); setTimeout(() => URL.revokeObjectURL(u), 1000); }; i.onerror = rej; i.src = u; });
export const canvasBlob = (c, type = 'image/jpeg', q = 0.92) => new Promise((r) => c.toBlob(r, type, q));
const isPng = (b) => !!b && /png/i.test(b.type || '');   // report figures are PNG since 2026-12-03 (no JPEG artefacts on flat colour and thin lines); older ones JPEG
const imgKey = (b) => (isPng(b) ? 'png' : 'jpeg');

// the panel in the Workspace's popover: the items in order, each with its status; the report's title; the exports
export function renderList(host, list, { project, modelKey, onChange, onExport, busy }) {
  const items = list.items, stale = (it) => it.modelKey && modelKey && it.modelKey !== modelKey;
  for (const u of host.__urls || []) URL.revokeObjectURL(u); host.__urls = [];
  const thumb = (it) => { const b = it.pictures[0]?.blob; if (!b) return ''; const u = URL.createObjectURL(b); host.__urls.push(u); return `<img src="${u}" alt="">`; };
  host.innerHTML = `<h3>Export list</h3>${items.length ? `<label class="sp-field">Report title<input class="sp-in" data-xl="title" value="${esc(list.title || 'Building Performance Simulation Report')}" maxlength="120"></label>
    <ol class="xl-items">${items.map((it, i) => `<li class="xl-it${stale(it) ? ' stale' : ''}"><span class="xl-th">${thumb(it)}${it.pictures.length > 1 ? `<i>${it.pictures.length}</i>` : ''}</span><span class="xl-tx"><b>${esc(it.title)}</b><small>${esc(KIND[it.kind])} · ${esc(it.sub || '')}</small>${stale(it) ? '<small class="sp-warn">The model has changed since: add it again to update it.</small>' : ''}</span>
      <span class="xl-bt"><button type="button" data-xl="up" data-i="${i}" ${i ? '' : 'disabled'} aria-label="Move up" title="Move up">↑</button><button type="button" data-xl="down" data-i="${i}" ${i < items.length - 1 ? '' : 'disabled'} aria-label="Move down" title="Move down">↓</button><button type="button" data-xl="del" data-i="${i}" aria-label="Remove ${esc(it.title)}" title="Remove">×</button></span></li>`).join('')}</ol>
    <div class="xl-acts"><button type="button" class="btn sm primary" data-xl="pdf" ${busy ? 'disabled' : ''}>Report (PDF)</button><button type="button" class="btn sm" data-xl="pptx" ${busy ? 'disabled' : ''}>Slides (PPTX)</button><button type="button" class="btn sm" data-xl="zip" ${busy ? 'disabled' : ''}>Pictures (ZIP)</button><button type="button" class="btn sm xl-clear" data-xl="clear" ${busy ? 'disabled' : ''} title="Remove every item from the list">Clear list</button></div>
    <p class="sp-note xl-status" aria-live="polite">${busy ? esc(busy) : `${items.length} item${items.length === 1 ? '' : 's'}, ${items.reduce((a, it) => a + it.pictures.length, 0)} pictures. Each page states what it was computed from.`}</p>`
    : `<p class="sp-note" style="margin-top:0">${host.__undo ? `List cleared (${host.__undo.length} item${host.__undo.length === 1 ? '' : 's'}). <button type="button" class="sp-link" data-xl="undo">Undo</button>` : 'Nothing yet. Press Add to Export list under a study result, or tick the simulations below and Generate pictures; they come here, ready to export together as a report, slides or pictures.'}</p>`}`;
  host.onclick = async (e) => { const b = e.target.closest('[data-xl]'); if (!b || b.tagName === 'INPUT') return; const k = b.dataset.xl, i = +b.dataset.i;
    if (k === 'up' && i > 0) { [items[i - 1], items[i]] = [items[i], items[i - 1]]; onChange(); }
    else if (k === 'down' && i < items.length - 1) { [items[i + 1], items[i]] = [items[i], items[i + 1]]; onChange(); }
    else if (k === 'del') { items.splice(i, 1); onChange(); }
    else if (k === 'clear') { host.__undo = items.splice(0, items.length); onChange(); }   // one click; Undo brings them back until the next change
    else if (k === 'undo' && host.__undo) { items.push(...host.__undo); host.__undo = null; onChange(); }
    else if (['pdf', 'pptx', 'zip'].includes(k)) onExport(k); };
  const t = host.querySelector('[data-xl=title]'); if (t) t.onchange = () => { list.title = t.value.trim(); onChange(false); };
}

// ---- the report
// ---- the report, written as a North American building performance simulation report (2026-11-09): English (US spelling),
// US Letter (8.5 × 11 in) portrait, dates written out; a cover with the project information, a summary of results, one
// chapter per analysis (objective, method, references, inputs and boundary conditions, results, assumptions and limitations,
// numbered figures) and a closing page on the limits. References are those the methods use, and are given as informative.
const LIMITS = 'The analyses in this report were computed in SimuSite from the model, inputs and settings stated in each chapter. They are design-stage screening analyses intended to inform design decisions. They are not a certification, a code-compliance demonstration, a LEED submission or an engineering sign-off. Each result applies only to the model version and the project conditions it states; when either changes, the analysis should be run again.';
const DOC = {
  sunhours: { name: 'Direct Sunlight Hours', refs: ['Ladybug Tools, ladybug-core Sunpath and LB Direct Sun Hours (method followed: sun path, timestep, 0.1 m test-point offset, 90° cut-off)', 'NOAA Solar Calculator algorithm (solar position, as implemented in Ladybug)'], limit: 'Direct sun only: no diffuse skylight, reflected light or atmospheric attenuation. A screening of sun access, not a shadow study prepared to a municipal terms of reference.' },
  radiation: { name: 'Incident Solar Radiation', refs: ['Project weather file (EPW): direct normal and diffuse horizontal irradiance', 'NOAA Solar Calculator algorithm (solar position)'], limit: 'Ground-reflected radiation is not included; surroundings beyond the modeled context are taken as unobstructed.' },
  skyview: { name: 'Sky View', refs: ['Ladybug Tools, LB View Percent (Sky View) and ladybug-core view_sphere dome patches (method followed: patch resolution, 0.1 m offset, 2·cos weighting)', 'Tregenza, P. R. (1987). Subdivision of the sky hemisphere for luminance measurements. Lighting Research & Technology 19(1)'], limit: 'Geometric sky exposure only; no weather data.' },
  utci: { name: 'Outdoor Thermal Comfort (UTCI)', refs: ['Bröde et al. (2012), Deriving the operational procedure for the Universal Thermal Climate Index (UTCI), International Journal of Biometeorology 56'], limit: 'Wind speed and mean radiant temperature are simplified for screening.' },
  wind: { name: 'Pedestrian-Level Wind', refs: ['Two-dimensional lattice-Boltzmann flow at pedestrian height (speed ratio to the reference wind)'], limit: 'A two-dimensional laminar slice of the flow at pedestrian height: no flow over roofs or down facades. Against the AIJ wind-tunnel benchmark (Case A) its pattern agrees but its speeds are about 13 % low. It shows where the ground is relatively windy or calm; the Lawson classes are a relative pattern, and no areas or shares are given. Not a wind tunnel test or a three-dimensional CFD study.' },
  daylight: { name: 'Daylight Performance (sDA300/50% and ASE1000,250)', refs: ['IES LM-83, Approved Method: IES Spatial Daylight Autonomy (sDA) and Annual Sunlight Exposure (ASE)', 'LEED v4.1 BD+C, EQ Credit: Daylight, Option 1 (informative)'], limit: 'A screening of the metrics LEED v4.1 Daylight uses, not a simulation prepared for a LEED submission.' },
  vent: { name: 'Natural Ventilation (Air Change Rate)', refs: ['ASHRAE Handbook—Fundamentals, Chapter 24: Airflow Around Buildings (informative)', 'ANSI/ASHRAE Standard 62.1, Natural Ventilation Procedure (informative)', 'AIVC, Guide to Energy Efficient Ventilation (wind pressure coefficients)', 'de Gids and Phaff (1982), single-sided ventilation'], limit: 'Each room is treated as a fully mixed zone; results are air change rates, not air speeds or temperatures. Not CFD and not a code calculation.' },
  acoustics: { name: 'Room Acoustics (Reverberation Time)', refs: ['DIN 18041:2016, Acoustic quality in rooms (reverberation time targets used)', 'ANSI/ASA S12.60 and LEED v4.1 EQ Credit: Acoustic Performance (informative North American references)'], limit: 'Statistical reverberation (Sabine or Eyring) from room volume and finishes; no ray tracing. STI is estimated from reverberation only.' },
  spacesyntax: { name: 'Spatial Configuration (Visibility Graph Analysis)', refs: ['Turner, Doxa, O’Sullivan and Penn (2001), From isovists to visibility graphs, Environment and Planning B 28'], limit: 'Configurational analysis of the plan; it does not predict occupant numbers.' },
  'fire-evacuation': { name: 'Fire Evacuation (Required Safe Egress Time)', refs: ['SFPE Handbook of Fire Protection Engineering, 5th ed. (2016), Employing the Hydraulic Model in Assessing Emergency Movement (walking speeds, specific flows of doors and stairs)', 'BSI PD 7974-6:2019, Human factors: life safety strategies, occupant evacuation, behaviour and condition (detection, alarm and pre-movement times)', 'IBC 2021 Table 1004.5, Maximum floor area allowances per occupant (occupant load)'], limit: 'A screening of the evacuation time (RSET): no fire or smoke is computed, so there is no available safe egress time (ASET) to compare with, and it is not a code compliance check. Pre-movement times and occupant loads are assumptions stated in the inputs; routes through the room of fire origin stay open and lifts are not used.' },
  shadebenefit: { name: 'Shade Benefit', refs: ['Project weather file (EPW): hourly air temperature (hot and cool hours)'], limit: 'Where the design’s shade falls in hot hours (a benefit) or in cool hours (a cost); no thermal model of the people or the surfaces.' },
  solarenvelope: { name: 'Solar Envelope', refs: ['Knowles, R. L. (1981). Sun Rhythm Form. MIT Press (the solar envelope concept)'], limit: 'The height limit that keeps the chosen sun on the surrounding buildings; a design aid, not a zoning determination.' },
  snow: { name: 'Snow Drift Screening', refs: ['Project weather file (EPW): wind in hours at or below 0 °C'], limit: 'Where wind-driven snow tends to drift and scour round the buildings, from a 2D wind flow; the weights in kPa are of the one snowfall chosen, an illustration, not a design snow load (NBC 4.1.6 or ASCE 7).' },
  stormwater: { name: 'Stormwater Runoff and Ponding', refs: ['Runoff coefficients by surface cover (rational method, informative)'], limit: 'One design storm chosen in the study (not local rainfall statistics) over the modeled ground; no pipes, inlets or infiltration over time.' },
  watersound: { name: 'Water Sound Levels', refs: ['ISO 9613-1 (1993), atmospheric absorption (informative)', 'Spreading from point and line sources, −20 log r and −10 log r (ISO 9613-2, informative)', 'WHO (1999), Guidelines for Community Noise (reference levels)'], limit: 'Sound levels from the site’s water as point and line sources spreading over distance; the sound power of the water is an assumed share of its energy, so levels are uncertain by about ±10 dB: for comparing places and rooms, not measurements.' },
  views: { name: 'Quality Views', refs: ['LEED v4.1 BD+C, EQ Credit: Quality Views (informative)'], limit: 'A screening of view access from the floor; not a LEED submission.' },
  movementdepth: { name: 'Movement and Depth (Visibility Graph Analysis)', refs: ['Turner, Doxa, O’Sullivan and Penn (2001), From isovists to visibility graphs, Environment and Planning B 28'], limit: 'Configurational analysis of the plan; it does not predict occupant numbers.' },
  isovist: { name: 'Isovists (Seen and Blind Areas)', refs: ['Benedikt, M. L. (1979). To take hold of space: isovists and isovist fields. Environment and Planning B 6'], limit: 'What can be seen from the chosen points at eye height; furniture taller than the eye blocks the view.' },
  'vehicle-swept-path': { name: 'Vehicle Swept Path', refs: ['Coulter (1992), Implementation of the pure pursuit path tracking algorithm, CMU-RI-TR-92-01 (steering)'], limit: 'A kinematic screening at low speed on a drawn route: steering and its rate limited, trailer off-tracking computed, clearance to the obstacles checked. Vehicle presets are typical dimensions, not manufacturer data; no tyre slip or dynamics. Screening for early design, not a certified swept-path or fire-access study.' },
  'parking-layout': { name: 'Parking Layout', refs: [], limit: 'Rows of stall and aisle modules found by a seeded search over row directions and offsets; stall types assigned exactly for the rows found; every stall checked. The best found, not a proven optimum. Dimensions are design assumptions, not a bylaw; accessible-stall rules are not checked against a code.' },
  wayfinding: { name: 'Wayfinding and Signage Priority', refs: ['Turner, Doxa, O’Sullivan and Penn (2001), From isovists to visibility graphs, Environment and Planning B 28 (visual depth)'], limit: 'Routes from the lift lobbies, stair landings and entrances over the drawn floor; decision points ranked by a Signage Priority Score from stated factors. A screening of where signs are most needed, not a measured navigation success rate; groups are read from room names.' },
  privacy: { name: 'Visual Privacy', refs: [], limit: 'Lines of sight from the street and from facing buildings into the rooms at eye height; curtains and glazing tints are not modeled.' },
  evac: { name: 'Circulation (Walks Between Rooms)', refs: [], limit: 'Shortest walks between the rooms, weighted by how often each room is used; not an evacuation analysis.' },
  cameras: { name: 'Security Camera Coverage', refs: [], limit: 'Floor area seen by the chosen cameras at their mounting height; lighting and image quality are not modeled.' },
  structure: { name: 'Structural Frame Screening', refs: ['NBC 2020, Division B, Part 4: load combinations (informative)'], limit: 'A structure laid out from the drawn walls and analyzed as a linear 3D frame for early design: no earthquake, second-order (P-Δ), connection or code checks. An engineer designs the structure.' },
  section: { name: 'Building Section', refs: [], limit: '' } };
const docOf = (it) => DOC[it.study] || { name: it.title, refs: [], limit: '' };
const usage = (t) => String(t || '').replace(/\bcolour/g, 'color').replace(/\bColour/g, 'Color').replace(/\bcentre/g, 'center').replace(/\bmetres\b/g, 'meters').replace(/\bmetre\b/g, 'meter').replace(/\bmodelled\b/g, 'modeled').replace(/\banalyse/g, 'analyze');
// a method written for a report: no screen language, US spelling
const methodText = (t) => usage(plain(t).replace(/Project props(\s*›\s*\w+)?/g, 'the project settings').split(/(?<=\.)\s+/).filter((x) => !/detailed page|Workspace|this page|click|Start again/i.test(x)).join(' '));
const usDate = (t) => new Date(t).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
const usTime = (t) => new Date(t).toLocaleString('en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
// a chapter's title: the analysis, then what this one shows (a day, a season set, a wind), written once
const cap1 = (v) => (v && /^[a-z]{2}/.test(v) ? v.charAt(0).toUpperCase() + v.slice(1) : v || '');   // "sDA300" stays as written
const variantOf = (it) => { if (it.kind === 'series') return /12 months/.test(it.title) ? (it.study === 'sunhours' ? 'Twelve Months (21st of Each Month)' : 'Monthly') : (it.study === 'sunhours' ? 'Equinoxes and Solstices' : 'Seasonal');
  // what this item shows: every part of its title but the study's own name (2026-11-18: before, only the last part, so four views of one
  // level read the same: "Room Acoustics — Level 1" four times)
  // (a section's own name, "Section A", is in the title already; a single part keeps the old form: "air changes, wind from E…" → "Wind from E…")
  const study = String(it.sub || '').split(' · ')[0].trim().toLowerCase(), all = String(it.title).split(' · ').map((x) => x.trim()).filter(Boolean);
  if (all.length < 2) return ''; if (it.kind === 'section') return cap1(all.at(-1).replace(/^[a-z][a-z ]*, (?=[a-z])/, ''));   // a section's title is "Section A · study · what": the what, as before
  const keep = all.filter((x) => x.toLowerCase() !== study);
  return keep.length === 1 ? cap1(keep[0].replace(/^[a-z][a-z ]*, (?=[a-z])/, '')) : cap1(keep.join(', ')); };
const headOf = (it) => { const v = variantOf(it), sec = it.kind === 'section' ? String(it.title).split(' · ')[0] : ''; if (sec) return it.study === 'section' ? `Building ${sec}` : `${sec} — ${docOf(it).name}${v ? ': ' + v : ''}`; return `${docOf(it).name}${v ? ' — ' + v : ''}`; };
export const headOfItem = (it) => headOf(it);   // for the tests
const inputsOf = (it) => (it.inputs && it.inputs.length ? it.inputs : [['Basis', it.basis || '']]).concat([['Computed', usTime(it.at)]]);
// the headline: a series by its range across the figures (lowest and highest), any other by its first result
const headline = (it) => { const R = it.rows || [];
  if (it.kind === 'series' && R.length > 1) { const v = R.map(([k, x]) => ({ k: plain(k), n: parseFloat(plain(x)), u: (/^[-\d.,]+\s*(\S+)/.exec(plain(x)) || [])[1] || '' })).filter((q) => Number.isFinite(q.n));
    if (v.length > 1) { const lo = v.reduce((a, q) => (q.n < a.n ? q : a)), hi = v.reduce((a, q) => (q.n > a.n ? q : a)); return `Average ${lo.n}–${hi.n} ${lo.u} across the ${v.length} figures (lowest ${lo.k}, highest ${hi.k})`; } }
  const r = R[0]; return r ? `${plain(r[0])}: ${plain(r[1])}` : '—'; };
function legendCanvas(L, w = 900, h = 150) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  drawLegendBar(g, 24, 20, w - 48, 34, L, 24); g.textAlign = 'left'; g.fillStyle = '#374151'; g.font = '500 24px Inter, Arial, sans-serif'; g.fillText(L.unit || '', 24, 106); return c; }   // ticks at the view's labels or five values (2026-12-03)   // the unit on its own line: long units fit

export async function exportList(kind, list, ctx) {
  const items = list.items, title = list.title || 'Building Performance Simulation Report', base = `${slug(ctx.project)}-simulation-report-${day(Date.now())}`;
  if (kind === 'zip') { const files = []; for (const [n, it] of items.entries()) { const dir = `${String(n + 1).padStart(2, '0')}-${slug(headOf(it))}`;
      for (const [k, p] of it.pictures.entries()) { const nm = `${dir}/figure-${n + 1}-${k + 1}-${slug(p.label || it.title)}`; files.push({ name: `${nm}.${isPng(p.blob) ? 'png' : 'jpg'}`, data: await bytes(p.blob) });
        // (2026-12-05) a result on the plan also as a vector drawing (SVG): sharp at any size, for CAD and layout software
        if (p.vec) try { files.push({ name: `${nm}.svg`, data: fieldSVG(p.vec, p.vec.text || { title: p.label || it.title }) }); } catch (e) { console.warn('svg', e); } }
      // and its tables (the space-by-space results) as CSV
      for (const [k, T] of (it.tables || []).entries()) files.push({ name: `${dir}/table-${n + 1}-${k + 1}-${slug(T.title || 'table')}.csv`, data: csvOf(T) }); }
    files.push({ name: 'report.json', data: JSON.stringify({ title, project: ctx.project, location: ctx.site, coordinates: ctx.coords, climateData: ctx.weather || null, generated: new Date().toISOString(), items: items.map((it, n) => ({ number: n + 1, analysis: headOf(it), kind: it.kind, study: it.study, figures: it.pictures.map((p, k) => `Figure ${n + 1}.${k + 1} ${p.label || ''}`.trim()), legend: it.legend && { from: it.legend.lo, to: it.legend.hi, unit: it.legend.unit }, results: it.rows, objective: it.objective || null, method: methodText(it.method), references: docOf(it).refs, inputs: inputsOf(it), tables: (it.tables || []).map((T) => ({ title: T.title, head: T.head, rows: T.rows, note: T.note || null })), limitations: [docOf(it).limit, ...(it.notes || []).map(usage)].filter(Boolean), computed: it.at })), disclaimer: LIMITS }, null, 2) });
    return { name: base + '.zip', blob: new Blob([zip(files)], { type: 'application/zip' }) }; }
  if (kind === 'pptx') return { name: base + '.pptx', blob: new Blob([await pptx(items, title, ctx)], { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' }) };
  return { name: base + '.pdf', blob: await pdf(items, title, ctx) };
}

async function pdf(items, title, ctx) {
  const { PDF, font } = await pdfDeps(), d = new PDF({ orientation: 'portrait', unit: 'mm', format: 'letter', compress: true }); d.addFileToVFS('DejaVuSans.ttf', font); d.addFont('DejaVuSans.ttf', 'DejaVu', 'normal'); d.setFont('DejaVu');
  d.setProperties({ title, subject: `${ctx.project}${ctx.site ? ' · ' + ctx.site : ''}`, author: ctx.author || '', creator: 'SimuSite', keywords: 'building performance simulation, screening analysis' });
  const W = d.internal.pageSize.getWidth(), H = d.internal.pageSize.getHeight(), mg = 16, ink = [17, 24, 39], sub = [75, 85, 99], line = [209, 213, 219], issued = usDate(Date.now());
  // footers go on last (2026-11-18), once the number of pages is known: the summary and the closing notes can run over several pages
  const foot = (n, N) => { d.setDrawColor(...line); d.setLineWidth(0.2); d.line(mg, H - 12, W - mg, H - 12); d.setFontSize(8); d.setTextColor(...sub); d.text(`${ctx.project} · ${title} · Issued ${issued}`, mg, H - 7.5); d.text(`Page ${n} of ${N}`, W - mg, H - 7.5, { align: 'right' }); };
  const wrap = (t, w, size, x, y, col = sub, lh = 0.42) => { d.setFontSize(size); d.setTextColor(...col); const ls = d.splitTextToSize(String(t), w); d.text(ls, x, y); return y + ls.length * size * lh; };
  const head = (t, x, y) => { d.setFontSize(9.5); d.setTextColor(...ink); d.text(t, x, y); d.setDrawColor(...line); d.line(x, y + 1.6, x + 12, y + 1.6); return y + 6; };
  const table = (rows, x, y, w, kw = 0.45, size = 8, maxY = H - 22) => { d.setFontSize(size); for (const [k, v] of rows) { if (y > maxY) break; const kl = d.splitTextToSize(plain(k), w * kw - 2), vl = d.splitTextToSize(plain(v), w * (1 - kw)), h = Math.max(kl.length, vl.length) * size * 0.4 + 1.6; d.setTextColor(...sub); d.text(kl, x, y + size * 0.36); d.setTextColor(...ink); d.text(vl, x + w * kw, y + size * 0.36); d.setDrawColor(238, 240, 243); d.line(x, y + h, x + w, y + h); y += h; } return y; };
  const band = () => { d.setFillColor(17, 24, 39); d.rect(0, 0, W, 4, 'F'); };
  // cover: title, the project information, the first figure
  const CW = W - 2 * mg; d.setFillColor(17, 24, 39); d.rect(0, 0, W, 8, 'F'); d.setFontSize(9); d.setTextColor(...sub); d.text('BUILDING PERFORMANCE SIMULATION · DESIGN-STAGE SCREENING', mg, 26);
  d.setTextColor(...ink); d.setFontSize(24); const tl = d.splitTextToSize(title, CW); d.text(tl, mg, 38); let y = 38 + tl.length * 9.5 + 2;
  if (items[0]?.pictures[0]) { const b0 = items[0].pictures[0].blob, im = await imgOf(b0), hh = Math.min(100, CW * im.height / im.width), w2 = hh * im.width / im.height, x0 = mg + (CW - w2) / 2;
    d.addImage(await dataURL(b0), isPng(b0) ? 'PNG' : 'JPEG', x0, y, w2, hh, undefined, 'FAST'); d.setFontSize(8); d.setTextColor(...sub); d.text(`${headOf(items[0])}${items[0].pictures.length > 1 ? ', ' + (items[0].pictures[0].label || '') : ''}`, x0, y + hh + 4.5); y += hh + 10; }
  y = head('Project information', mg, y + 2);
  y = table([['Project', ctx.project], ['Location', ctx.site || '—'], ['Coordinates', ctx.coords || '—'], ['Climate data', ctx.weather || 'Not used by the analyses in this report'], ['Model', ctx.version], ['Project conditions', `Revision ${ctx.revision ?? '—'}`], ['Prepared by', ctx.author || '—'], ['Date of issue', issued], ['Software', `SimuSite, web-based building performance screening${ctx.build ? ` (build ${ctx.build})` : ''}`], ...(ctx.quality ? [['Simulation quality', `${ctx.quality} (project setting when issued)`]] : []), ['Report status', 'Design-stage screening analysis; not a compliance submission']], mg, y, CW, 0.3, 9);
  // summary of results, with the contents
  d.addPage('letter', 'portrait'); d.setFont('DejaVu'); band(); d.setTextColor(...ink); d.setFontSize(18); d.text('Summary of Results', mg, 20);
  y = wrap('Each analysis below is described in its own chapter: objective, method, references, inputs and boundary conditions, results, and assumptions and limitations.', W - 2 * mg, 9.5, mg, 30, sub) + 4;
  // the table runs on to further pages instead of over the footer (2026-11-18): measured first, so each chapter's page is known
  const cx = [mg, mg + 10, mg + 82, W - mg - 26, W - mg - 9], hdr = ['No.', 'Analysis', 'Headline result', 'Figures', 'Page'], maxY = H - 20, y0 = y, yTop = 24;
  d.setFontSize(9.5); const srows = items.map((it) => { const an = d.splitTextToSize(headOf(it), cx[2] - cx[1] - 4), hl = d.splitTextToSize(headline(it), cx[3] - cx[2] - 6); return { an, hl, h: Math.max(an.length, hl.length) * 4.2 + 2.4 }; });
  let S = 1; { let yy = y0 + 7; for (const r of srows) { if (yy + r.h - 3 > maxY) { S++; yy = yTop + 7; } yy += r.h; } if (yy + 3 > maxY) S++; }
  // an item with tables (2026-11-25, the vehicle access sheet) has a second page for them
  const extraOf = (it) => (it && it.tables && it.tables.length ? 1 : 0), pageOf = (i) => S + 2 + i + items.slice(0, i).reduce((a, it) => a + extraOf(it), 0), lastPage = pageOf(items.length);
  const header = (yy) => { d.setFontSize(9); d.setTextColor(...sub); hdr.forEach((t, k) => d.text(t, cx[k], yy)); d.setDrawColor(...line); d.line(mg, yy + 2, W - mg, yy + 2); return yy + 7; };
  const more = () => { d.addPage('letter', 'portrait'); d.setFont('DejaVu'); band(); d.setTextColor(...ink); d.setFontSize(12); d.text('Summary of Results (continued)', mg, 16); return header(yTop); };
  y = header(y);
  srows.forEach((r, i) => { const it = items[i]; if (y + r.h - 3 > maxY) y = more(); d.setFontSize(9.5); d.setTextColor(...ink); d.text(String(i + 1), cx[0], y); d.text(r.an, cx[1], y); d.setTextColor(...sub); d.text(r.hl, cx[2], y); d.text(String(it.pictures.length), cx[3], y); d.text(String(pageOf(i)), cx[4], y); d.setDrawColor(238, 240, 243); d.line(mg, y + r.h - 3, W - mg, y + r.h - 3); y += r.h; });
  if (y + 3 > maxY) y = more();
  d.setFontSize(9.5); d.setTextColor(...ink); d.text(String(items.length + 1), cx[0], y); d.text('Assumptions, Limitations and Disclaimer', cx[1], y); d.setTextColor(...sub); d.text(String(lastPage), cx[4], y);
  // one chapter per analysis: the figures across the page; under them objective and method | references, inputs | results, limitations
  for (const [i, it] of items.entries()) { d.addPage('letter', 'portrait'); d.setFont('DejaVu'); band(); const D = docOf(it), n = i + 1;
    d.setTextColor(...ink); d.setFontSize(17); const tt = d.splitTextToSize(`${n}. ${headOf(it)}`, W - 2 * mg).slice(0, 2), ty = (tt.length - 1) * 7; d.text(tt, mg, 19); d.setFontSize(9); d.setTextColor(...sub); d.text(`${it.kind === 'series' ? 'Series' : it.kind === 'section' ? 'Section' : 'Analysis view'} · ${it.pictures.length} figure${it.pictures.length === 1 ? '' : 's'}`, mg, 25.5 + ty);
    const infoH = 122, gx = mg, gw = W - 2 * mg, gy = 31 + ty, gh = H - gy - 20 - infoH - 3, P = it.pictures, cols = it.cols || (P.length === 12 ? 4 : P.length === 4 ? 2 : Math.ceil(Math.sqrt(P.length))), rows = Math.ceil(P.length / cols);
    const im0 = await imgOf(P[0].blob), ar = im0.height / im0.width, gap = 3.5, cap = 4.6, fw = Math.min((gw - (cols - 1) * gap) / cols, ((gh - (rows - 1) * gap) / rows - cap) / ar), fh = fw * ar, x0 = gx + (gw - (cols * fw + (cols - 1) * gap)) / 2;
    for (const [k, pic] of P.entries()) { const x = x0 + (k % cols) * (fw + gap), yy = gy + Math.floor(k / cols) * (fh + cap + gap); d.setFontSize(8); d.setTextColor(...ink); d.text(`Figure ${n}.${k + 1}${pic.label ? '  ' + pic.label : ''}`, x, yy + 3.4);
      // (2026-12-05) a result on the plan is drawn as vectors (its cells, walls and windows); the picture otherwise
      let vecDone = false; if (pic.vec) try { fieldOnPdf(d, x, yy + cap, fw, fh, pic.vec); vecDone = true; } catch (e) { console.warn('vector figure', e); }
      if (!vecDone) { d.addImage(await dataURL(pic.blob), isPng(pic.blob) ? 'PNG' : 'JPEG', x, yy + cap, fw, fh, undefined, 'FAST'); d.setDrawColor(229, 231, 235); d.rect(x, yy + cap, fw, fh); } }
    const iy = H - 20 - infoH, colW = (W - 2 * mg - 10) / 2, c1 = mg, c2 = mg + colW + 10, c3 = c2; d.setDrawColor(...line); d.line(mg, iy - 3, W - mg, iy - 3);
    // column 1: objective, method
    let y1 = iy + 3; if (it.objective) { y1 = head('Objective', c1, y1); y1 = wrap(usage(plain(it.objective)), colW, 7.8, c1, y1, sub) + 3; }
    // (2026-11-25) a long method stops above the references and the footer, and says where the rest is
    y1 = head('Method', c1, y1); { d.setFontSize(7.8); let ml = d.splitTextToSize(String(methodText(it.method) || '—'), colW); const room = Math.floor((H - 24 - (D.refs.length ? 8 + D.refs.length * 7 : 0) - y1) / (7.8 * 0.42));
      if (ml.length > room && room > 2) { ml = ml.slice(0, room - 1); ml.push('… the full method is in the study’s method report on the Blog.'); } d.setTextColor(...sub); d.text(ml, c1, y1); y1 += ml.length * 7.8 * 0.42 + 2; }
    if (D.refs.length && y1 < H - 26) { y1 = head('References', c1, y1 + 1); for (const r of D.refs) { if (y1 > H - 20) break; y1 = wrap('• ' + r, colW, 7.4, c1, y1, sub) + 0.6; } }
    // column 2: legend, results, inputs and boundary conditions, assumptions and limitations
    let y3 = iy + 3; if (it.legend) { const L = it.legend, lw = colW - 30, lh = 3.6, st = L.stops, hex = (c) => { const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})/i.exec(c); return m ? m.slice(1).map((v) => parseInt(v, 16)) : (/rgb\((\d+),\s*(\d+),\s*(\d+)/.exec(c) || [0, 128, 128, 128]).slice(1).map(Number); };
      const at = (t) => { const s2 = t * (st.length - 1), k = Math.min(st.length - 2, Math.floor(s2)), u = s2 - k, a = hex(st[Math.max(0, k)]), b = hex(st[Math.min(st.length - 1, k + 1)]); return a.map((v, j) => Math.round(v + (b[j] - v) * u)); };
      // (2026-12-03) colours low → high under the values, ticks at the view's labels (thresholds, categories) or five values
      const LM = legendModel(L); y3 = head('Legend', c3, y3); for (let k = 0; k < 90; k++) { d.setFillColor(...rgbAt(LM.stops, k / 89)); d.rect(c3 + lw * k / 90, y3, lw / 90 + 0.05, lh, 'F'); }
      d.setDrawColor(107, 114, 128); d.rect(c3, y3, lw, lh); d.setFontSize(7); d.setTextColor(...ink); let rowY = y3 + lh + 3.2, lastX = -1e9;
      for (const k of LM.ticks) { const tx = c3 + lw * k.t, al = k.t <= 0.02 ? 'left' : k.t >= 0.98 ? 'right' : 'center', tw = d.getTextWidth(k.text), x0 = al === 'left' ? tx : al === 'right' ? tx - tw : tx - tw / 2; d.line(tx, y3 + lh, tx, y3 + lh + 0.9); const yy = x0 < lastX + 1 ? rowY + 3.2 : rowY; d.text(k.text, tx, yy, { align: al }); lastX = x0 + tw; }
      d.text(d.splitTextToSize(L.unit, 28), c3 + lw + 2, y3 + lh - 0.4); y3 += lh + 11; }
    if (it.rows && it.rows.length) { y3 = head('Results', c3, y3); y3 = table(it.rows.slice(0, 12), c3, y3, colW, 0.52, 7.6, H - 60) + 3; }
    // inputs, then assumptions and limitations (2026-11-24): each goes in whichever column has more room left, so a long results
    // table no longer pushes them off the page; a result's own notes come before the general limit text
    const room = () => (y1 + 1 < y3 ? { c: c1, y: y1 + 1, k: 1 } : { c: c3, y: y3, k: 3 }), put = (k, y) => { if (k === 1) y1 = y; else y3 = y; };
    { const r = room(); const y = table(inputsOf(it), r.c, head('Inputs and Boundary Conditions', r.c, r.y), colW, 0.4, 7.4, H - 30) + 3; put(r.k, y); }
    const lim = [...(it.notes || []).map(usage), D.limit].filter(Boolean);
    if (lim.length && room().y < H - 34) { const r = room(); let y = head('Assumptions and Limitations', r.c, r.y);   /* no room left: the closing chapter carries them */ for (const t of lim) { if (y > H - 26) break; y = wrap(t, colW, 7.2, r.c, y, sub) + 1; } put(r.k, y); }
    // tables on the next page (2026-11-25): [{ title, head: [..], rows: [[..]], widths?: [fractions], note? }], as many rows as fit
    if (extraOf(it)) { d.addPage('letter', 'portrait'); d.setFont('DejaVu'); band(); d.setTextColor(...ink); d.setFontSize(14); const ct = d.splitTextToSize(`${n} (continued). ${headOf(it)}`, W - 2 * mg).slice(0, 2); d.text(ct, mg, 19); let yy = 30 + (ct.length - 1) * 6; const TW = W - 2 * mg;
      for (const T of it.tables) { if (yy > H - 40) break; yy = head(T.title, mg, yy); const nc = T.head.length, fr = T.widths || T.head.map((_, k) => (k === 0 ? 0.3 : 0.7 / (nc - 1))), xs = []; let acc = mg; for (const w of fr) { xs.push(acc); acc += w * TW; }
        const row = (cells, bold) => { d.setFontSize(7.6); const ls = cells.map((c, k) => d.splitTextToSize(plain(String(c ?? '')), fr[k] * TW - 2)), h = Math.max(...ls.map((l) => l.length)) * 3.2 + 1.6; if (yy + h > H - 22) return false; ls.forEach((l, k) => { d.setTextColor(...(bold ? ink : k ? sub : ink)); d.text(l, xs[k], yy); }); yy += h; if (bold) { d.setDrawColor(...line); d.line(mg, yy - 1.4, W - mg, yy - 1.4); yy += 0.6; } return true; };
        row(T.head, true); let shown = 0; for (const r of T.rows) { if (!row(r, false)) break; shown++; }
        if (shown < T.rows.length) yy = wrap(`${T.rows.length - shown} more rows in the data files.`, TW, 7.2, mg, yy, sub) + 1;
        if (T.note) yy = wrap(T.note, TW, 7.2, mg, yy + 1, sub) + 1; yy += 5; } }
  }
  // assumptions, limitations and disclaimer
  d.addPage('letter', 'portrait'); d.setFont('DejaVu'); band(); d.setTextColor(...ink); d.setFontSize(18); d.text(`${items.length + 1}. Assumptions, Limitations and Disclaimer`, mg, 20);
  y = wrap(LIMITS, W - 2 * mg, 10.5, mg, 31, ink, 0.45) + 5; y = head('By analysis', mg, y + 2);
  for (const [i, it] of items.entries()) { d.setFontSize(9.5); d.setTextColor(...ink); d.text(`${i + 1}. ${headOf(it)}`, mg, y); y = wrap([...(it.notes || []).map(usage), docOf(it).limit, `${it.basis || ''} · computed ${usTime(it.at)}`].filter(Boolean).join(' '), W - 2 * mg - 8, 8.4, mg + 6, y + 5, sub) + 3; if (y > H - 30) { d.addPage('letter', 'portrait'); d.setFont('DejaVu'); band(); y = 24; } }
  y = head('Site and climate data', mg, y + 3); wrap(`${[ctx.site, ctx.coords].filter(Boolean).join(' · ') || '—'}. Climate data: ${ctx.weather || 'not used by the analyses in this report'}. Project conditions revision ${ctx.revision ?? '—'}. Units: SI.`, W - 2 * mg, 9, mg, y, sub);
  const total = d.getNumberOfPages(); for (let k = 1; k <= total; k++) { d.setPage(k); d.setFont('DejaVu'); foot(k, total); }
  return d.output('blob');
}

async function pptx(items, title, ctx) {
  const W = 13.333, H = 7.5, issued = usDate(Date.now()), slides = [{ title, blocks: [{ type: 'table', x: 0.5, y: 1.25, w: 6.3, h: 4.6, size: 11, rows: [['Project information', ''], ['Project', ctx.project], ['Location', ctx.site || '—'], ['Coordinates', ctx.coords || '—'], ['Climate data', ctx.weather || 'Not used'], ['Model', ctx.version], ['Prepared by', ctx.author || '—'], ['Date of issue', issued], ['Report status', 'Design-stage screening analysis']] }] }];
  if (items[0]?.pictures[0]) { const im = await imgOf(items[0].pictures[0].blob), h = Math.min(4.6, 5.9 * im.height / im.width); slides[0].blocks.push({ type: 'image', x: W - 0.5 - h * im.width / im.height, y: 1.3, w: h * im.width / im.height, h, [imgKey(items[0].pictures[0].blob)]: await bytes(items[0].pictures[0].blob), alt: headOf(items[0]), name: 'Cover figure' }); }
  // twelve rows a slide (2026-11-18): a long list runs on to more slides instead of shrinking off the slide
  const sumRows = items.map((it, i) => [String(i + 1), headOf(it), headline(it)]);
  for (let k = 0; k < Math.max(1, sumRows.length); k += 12) { const part = sumRows.slice(k, k + 12); slides.push({ title: k ? 'Summary of Results (continued)' : 'Summary of Results', blocks: [{ type: 'table', x: 0.5, y: 1.25, w: W - 1, h: Math.min(5.5, (part.length + 1) * 0.42), size: 11, rows: [['No.', 'Analysis', 'Headline result'], ...part] }] }); }
  for (const [i, it] of items.entries()) { const P = it.pictures, n = i + 1, cols = it.cols || (P.length === 12 ? 4 : P.length === 4 ? 2 : Math.ceil(Math.sqrt(P.length))), rows = Math.ceil(P.length / cols), im0 = await imgOf(P[0].blob), ar = im0.height / im0.width;
    const gx = 0.5, gy = 1.2, gw = 8.6, gh = H - gy - 0.7, gap = 0.08, cap = 0.22, fw = Math.min((gw - (cols - 1) * gap) / cols, ((gh - (rows - 1) * gap) / rows - cap) / ar), fh = fw * ar, blocks = [];
    for (const [k, p] of P.entries()) { const x = gx + (k % cols) * (fw + gap), y = gy + Math.floor(k / cols) * (fh + cap + gap); blocks.push({ type: 'text', x, y: y - 0.04, w: fw, h: cap, paragraphs: [{ text: `Figure ${n}.${k + 1}${p.label ? '  ' + p.label : ''}`, size: 9, bold: true }] }); blocks.push({ type: 'image', x, y: y + cap, w: fw, h: fh, [imgKey(p.blob)]: await bytes(p.blob), alt: `${headOf(it)} · ${p.label || ''}`, name: `Figure ${n}.${k + 1}` }); }
    let sy = 1.2; const sx = 9.35, sw = W - sx - 0.45;
    if (it.legend) { const c = legendCanvas(it.legend), png = await bytes(await canvasBlob(c, 'image/png')); blocks.push({ type: 'image', x: sx, y: sy, w: sw, h: sw * c.height / c.width, png, alt: 'Legend', name: 'Legend' }); sy += sw * c.height / c.width + 0.2; }
    if (it.rows && it.rows.length) { const r = it.rows.slice(0, 8).map(([k, v]) => [plain(k), plain(v)]); blocks.push({ type: 'table', x: sx, y: sy, w: sw, h: Math.min(2.8, r.length * 0.3 + 0.3), size: 9, rows: [['Result', 'Value'], ...r] }); sy += Math.min(2.8, (r.length + 1) * 0.3) + 0.2; }
    blocks.push({ type: 'text', x: sx, y: sy, w: sw, h: Math.max(0.6, H - sy - 0.6), paragraphs: [{ text: 'Method: ' + (methodText(it.method) || '—'), size: 8, color: '4B5563' }, ...(docOf(it).refs.length ? [{ text: 'References: ' + docOf(it).refs.join('; '), size: 8, color: '4B5563' }] : []), { text: 'Inputs: ' + inputsOf(it).map(([k, v]) => `${k} ${v}`).join(' · '), size: 8, color: '4B5563' }, ...(docOf(it).limit ? [{ text: 'Limitations: ' + docOf(it).limit, size: 8, color: '4B5563' }] : [])] });
    slides.push({ title: `${n}. ${headOf(it)}`, blocks }); }
  slides.push({ title: `${items.length + 1}. Assumptions, Limitations and Disclaimer`, blocks: [{ type: 'text', x: 0.5, y: 1.3, w: W - 1, h: H - 2, paragraphs: [{ text: LIMITS, size: 13 }, ...items.map((it, i) => ({ text: `${i + 1}. ${headOf(it)}: ${docOf(it).limit || ''} ${it.basis || ''}`, size: 10, color: '4B5563' })), { text: `Site and climate data: ${[ctx.site, ctx.coords, ctx.weather].filter(Boolean).join(' · ')}. Units: SI.`, size: 10, color: '4B5563' }] }] });
  return buildPptx({ title, author: ctx.author || 'SimuSite', footer: `${ctx.project} · ${title} · Issued ${issued}`, slides });
}

let deps = null;
function pdfDeps() { if (!deps) deps = (async () => { await import('../vendor/jspdf-4.2.1.umd.min.js'); const r = await fetch(new URL('../vendor/DejaVuSans.ttf', import.meta.url)); if (!r.ok) throw Error('The report font could not load. Please retry.');
  const b = new Uint8Array(await r.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return { PDF: globalThis.jspdf.jsPDF, font: btoa(s) }; })().catch((e) => { deps = null; throw e; }); return deps; }
