// One legend for every exported figure (2026-12-03): the PDF, the slides and the series sheets drew the colours of a labelled
// view (sDA, ASE, Quality Views, acoustics …) in reverse, under numbers that ran the other way, and dropped the labels.
// L: { lo, hi, unit, dec, stops: colours from the lowest value to the highest, labels?: text from the lowest to the highest,
//      ord?: 'lh' (recorded from 2026-12-03; a labelled legend recorded before it has its colours high → low) }
// Returns the colours low → high and the ticks to print under them: the labels where a view has them (the empty ones are
// spacers, as on screen), otherwise five evenly spaced values.
export const num = (v, d = 1) => (Number.isFinite(v) ? (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en-CA') : (+v.toFixed(d)).toString()) : '–');
// round values between lo and hi, 4 to 7 of them (steps of 1, 2, 2.5 or 5 × 10^k), with lo and hi themselves when the nearest
// round value is not close, as an axis is labelled in a scientific figure
export function niceTicks(lo, hi) { if (!(hi > lo)) return [lo]; const span = hi - lo; let best = null;
  for (let e = Math.floor(Math.log10(span)) - 2; e <= Math.floor(Math.log10(span)) + 1; e++) for (const m of [1, 2, 2.5, 5]) { const st = m * 10 ** e, n = Math.floor(hi / st + 1e-9) - Math.ceil(lo / st - 1e-9) + 1; const cost = Math.abs(n - 5.5) + (m === 2.5 ? 1.2 : 0); if (n >= 4 && n <= 8 && (!best || cost < best.cost)) best = { st, n, cost }; }
  if (!best) return [lo, (lo + hi) / 2, hi]; const out = []; for (let v = Math.ceil(lo / best.st - 1e-9) * best.st; v <= hi + best.st * 1e-6; v += best.st) out.push(+v.toPrecision(12));
  if (out[0] - lo > best.st * 0.6) out.unshift(lo); if (hi - out.at(-1) > best.st * 0.6) out.push(hi); return out; }
const decOf = (v) => { const s = String(+(+v).toPrecision(10)); const i = s.indexOf('.'); return i < 0 ? 0 : s.length - i - 1; };
export function legendModel(L) {
  const raw = (L && L.stops && L.stops.length ? L.stops : ['#ddd', '#333']).slice(), labels = L && Array.isArray(L.labels) ? L.labels : null;
  const stops = raw;
  let ticks;
  if (labels && labels.length) { const n = labels.length; ticks = labels.map((text, i) => ({ t: n === 1 ? 0.5 : i / (n - 1), text: String(text || '') })).filter((x) => x.text); }
  else { const lo = +L?.lo || 0, hi = Number.isFinite(+L?.hi) ? +L.hi : 1, dec = L?.dec ?? 1; ticks = niceTicks(lo, hi).map((v) => ({ t: hi > lo ? (v - lo) / (hi - lo) : 0, text: num(v, Math.min(4, decOf(v))) })); }
  return { stops, ticks, unit: (L && L.unit) || '' };
}
// the colour at t (0 … 1) along the stops, as [r, g, b]
export function rgbAt(stops, t) {
  const hex = (c) => { const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})/i.exec(c); return m ? m.slice(1).map((v) => parseInt(v, 16)) : (/rgb\((\d+),\s*(\d+),\s*(\d+)/.exec(c) || [0, 128, 128, 128]).slice(1).map(Number); };
  if (stops.length < 2) return hex(stops[0] || '#888');
  const s = Math.max(0, Math.min(1, t)) * (stops.length - 1), k = Math.min(stops.length - 2, Math.floor(s)), u = s - k, a = hex(stops[k]), b = hex(stops[k + 1]);
  return a.map((v, j) => Math.round(v + (b[j] - v) * u));
}
// on a 2D canvas: the bar, a tick and its text under each tick, the unit to the right
export function drawLegendBar(g, x, y, w, h, L, fs, o = {}) {
  const M = legendModel(L), gr = g.createLinearGradient(x, 0, x + w, 0); M.stops.forEach((c, i) => gr.addColorStop(M.stops.length === 1 ? 0 : i / (M.stops.length - 1), c));
  g.fillStyle = gr; g.fillRect(x, y, w, h); g.strokeStyle = o.stroke || 'rgba(17,24,39,.45)'; g.lineWidth = Math.max(1, fs / 12); g.strokeRect(x, y, w, h);
  g.fillStyle = o.ink || '#111827'; g.font = `500 ${fs}px Inter, system-ui, Arial, sans-serif`; g.textBaseline = 'top';
  for (const k of M.ticks) { const tx = x + w * k.t; g.fillRect(tx - 0.5, y + h, 1, fs * 0.35); g.textAlign = k.t <= 0.02 ? 'left' : k.t >= 0.98 ? 'right' : 'center'; g.fillText(k.text, tx, y + h + fs * 0.45); }
  return M;
}
// the report colours (2026-12-05): viridis (van der Walt and Smith for matplotlib, 2015), nine stops low → high; its lightness rises
// evenly and it stays ordered with red–green colour blindness and in grey
export const VIRIDIS = ['#440154', '#472d7b', '#3b528b', '#2c728e', '#21918c', '#28ae80', '#5ec962', '#addc30', '#fde725'];
