// Trees for the 3D views (2026-12-08): converts the CC0 "Stylized Nature MegaKit" CommonTree models by Quaternius
// (assets/trees/quaternius, see License.txt there) into one standard, furniture/tree-data.js.
//   Millimetres; Z up; the trunk's base centred on x = y = 0 at z = 0 (the roots below ground are flattened onto it).
//   The bark is the source mesh as it is. The leaves in the source are textured cards (a quad showing a spray of leaves, cut out by
//   the texture's alpha); the app's 3D views draw plain shaded triangles, so each card becomes the largest leaves of that spray, each
//   a diamond fitted to the leaf's outline in the alpha mask, with both sides (the materials are one-sided).
//   No colours are taken: the trees are drawn in the app's neutral clay tones, like entourage in a rendering program's white mode.
// Run: node tools/build-trees.mjs
import fs from 'node:fs';
import zlib from 'node:zlib';
const SRC = new URL('../assets/trees/quaternius/', import.meta.url), OUT = new URL('../furniture/tree-data.js', import.meta.url);
// [form, source, leaves kept per card]: about 12,000 triangles each (the round crown has more, smaller cards)
const TREES = process.env.TREES ? process.env.TREES.split(',').map((s) => s.split(':')) : [['round', 'CommonTree_1', 2], ['spreading', 'CommonTree_2', 3]];

// --- the leaf mask: PNG (8-bit RGBA, not interlaced) → alpha → the leaves as connected regions
function pngAlpha(buf) {
  let o = 8, w = 0, h = 0; const idat = [];
  while (o < buf.length) { const n = buf.readUInt32BE(o), t = buf.toString('ascii', o + 4, o + 8), d = buf.subarray(o + 8, o + 8 + n);
    if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); if (d[8] !== 8 || d[9] !== 6 || d[12]) throw Error('expected 8-bit RGBA, not interlaced'); }
    else if (t === 'IDAT') idat.push(d); o += 12 + n; }
  const raw = zlib.inflateSync(Buffer.concat(idat)), bpp = 4, stride = w * bpp, px = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) { const f = raw[y * (stride + 1)], src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), row = px.subarray(y * stride, (y + 1) * stride), up = y ? px.subarray((y - 1) * stride, y * stride) : null;
    for (let i = 0; i < stride; i++) { const a = i >= bpp ? row[i - bpp] : 0, b = up ? up[i] : 0, c = up && i >= bpp ? up[i - bpp] : 0;
      let v = src[i]; if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1; else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      row[i] = v & 255; } }
  const A = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) A[i] = px[i * 4 + 3]; return { w, h, A };
}
// each leaf → a diamond in texture coordinates (u right, v down as in glTF): its two tips along the leaf's long axis, its width at the middle
function leafDiamonds({ w, h, A }, keep) {
  const lab = new Int32Array(w * h).fill(-1), leaves = [];
  for (let s = 0; s < w * h; s++) { if (A[s] < 128 || lab[s] >= 0) continue; const id = leaves.length, st = [s], px = []; lab[s] = id;
    while (st.length) { const q = st.pop(), x = q % w, y = (q - x) / w; px.push(x, y);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue; const k = ny * w + nx; if (A[k] >= 128 && lab[k] < 0) { lab[k] = id; st.push(k); } } }
    leaves.push(px); }
  return leaves.filter((p) => p.length / 2 > w * h * 0.002).sort((a, b) => b.length - a.length).slice(0, keep).map((p) => {
    const n = p.length / 2; let mx = 0, my = 0; for (let i = 0; i < p.length; i += 2) { mx += p[i]; my += p[i + 1]; } mx /= n; my /= n;
    let sxx = 0, syy = 0, sxy = 0; for (let i = 0; i < p.length; i += 2) { const dx = p[i] - mx, dy = p[i + 1] - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
    const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy), ax = [Math.cos(ang), Math.sin(ang)], nx = [-ax[1], ax[0]];
    let a0 = 0, a1 = 0, w0 = 0, w1 = 0; for (let i = 0; i < p.length; i += 2) { const dx = p[i] - mx, dy = p[i + 1] - my, s = dx * ax[0] + dy * ax[1], t = dx * nx[0] + dy * nx[1]; a0 = Math.min(a0, s); a1 = Math.max(a1, s); w0 = Math.min(w0, t); w1 = Math.max(w1, t); }
    const P = (s, t) => [(mx + 0.5 + s * ax[0] + t * nx[0]) / w, (my + 0.5 + s * ax[1] + t * nx[1]) / h];
    return [P(a0, 0), P(0, w0), P(a1, 0), P(0, w1)];   // tip, side, tip, side
  });
}

