// A piece of furniture as the plan studies see it (2026-11-30). Plan Studio sends each piece as the axis-aligned box round it
// (x, y, w, d) and, since this date, its true outline `poly` (four corners) and `rot`. A piece turned off the axes used to block
// the whole box round it: a 2 × 0.6 m sofa at 45° blocked about 3.3 times its own floor. The studies now use the outline when
// the piece is turned; a piece on the axes, or one without an outline (older or imported scenes), keeps the box, unchanged.
export const turned = (f) => Array.isArray(f.poly) && f.poly.length >= 3 && Math.abs(Math.sin(2 * (f.rot || 0))) > 1e-6;
/** the outline as a closed list of points (the box when the piece is not turned) */
export function furnPoly(f) { return turned(f) ? f.poly : [[f.x, f.y], [f.x + f.w, f.y], [f.x + f.w, f.y + f.d], [f.x, f.y + f.d]]; }
function inPoly(P, x, y) { let o = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) o = !o; } return o; }
function edgeDist(P, x, y) { let m = Infinity; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L)) : 0; m = Math.min(m, Math.hypot(a[0] + t * dx - x, a[1] + t * dy - y)); } return m; }
/** is the point strictly inside the piece */
export function furnInside(f, x, y) { return turned(f) ? inPoly(f.poly, x, y) : x > f.x && x < f.x + f.w && y > f.y && y < f.y + f.d; }
/** every cell of a W × H grid of cell size c (origin ox, oy) the piece, grown by pad, covers: for the box, every cell it overlaps
 *  (as before); for a turned piece, every cell whose centre is inside the outline or within half a cell (plus pad) of its edge */
export function furnCells(f, c, W, H, cb, ox = 0, oy = 0, pad = 0) {
  const cl = (v, hi) => Math.max(0, Math.min(hi, v));
  if (!turned(f)) { const i0 = cl(Math.floor((f.x - pad - ox) / c), W), i1 = cl(Math.ceil((f.x + f.w + pad - ox) / c), W), j0 = cl(Math.floor((f.y - pad - oy) / c), H), j1 = cl(Math.ceil((f.y + f.d + pad - oy) / c), H);
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) cb(j * W + i); return; }
  const P = f.poly, xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), r = c / 2 + pad;
  const i0 = cl(Math.floor((Math.min(...xs) - pad - ox) / c), W), i1 = cl(Math.ceil((Math.max(...xs) + pad - ox) / c), W), j0 = cl(Math.floor((Math.min(...ys) - pad - oy) / c), H), j1 = cl(Math.ceil((Math.max(...ys) + pad - oy) / c), H);
  for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { const x = ox + (i + 0.5) * c, y = oy + (j + 0.5) * c; if (inPoly(P, x, y) || edgeDist(P, x, y) <= r) cb(j * W + i); }
}
/** a key of the pieces for a module's cache (the outline counts) */
export const furnKey = (F) => (F || []).map((f) => [f.x, f.y, f.w, f.d, f.h, turned(f) ? f.poly : 0]);
