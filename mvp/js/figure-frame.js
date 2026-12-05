// A report figure (2026-12-03): the picture of a result, framed so it can be read on its own, as a figure in a scientific
// report is: a title (what is shown, in what unit), a line saying where and from what (project, level, model version, how
// mature the method is), the legend with its ticks and labels, a north arrow where the picture has none (3D), and a footer
// with the grid, the weather and the period, the date it was computed and the SimuSite build.
// src: the picture (canvas); o: { title, sub, legend (see legend-model.js), footer: [text…], north: { dx, dy } | null }
import { drawLegendBar } from './legend-model.js?v=fig2-20261205-1';

const INK = '#111827', SUB = '#4b5563', LINE = '#d1d5db', FONT = 'Inter, "DejaVu Sans", system-ui, Arial, sans-serif';
function fit(g, text, max) { let t = String(text || ''); if (g.measureText(t).width <= max) return t; while (t.length > 3 && g.measureText(t + '…').width > max) t = t.slice(0, -1); return t + '…'; }
function lines(g, text, max) { const out = []; let cur = ''; for (const w of String(text || '').split(/\s+/)) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > max && cur) { out.push(cur); cur = w; } else cur = t; } if (cur) out.push(cur); return out; }

export function frameFigure(src, o = {}) {
  const W = src.width, u = W / 1800, pad = Math.round(36 * u), fsT = Math.round(38 * u), fsS = Math.round(24 * u), fsL = Math.round(22 * u), fsF = Math.round(20 * u);
  const c0 = document.createElement('canvas').getContext('2d'); c0.font = `400 ${fsF}px ${FONT}`;
  const foot = lines(c0, (o.footer || []).filter(Boolean).join('  ·  '), W - 2 * pad);
  const topH = pad + fsT + Math.round(10 * u) + fsS + pad * 0.8, legH = o.legend ? Math.round(30 * u) + fsL * 3.2 : 0, botH = pad * 0.7 + legH + foot.length * fsF * 1.35 + pad * 0.6;
  const c = document.createElement('canvas'); c.width = W; c.height = Math.round(topH + src.height + botH); const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  // title and the line under it
  g.textBaseline = 'top'; g.textAlign = 'left'; g.fillStyle = INK; g.font = `600 ${fsT}px ${FONT}`; g.fillText(fit(g, o.title || '', W - 2 * pad), pad, pad);
  g.fillStyle = SUB; g.font = `400 ${fsS}px ${FONT}`; g.fillText(fit(g, o.sub || '', W - 2 * pad), pad, pad + fsT + Math.round(10 * u));
  // the picture, with a hairline round it
  const y0 = Math.round(topH); g.drawImage(src, 0, y0); g.strokeStyle = LINE; g.lineWidth = Math.max(1, u); g.strokeRect(0.5, y0 + 0.5, W - 1, src.height - 1);
  // a north arrow on a picture without one (3D): the direction north points on the picture
  if (o.north && Number.isFinite(o.north.dx) && Number.isFinite(o.north.dy) && Math.hypot(o.north.dx, o.north.dy) > 1e-6) {
    const L = Math.hypot(o.north.dx, o.north.dy), nx = o.north.dx / L, ny = o.north.dy / L, R = 34 * u, cx = W - pad - R, cy = y0 + pad + R;
    g.fillStyle = 'rgba(255,255,255,.92)'; g.strokeStyle = '#9ca3af'; g.lineWidth = 1.5 * u; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = INK; g.beginPath(); g.moveTo(cx + nx * R * 0.78, cy + ny * R * 0.78); g.lineTo(cx - ny * R * 0.26, cy + nx * R * 0.26); g.lineTo(cx + ny * R * 0.26, cy - nx * R * 0.26); g.closePath(); g.fill();
    g.font = `700 ${Math.round(16 * u)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = SUB; g.fillText('N', cx - nx * R * 0.55, cy - ny * R * 0.55); }
  // the legend: the bar with its ticks and labels, the unit beside it
  let y = y0 + src.height + pad * 0.7;
  if (o.legend) { const lw = Math.round(W * 0.46); drawLegendBar(g, pad, y, lw, Math.round(26 * u), o.legend, fsL, { ink: INK });
    g.textAlign = 'left'; g.textBaseline = 'top'; g.fillStyle = SUB; g.font = `400 ${fsL}px ${FONT}`; const ul = lines(g, o.legend.unit || '', W - lw - 3 * pad); ul.slice(0, 2).forEach((t, i) => g.fillText(t, pad + lw + pad * 0.6, y + i * fsL * 1.25));
    y += legH; }
  g.textAlign = 'left'; g.textBaseline = 'top'; g.fillStyle = SUB; g.font = `400 ${fsF}px ${FONT}`; foot.forEach((t, i) => g.fillText(t, pad, y + i * fsF * 1.35));
  return c;
}
