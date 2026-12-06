// Scale figures for the 3D views (2026-12-06): a person with a head and hair, neck, chest, hips, upper and lower arms, hands, thighs,
// shins and feet, in two builds, standing or in one of 12 poses of a walking step. Replaces the capsule-and-ball figure.
// Each pose is one merged geometry with vertex colours (skin, top, trousers, shoes, hair), so a figure is one mesh and one draw call
// however many parts it has; a walking figure swaps between the shared pose geometries as it moves (about 1.5 m per step cycle).
// A figure to read scale and movement, not a model of any real person; heights and proportions are rounded averages for adults.
//
// Frame: metres; the figure stands on y = 0 (its lowest point, in every pose), faces +x, its left is −z, up is +y. In the modeler's
// scene (plan x, y, z → x, z, −y) a heading a (radians, from plan +x towards plan +y) is rotation.y = a.
// Needs three.js, passed in (the Plan Studio and the import preview each load their own copy).

export const FIG = { height: 1.74, frames: 12, stride: 1.5 };

// colours: a few muted outfits for crowds; TONE keeps a material's colour (a group's colour in Evacuation) and shades the parts
export const OUTFITS = [
  { skin: '#cbb7a3', top: '#5b6b82', bottom: '#2f3440', shoes: '#1f2329', hair: '#2b2622' },
  { skin: '#b89a80', top: '#d9d4c7', bottom: '#4a4f5c', shoes: '#2a2d33', hair: '#3a2c22' },
  { skin: '#d6c3b0', top: '#9a5b45', bottom: '#38404d', shoes: '#22252b', hair: '#6b5440' },
  { skin: '#a88468', top: '#6f8a72', bottom: '#2b2f37', shoes: '#1c1f24', hair: '#1f1b18' },
  { skin: '#c7ad95', top: '#e8e6e1', bottom: '#6b6f78', shoes: '#30333a', hair: '#4b3a2c' },
  { skin: '#bfa28a', top: '#3f4a5e', bottom: '#8a7f6e', shoes: '#26282d', hair: '#2e2620' },
];
export const TONE = { skin: '#ffffff', top: '#f2f2f2', bottom: '#9a9a9a', shoes: '#4d4d4d', hair: '#707070' };

const D = Math.PI / 180;
// joint angles (degrees) at a moment of the step (phase 0–1), or standing; positive hip and shoulder angles swing forward
export function poseAt(phase) {
  if (phase == null) return { lean: 0, L: { hip: 0, knee: 3, foot: 0, sh: -2, el: 8 }, R: { hip: 0, knee: 3, foot: 0, sh: -2, el: 8 } };
  const side = (psi) => { const hip = 22 * Math.sin(psi), knee = 5 + 40 * Math.pow(Math.max(0, Math.cos(psi - 0.15)), 2), shin = hip - knee;
    return { hip, knee, foot: Math.max(-12, Math.min(18, -shin * 0.5 + (Math.cos(psi) > 0 ? 8 : 0))), sh: -16 * Math.sin(psi), el: 10 + 18 * Math.max(0, -Math.sin(psi)) }; };
  const a = 2 * Math.PI * phase; return { lean: 3, L: side(a), R: side(a + Math.PI) };
}

const BUILDS = {   // a: broader shoulders; b: narrower shoulders, wider hips, hair to the collar
  a: { sh: 0.205, chest: [[0, 0.95], [0.16, 0.96], [0.15, 1.06], [0.155, 1.16], [0.18, 1.29], [0.2, 1.37], [0.17, 1.44], [0.07, 1.48], [0, 1.485]], hips: [[0, 0.83], [0.12, 0.84], [0.165, 0.9], [0.165, 0.99], [0, 1.0]], hipW: 0.095, thigh: 0.078, shin: 0.058, arm: 0.047, fore: 0.04, hair: 0.55 },
  b: { sh: 0.18, chest: [[0, 0.95], [0.17, 0.96], [0.135, 1.07], [0.135, 1.15], [0.165, 1.27], [0.18, 1.36], [0.15, 1.43], [0.065, 1.47], [0, 1.475]], hips: [[0, 0.83], [0.13, 0.84], [0.178, 0.9], [0.175, 0.99], [0, 1.0]], hipW: 0.098, thigh: 0.08, shin: 0.056, arm: 0.042, fore: 0.036, hair: 0.72 },
};

