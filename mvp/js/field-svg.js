// A result on the plan as a vector figure (2026-12-05): the analysis grid as rectangles (cells of one colour side by side in a row
// drawn as one), the walls and windows as lines, the legend with its ticks, a scale bar and north, so a report figure stays sharp
// when enlarged and can be placed in CAD or layout software. The same drawing goes into the PDF with jsPDF (fieldOnPdf).
// F: { X0, Y0, cell, nx, ny, vals (row j·nx+i; NaN where nothing was computed), lo, hi, ramp ([[t, '#hex'], …] or ['#hex', …],
//      low → high), legend (see legend-model.js), edges ([{ a: [x, y], b: [x, y], glass? }] in the plan's metres, +Y up), north (°) }
import { legendModel } from './legend-model.js?v=fig2-20261205-1';

const hex = (c) => { const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})/i.exec(String(c)); return m ? m.slice(1).map((v) => parseInt(v, 16)) : (/rgb\((\d+),\s*(\d+),\s*(\d+)/.exec(String(c)) || [0, 128, 128, 128]).slice(1).map(Number); };
const toHex = (a) => '#' + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
// the stops with their positions (0 … 1), evenly spread where only the colours are given
export function positioned(ramp) { const r = (ramp && ramp.length ? ramp : ['#dddddd', '#333333']); return r.map((s, i) => (Array.isArray(s) ? [+s[0], s[1]] : [r.length === 1 ? 0 : i / (r.length - 1), s])); }
export function colourAt(stops, t) { const P = positioned(stops); t = Math.max(0, Math.min(1, t)); if (P.length === 1) return hex(P[0][1]);
  let k = 0; while (k < P.length - 2 && t > P[k + 1][0]) k++; const [t0, c0] = P[k], [t1, c1] = P[k + 1], u = t1 > t0 ? Math.max(0, Math.min(1, (t - t0) / (t1 - t0))) : 0, a = hex(c0), b = hex(c1); return a.map((v, j) => v + (b[j] - v) * u); }
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const r2 = (v) => Math.round(v * 100) / 100;

// the cells as runs: [{ i, j, n, col }] (n cells from i in row j, one colour), and the extent of the cells and walls in metres
export function runsOf(F) {
  const { nx, ny, vals, lo, hi } = F, span = hi > lo ? hi - lo : 1, out = []; let cells = 0;
  for (let j = 0; j < ny; j++) { let cur = null; for (let i = 0; i < nx; i++) { const v = vals[j * nx + i]; if (v == null || !Number.isFinite(+v)) { cur = null; continue; } cells++;
    const col = toHex(colourAt(F.ramp, (+v - lo) / span)); if (cur && cur.col === col && cur.i + cur.n === i) cur.n++; else { cur = { i, j, n: 1, col }; out.push(cur); } } }
  return { runs: out, cells };
}
export function extentOf(F, runs) { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; const add = (x, y) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); };
  for (const r of runs) { add(F.X0 + r.i * F.cell, F.Y0 + r.j * F.cell); add(F.X0 + (r.i + r.n) * F.cell, F.Y0 + (r.j + 1) * F.cell); }
  for (const e of F.edges || []) { add(e.a[0], e.a[1]); add(e.b[0], e.b[1]); }
  if (!Number.isFinite(x0)) return { x0: F.X0, y0: F.Y0, x1: F.X0 + F.nx * F.cell, y1: F.Y0 + F.ny * F.cell }; const m = Math.max(0.5, F.cell); return { x0: x0 - m, y0: y0 - m, x1: x1 + m, y1: y1 + m }; }
// a round length for the scale bar, about a fifth of the width
export function scaleLen(widthM) { const t = widthM / 5, e = 10 ** Math.floor(Math.log10(t)); return [1, 2, 5, 10].map((m) => m * e).reverse().find((v) => v <= t) || e; }