// --- glTF (one node, no transform) → bark triangles and leaf cards
function gltf(name) {
  const g = JSON.parse(fs.readFileSync(new URL(name + '.gltf', SRC), 'utf8')), bin = fs.readFileSync(new URL(name + '.bin', SRC));
  if (g.nodes.length !== 1 || g.nodes[0].matrix || g.nodes[0].rotation || g.nodes[0].scale || g.nodes[0].translation) throw Error(name + ': expected one node without a transform');
  const acc = (i) => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], k = { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type], T = { 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[a.componentType];
    const o = (v.byteOffset || 0) + (a.byteOffset || 0); if (v.byteStride && v.byteStride !== k * T.BYTES_PER_ELEMENT) throw Error('interleaved data');
    return new T(bin.buffer.slice(bin.byteOffset + o, bin.byteOffset + o + a.count * k * T.BYTES_PER_ELEMENT)); };
  const out = {};
  for (const p of g.meshes[0].primitives) { const m = g.materials[p.material].name; out[/leaves/i.test(m) ? 'leaves' : 'bark'] = { pos: acc(p.attributes.POSITION), uv: acc(p.attributes.TEXCOORD_0), idx: acc(p.indices) }; }
  return out;
}
// source y up, metres → model Z up, mm: (x, y, z) → (x, −z, y)
const toModel = (P, i) => [P[i * 3] * 1000, -P[i * 3 + 2] * 1000, P[i * 3 + 1] * 1000];

const mask = pngAlpha(fs.readFileSync(new URL('Leaves_NormalTree_C.png', SRC)));
const enc = (T, a) => Buffer.from(new T(a).buffer).toString('base64');
const data = {};
for (const [key, name, keep = 3] of TREES) {
  const diamonds = leafDiamonds(mask, +keep), src = gltf(name), bv = [], lv = [], bi = [], li = [];
  // the trunk's base: the bark within 0.3 m of the ground, its middle
  let cx = 0, cy = 0, cn = 0; for (let i = 0; i < src.bark.pos.length / 3; i++) { const [x, y, z] = toModel(src.bark.pos, i); if (z > 0 && z < 300) { cx += x; cy += y; cn++; } } cx /= cn; cy /= cn;
  const put = (V, [x, y, z]) => { V.push(Math.round(x - cx), Math.round(y - cy), Math.max(0, Math.round(z))); return V.length / 3 - 1; };
  for (let i = 0; i < src.bark.pos.length / 3; i++) put(bv, toModel(src.bark.pos, i));
  bi.push(...src.bark.idx);
  // each card: its two triangles; a leaf point (u, v) is placed by the barycentric coordinates in the triangle that contains it
  const L = src.leaves; let cards = 0;
  for (let t = 0; t < L.idx.length; t += 6) { cards++; const tris = [L.idx.slice(t, t + 3), L.idx.slice(t + 3, t + 6)];
    const at = ([u, v]) => { let best = null;
      for (const tri of tris) { const [a, b, c] = [...tri].map((j) => [L.uv[j * 2], L.uv[j * 2 + 1]]), d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
        const l1 = ((b[1] - c[1]) * (u - c[0]) + (c[0] - b[0]) * (v - c[1])) / d, l2 = ((c[1] - a[1]) * (u - c[0]) + (a[0] - c[0]) * (v - c[1])) / d, l3 = 1 - l1 - l2, m = Math.min(l1, l2, l3);
        if (!best || m > best.m) best = { m, l: [l1, l2, l3], tri }; }
      const P = [0, 0, 0]; best.tri.forEach((j, k) => { const q = toModel(L.pos, j); for (let e = 0; e < 3; e++) P[e] += best.l[k] * q[e]; }); return P; };
    for (const D of diamonds) for (const q of D) put(lv, at(q)); }   // four corners per leaf (tip, side, tip, side); the app makes both sides
  const box = (V) => { const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; for (let i = 0; i < V.length; i += 3) for (let e = 0; e < 3; e++) { b[e] = Math.min(b[e], V[i + e]); b[e + 3] = Math.max(b[e + 3], V[i + e]); } return b; };
  const b = box([...bv, ...lv]);
  // the crown's outline in plan (the leaves' convex hull), for the plan symbol
  const pts = []; for (let i = 0; i < lv.length; i += 3) pts.push([lv[i], lv[i + 1]]); pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const cr = (o, a, q) => (a[0] - o[0]) * (q[1] - o[1]) - (a[1] - o[1]) * (q[0] - o[0]), lo = [], hi = [];
  for (const p of pts) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of pts.reverse()) { while (hi.length > 1 && cr(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
  const hull = lo.slice(0, -1).concat(hi.slice(0, -1));
  const step = Math.max(1, Math.ceil(hull.length / 24)), outline = hull.filter((_, i) => i % step === 0);
  data[key] = { source: name, box: b, bark: { v: enc(Int16Array, bv), i: enc(Uint16Array, bi) }, leaves: { q: enc(Int16Array, lv) }, outline };
  console.log(`${key} ${name}: ${(b[3] - b[0]) / 1000} × ${(b[4] - b[1]) / 1000} × ${b[5] / 1000} m; bark ${bi.length / 3} triangles, ${cards} leaf cards → ${lv.length / 3} leaf triangles (both sides)`);
  if (bv.length / 3 > 65535) throw Error('too many vertices for 16-bit indices');
}
fs.writeFileSync(OUT, `// Generated by tools/build-trees.mjs from the CC0 "Stylized Nature MegaKit" trees by Quaternius (assets/trees/quaternius/License.txt).
// Do not edit by hand. Per tree: box [x0, y0, z0, x1, y1, z1] in mm; bark: base64 Int16 vertices (mm, Z up) and Uint16 triangle
// indices; leaves: base64 Int16, four corners per leaf (tip, side, tip, side), drawn on both sides; outline: the crown in plan.
export const TREE_DATA = ${JSON.stringify(data)};
`);
console.log('wrote', OUT.pathname, (fs.statSync(OUT).size / 1024).toFixed(0), 'kB');