// one pose as a merged, non-indexed geometry with a colour attribute
export function figureGeometry(T, { build = 'a', colors = TONE, phase = null } = {}) {
  const B = BUILDS[build] || BUILDS.a, P = poseAt(phase), parts = [], col = {}; for (const k in colors) col[k] = new T.Color(colors[k]);
  const M = () => new T.Matrix4(), add = (geo, m, c) => { const g = geo.index ? geo.toNonIndexed() : geo; g.applyMatrix4(m); parts.push([g, col[c]]); if (g !== geo) geo.dispose(); };
  const at = (x, y, z) => M().makeTranslation(x, y, z), rz = (a) => M().makeRotationZ(a * D), rx = (a) => M().makeRotationX(a * D), sc = (x, y, z) => M().makeScale(x, y, z);
  const mul = (...ms) => ms.reduce((a, b) => a.multiply(b), M());
  const cap = (r, len) => new T.CapsuleGeometry(r, len, 2, 7);
  const lean = mul(at(0, 0.9, 0), rz(-P.lean), at(0, -0.9, 0));   // the upper body leans into the step, about the hips
  // hips and chest (ellipses: 0.6 as deep as wide), neck, head, hair
  add(new T.LatheGeometry(B.hips.map(([r, y]) => new T.Vector2(r, y)), 12), sc(0.62, 1, 1), 'bottom');
  add(new T.LatheGeometry(B.chest.map(([r, y]) => new T.Vector2(r, y)), 12), mul(lean, sc(0.6, 1, 1)), 'top');
  add(new T.CylinderGeometry(0.048, 0.055, 0.12, 10), mul(lean, at(0.005, 1.5, 0)), 'skin');
  add(new T.SphereGeometry(0.1, 12, 9), mul(lean, at(0.012, 1.625, 0), sc(1.02, 1.14, 0.82)), 'skin');
  add(new T.SphereGeometry(0.106, 12, 7, 0, Math.PI * 2, 0, Math.PI * B.hair), mul(lean, at(-0.006, 1.635, 0), rz(12), sc(1.03, 1.12, 0.86)), 'hair');
  for (const [s, J] of [[-1, P.L], [1, P.R]]) {
    // leg: thigh from the hip, shin from the knee, foot from the ankle (absolute angles about z)
    const hip = new T.Vector3(0, 0.9, s * B.hipW), th = J.hip, sh = J.hip - J.knee, Lt = 0.43, Ls = 0.42;
    const knee = hip.clone().add(new T.Vector3(Math.sin(th * D) * Lt, -Math.cos(th * D) * Lt, 0)), ank = knee.clone().add(new T.Vector3(Math.sin(sh * D) * Ls, -Math.cos(sh * D) * Ls, 0));
    add(cap(B.thigh, Lt - B.thigh), mul(at(...hip.toArray()), rz(th), at(0, -Lt / 2, 0)), 'bottom');
    add(cap(B.shin, Ls - B.shin), mul(at(...knee.toArray()), rz(sh), at(0, -Ls / 2, 0)), 'bottom');
    add(new T.BoxGeometry(0.25, 0.07, 0.095), mul(at(...ank.toArray()), rz(J.foot), at(0.055, -0.035, 0)), 'shoes');
    // arm: upper arm from the shoulder (splayed a little), forearm from the elbow, hand
    const shoulder = mul(lean, at(0, 1.39, s * B.sh), rx(-s * 5)), ua = 0.29, fa = 0.25;
    add(cap(B.arm, ua - B.arm), mul(shoulder.clone(), rz(J.sh), at(0, -ua / 2, 0)), 'top');
    const elbow = mul(shoulder.clone(), rz(J.sh), at(0, -ua, 0), rz(J.el));
    add(cap(B.fore, fa - B.fore), mul(elbow.clone(), at(0, -fa / 2, 0)), 'skin');
    add(new T.SphereGeometry(0.045, 8, 6), mul(elbow.clone(), at(0, -fa - 0.03, 0), sc(0.8, 1.25, 0.55)), 'skin');
  }
  // merge, then stand the pose on y = 0
  let n = 0; for (const [g] of parts) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), cl = new Float32Array(n * 3); let o = 0, minY = Infinity;
  for (const [g, c] of parts) { const p = g.attributes.position.array, q = g.attributes.normal.array; pos.set(p, o * 3); nor.set(q, o * 3);
    for (let i = 0; i < g.attributes.position.count; i++) { cl[(o + i) * 3] = c.r; cl[(o + i) * 3 + 1] = c.g; cl[(o + i) * 3 + 2] = c.b; if (p[i * 3 + 1] < minY) minY = p[i * 3 + 1]; }
    o += g.attributes.position.count; g.dispose(); }
  for (let i = 1; i < pos.length; i += 3) pos[i] -= minY;
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(nor, 3)); geo.setAttribute('color', new T.BufferAttribute(cl, 3));
  geo.computeBoundingSphere(); geo.computeBoundingBox(); return geo;
}

// a standing pose and the 12 walking poses, shared by every figure with the same build and colours
export function figureSet(T, o = {}) { return { stand: figureGeometry(T, { ...o, phase: null }), walk: Array.from({ length: FIG.frames }, (_, i) => figureGeometry(T, { ...o, phase: i / FIG.frames })) }; }

// per-figure motion: call with the figure's plan position each frame; returns { geo: 'stand' | walk index, heading }
export function stepper() {
  let x = null, y = null, ph = Math.random(), hd = (Math.random() - 0.5) * Math.PI, still = 0;   // a crowd waiting does not all face one way
  return (nx, ny, dt = 1 / 60) => {
    if (x == null) { x = nx; y = ny; return { frame: -1, heading: hd }; }
    const dx = nx - x, dy = ny - y, d = Math.hypot(dx, dy); x = nx; y = ny;
    if (d > 3) return { frame: -1, heading: hd };   // a jump (a new walk): stand there, no turn
    if (d > 0.002) { const a = Math.atan2(dy, dx); let da = a - hd; da = Math.atan2(Math.sin(da), Math.cos(da)); hd += da * Math.min(1, 0.35 + d); ph = (ph + d / FIG.stride) % 1; still = 0; }
    else still += dt;
    return { frame: still > 0.25 ? -1 : Math.floor(ph * FIG.frames) % FIG.frames, heading: hd };
  };
}