// the SVG document: title, the sub line, the map, the legend with ticks, scale bar, north and the footer, about 1800 units wide
export function fieldSVG(F, o = {}) {
  const W = 1800, pad = 40, top = 120, legH = F.legend ? 120 : 0, footer = (o.footer || []).filter(Boolean).join('  ·  '), botH = legH + (footer ? 60 : 20);
  const { runs, cells } = runsOf(F), E = extentOf(F, runs), mw = W - 2 * pad, ew = E.x1 - E.x0, eh = E.y1 - E.y0, s = Math.min(mw / ew, 1400 / eh), mh = eh * s, H = Math.round(top + mh + botH + 20);
  const ox = pad + (mw - ew * s) / 2, X = (x) => r2(ox + (x - E.x0) * s), Y = (y) => r2(top + (E.y1 - y) * s);
  const P = []; P.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Inter, 'DejaVu Sans', Arial, sans-serif" data-cells="${cells}" data-rects="${runs.length}">`);
  P.push(`<rect width="${W}" height="${H}" fill="#ffffff"/>`);
  P.push(`<text x="${pad}" y="58" font-size="38" font-weight="600" fill="#111827">${esc(o.title || '')}</text><text x="${pad}" y="96" font-size="24" fill="#4b5563">${esc(o.sub || '')}</text>`);
  // the map: the cells (no outline, so the rows meet), the walls dark, the windows blue
  P.push(`<g id="cells" shape-rendering="crispEdges">`); for (const r of runs) P.push(`<rect x="${X(F.X0 + r.i * F.cell)}" y="${Y(F.Y0 + (r.j + 1) * F.cell)}" width="${r2(r.n * F.cell * s)}" height="${r2(F.cell * s)}" fill="${r.col}"/>`); P.push('</g>');
  const ed = (F.edges || []), wl = ed.filter((e) => !e.glass), gl = ed.filter((e) => e.glass), path = (L) => L.map((e) => `M${X(e.a[0])} ${Y(e.a[1])}L${X(e.b[0])} ${Y(e.b[1])}`).join('');
  if (wl.length) P.push(`<path id="walls" d="${path(wl)}" stroke="#1f2937" stroke-width="${r2(Math.max(2, 0.2 * s))}" stroke-linecap="square" fill="none"/>`);
  if (gl.length) P.push(`<path id="windows" d="${path(gl)}" stroke="#2563eb" stroke-width="${r2(Math.max(1.5, 0.08 * s))}" fill="none"/>`);
  P.push(`<rect x="${pad}" y="${top}" width="${mw}" height="${r2(mh)}" fill="none" stroke="#d1d5db" stroke-width="1"/>`);
  // north (the plan is drawn with +Y up; the model's north is that many degrees from +Y, as the 3D figure has it) and the scale bar
  { const nb = (+F.north || 0) * Math.PI / 180, nx = -Math.sin(nb), ny = -Math.cos(nb), R = 34, cx = W - pad - R - 6, cy = top + R + 6;
    P.push(`<g id="north"><circle cx="${cx}" cy="${cy}" r="${R}" fill="#ffffff" fill-opacity="0.92" stroke="#9ca3af" stroke-width="1.5"/><path d="M${r2(cx + nx * R * 0.78)} ${r2(cy + ny * R * 0.78)}L${r2(cx - ny * R * 0.26)} ${r2(cy + nx * R * 0.26)}L${r2(cx + ny * R * 0.26)} ${r2(cy - nx * R * 0.26)}Z" fill="#111827"/><text x="${r2(cx - nx * R * 0.55)}" y="${r2(cy - ny * R * 0.55 + 6)}" font-size="16" font-weight="700" text-anchor="middle" fill="#4b5563">N</text></g>`); }
  { const L = scaleLen(ew), lw = L * s, x0 = W - pad - lw - 6, y0 = top + mh - 24; P.push(`<g id="scale"><rect x="${r2(x0 - 8)}" y="${r2(y0 - 30)}" width="${r2(lw + 16)}" height="44" fill="#ffffff" fill-opacity="0.9"/><path d="M${r2(x0)} ${r2(y0)}h${r2(lw)}M${r2(x0)} ${r2(y0 - 8)}v16M${r2(x0 + lw)} ${r2(y0 - 8)}v16" stroke="#111827" stroke-width="2"/><text x="${r2(x0 + lw / 2)}" y="${r2(y0 - 12)}" font-size="18" text-anchor="middle" fill="#111827">${L} m</text></g>`); }
  // the legend: a gradient along the stops (with their positions), ticks and their text, the unit beside it
  let y = top + mh + 30;
  if (F.legend) { const M = legendModel(F.legend), st = Array.isArray(F.ramp) && F.ramp.length ? positioned(F.ramp) : positioned(M.stops), lw = Math.round(W * 0.46), lh = 26;
    P.push(`<defs><linearGradient id="lg" x1="0" x2="1" y1="0" y2="0">${st.map(([t, c]) => `<stop offset="${r2(t)}" stop-color="${toHex(hex(c))}"/>`).join('')}</linearGradient></defs>`);
    P.push(`<g id="legend"><rect x="${pad}" y="${y}" width="${lw}" height="${lh}" fill="url(#lg)" stroke="#6b7280" stroke-width="1"/>`);
    for (const k of M.ticks) { const tx = r2(pad + lw * k.t), an = k.t <= 0.02 ? 'start' : k.t >= 0.98 ? 'end' : 'middle'; P.push(`<path d="M${tx} ${y + lh}v8" stroke="#111827"/><text x="${tx}" y="${y + lh + 32}" font-size="22" text-anchor="${an}" fill="#111827">${esc(k.text)}</text>`); }
    P.push(`<text x="${pad + lw + 24}" y="${y + 20}" font-size="22" fill="#4b5563">${esc(F.legend.unit || '')}</text></g>`); y += legH; }
  if (footer) P.push(`<text id="footer" x="${pad}" y="${y + 10}" font-size="18" fill="#4b5563">${esc(footer)}</text>`);
  P.push('</svg>'); return P.join('');
}

