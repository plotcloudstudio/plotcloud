// Scale figures for the 3D views (2026-12-06): the CC0 "Background Posed Humans" by Quaternius (assets/people/quaternius), a man
// (build 'a') and a woman (build 'b'), each in two fixed poses, standing and walking, converted to one standard by
// tools/build-people.mjs (people-data.js): metres, y up, standing on y = 0 with the feet centred on the origin, facing +x; the man
// 1.75 m, the woman 1.65 m tall. Each pose is one mesh, faceted as in the source, about 1,000–1,700 triangles.
// No clothing colours (user, 2026-12-06): CLAY is one light neutral, as entourage looks in a rendering program's white mode, with only
// a small step in grey between skin, clothes, shoes and hair so the parts still read; TONE shades the parts the same way under a
// material's own colour (the group colour in Evacuation, where the colour is the result).
// A figure to read scale and movement; not a model of any real person.
//
// In the modeler's scene (plan x, y, z → x, z, −y) a heading a (radians, from plan +x towards plan +y) is rotation.y = a.
// Needs three.js, passed in (the Plan Studio and the import preview each load their own copy).
import { PEOPLE } from './people-data.js?v=hf-20261206-4';

export const FIG = { frames: 1, builds: { a: 'man', b: 'woman' } };
export const CLAY = { skin: '#f3f2ef', top: '#ecebe7', bottom: '#dcdbd6', shoes: '#c4c3be', hair: '#d6d5d0' };
export const TONE = { skin: '#ffffff', top: '#f2f2f2', bottom: '#9a9a9a', shoes: '#4d4d4d', hair: '#707070' };
const PART = { skin: 'skin', shirt: 'top', pants: 'bottom', shoes: 'shoes', hair: 'hair' };   // source material → colour key

// one pose as a non-indexed geometry (flat facets) with a colour attribute
export function figureGeometry(T, { build = 'a', colors = CLAY, pose = 'standing' } = {}) {
  const F = PEOPLE[`${FIG.builds[build] || 'man'}-${pose}`];
  let n = 0; for (const P of F.parts) n += P.f.length;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
  for (const P of F.parts) { const c = new T.Color(colors[PART[P.mat]] || colors.top);
    for (const i of P.f) { for (let k = 0; k < 3; k++) { pos[o * 3 + k] = P.v[i * 3 + k] / 1000; } col[o * 3] = c.r; col[o * 3 + 1] = c.g; col[o * 3 + 2] = c.b; o++; } }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 3));
  geo.computeVertexNormals(); geo.computeBoundingBox(); geo.computeBoundingSphere(); return geo;
}

// the standing and the walking pose, shared by every figure with the same build and colours
export function figureSet(T, o = {}) { return { stand: figureGeometry(T, { ...o, pose: 'standing' }), walk: [figureGeometry(T, { ...o, pose: 'walking' })] }; }

// per-figure motion: call with the figure's plan position each frame; returns { frame: -1 standing | 0 walking, heading }
export function stepper() {
  let x = null, y = null, hd = (Math.random() - 0.5) * Math.PI, still = 0;   // a crowd waiting does not all face one way
  return (nx, ny, dt = 1 / 60) => {
    if (x == null) { x = nx; y = ny; return { frame: -1, heading: hd }; }
    const dx = nx - x, dy = ny - y, d = Math.hypot(dx, dy); x = nx; y = ny;
    if (d > 3) return { frame: -1, heading: hd };   // a jump (a new walk): stand there, no turn
    if (d > 0.002) { const a = Math.atan2(dy, dx); let da = a - hd; da = Math.atan2(Math.sin(da), Math.cos(da)); hd += da * Math.min(1, 0.35 + d); still = 0; }
    else still += dt;
    return { frame: still > 0.25 ? -1 : 0, heading: hd };
  };
}
