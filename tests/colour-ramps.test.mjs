// Report colours (2026-12-03): a sequential ramp gets lighter (or darker) all the way, so a reader can rank values by
// lightness alone; category colours stay apart for readers with red–green colour blindness.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RAMPS } from '../mvp/js/interior/daylight.js';

const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
// sRGB → CIE L*a*b* (D65)
function lab([r, g, b]) { const R = lin(r), G = lin(g), B = lin(b), X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047, Y = 0.2126 * R + 0.7152 * G + 0.0722 * B, Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116), fx = f(X), fy = f(Y), fz = f(Z); return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)]; }
// colour-vision deficiency, severity 1 (Machado, Oliveira and Fernandes 2009), on linear RGB
const CVD = { deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]], protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]] };
const unlin = (v) => Math.round(255 * Math.max(0, Math.min(1, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)));
const sim = (rgb, M) => { const L = rgb.map(lin); return M.map((row) => unlin(row[0] * L[0] + row[1] * L[1] + row[2] * L[2])); };
const dE = (a, b) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));
const along = (stops, n = 40) => Array.from({ length: n + 1 }, (_, k) => { const t = k / n; let i = 0; while (i < stops.length - 2 && t > stops[i + 1][0]) i++; const [t0, a] = stops[i], [t1, b] = stops[i + 1], u = (t - t0) / (t1 - t0 || 1); return a.map((v, j) => v + (b[j] - v) * u); });

test('daylight ramps: lightness changes one way only', () => {
  for (const [name, stops, dir] of [['SRAMP (daylight autonomy, daylight factor)', RAMPS.SRAMP, 1], ['ARAMP (sun exposure)', RAMPS.ARAMP, -1]]) {
    const L = along(stops).map((c) => lab(c)[0]); for (let i = 1; i < L.length; i++) assert(dir * (L[i] - L[i - 1]) > -0.5, `${name}: lightness turns back at ${i}/${L.length - 1} (${L[i - 1].toFixed(1)} → ${L[i].toFixed(1)})`);
  }
});
test('300–3,000 lux categories stay apart with red–green colour blindness', () => {
  const C = RAMPS.OPT2.map(([, h]) => hex(h));
  for (const [kind, M] of Object.entries(CVD)) for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) { const d = dE(sim(C[i], M), sim(C[j], M)); assert(d > 20, `${kind}: categories ${i} and ${j} only ΔE ${d.toFixed(1)} apart`); }
});
test('report colours (viridis): lightness rises all the way, also with colour blindness', async () => {
  const { VIRIDIS } = await import('../mvp/js/legend-model.js'); const st = VIRIDIS.map((h, i) => [i / (VIRIDIS.length - 1), hex(h)]);
  for (const M of [null, CVD.deutan, CVD.protan]) { const L = along(st).map((c) => lab(M ? sim(c.map(Math.round), M) : c)[0]); for (let i = 1; i < L.length; i++) assert(L[i] - L[i - 1] > -0.5, `viridis${M ? ' (simulated)' : ''}: lightness turns back at ${i}`); }
});