// the same map in a jsPDF document, fitted into the box (x, y, w, h in the document's unit), clipped to it
export function fieldOnPdf(d, bx, by, bw, bh, F) {
  const { runs } = runsOf(F), E = extentOf(F, runs), ew = E.x1 - E.x0, eh = E.y1 - E.y0, s = Math.min(bw / ew, bh / eh), ox = bx + (bw - ew * s) / 2, oy = by + (bh - eh * s) / 2, X = (x) => ox + (x - E.x0) * s, Y = (y) => oy + (E.y1 - y) * s;
  d.setFillColor(255, 255, 255); d.rect(bx, by, bw, bh, 'F'); d.saveGraphicsState(); d.rect(bx, by, bw, bh, null).clip().discardPath();
  for (const r of runs) { d.setFillColor(...hex(r.col)); d.rect(X(F.X0 + r.i * F.cell), Y(F.Y0 + (r.j + 1) * F.cell), r.n * F.cell * s + 0.02, F.cell * s + 0.02, 'F'); }
  for (const e of F.edges || []) { if (e.glass) { d.setDrawColor(37, 99, 235); d.setLineWidth(Math.max(0.12, 0.08 * s)); } else { d.setDrawColor(31, 41, 55); d.setLineWidth(Math.max(0.2, 0.2 * s)); } d.line(X(e.a[0]), Y(e.a[1]), X(e.b[0]), Y(e.b[1])); }
  d.restoreGraphicsState();
  // north and the scale bar, small, in the corners
  const nb = (+F.north || 0) * Math.PI / 180, nx = -Math.sin(nb), ny = -Math.cos(nb), R = 3.2, cx = bx + bw - R - 1.5, cy = by + R + 1.5; d.setDrawColor(156, 163, 175); d.setFillColor(255, 255, 255); d.setLineWidth(0.15); d.circle(cx, cy, R, 'FD');
  d.setFillColor(17, 24, 39); d.triangle(cx + nx * R * 0.78, cy + ny * R * 0.78, cx - ny * R * 0.26, cy + nx * R * 0.26, cx + ny * R * 0.26, cy - nx * R * 0.26, 'F'); d.setFontSize(5.5); d.setTextColor(75, 85, 99); d.text('N', cx - nx * R * 0.55, cy - ny * R * 0.55 + 0.8, { align: 'center' });
  const L = scaleLen(ew), lw = L * s, sx = bx + bw - lw - 2, sy = by + bh - 2.5; d.setDrawColor(17, 24, 39); d.setLineWidth(0.3); d.line(sx, sy, sx + lw, sy); d.line(sx, sy - 0.9, sx, sy + 0.9); d.line(sx + lw, sy - 0.9, sx + lw, sy + 0.9); d.setFontSize(6); d.setTextColor(17, 24, 39); d.text(`${L} m`, sx + lw / 2, sy - 1.3, { align: 'center' });
  d.setDrawColor(229, 231, 235); d.setLineWidth(0.2); d.rect(bx, by, bw, bh);
}
