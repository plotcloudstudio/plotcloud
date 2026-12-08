// Part → three.js BufferGeometry, already placed in model space (Z up, mm).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// speed (2026-11-18): a part's geometry depends only on its parameters, so it is built once and copied after that (copying the
// arrays is much cheaper than rebuilding a rounded box); a copy, because callers may change or dispose what they get
const PART_CACHE = new Map();
export function partGeometry(p) { let k; try { k = JSON.stringify(p); } catch { return buildPart(p); } let g = PART_CACHE.get(k); if (!g) { g = buildPart(p); if (PART_CACHE.size > 4000) PART_CACHE.clear(); PART_CACHE.set(k, g); } return g.clone(); }
// a library mesh (2026-12-08; the CC0 trees, furniture/tree-data.js): the part names an asset registered on globalThis.__PC_MESHES by the
// module that has its data (site-assets.js), so a part stays a few numbers long (it is a cache key and is saved with the project) and
// this module does not load the data itself. It is scaled by sx, sy, sz and placed at cx, cy, cz (its base at cz).
const MESH_GEO = new Map();
const b64 = (s, A) => { const b = Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); return new A(b.buffer); };
function meshAsset(name) {
  let g = MESH_GEO.get(name); if (g) return g;
  const d = globalThis.__PC_MESHES?.[name]; if (!d) throw Error('mesh asset not loaded: ' + name);
  let pos, idx;
  if (d.q) {   // leaves: four corners each (tip, side, tip, side), both sides with their own vertices so each side has its own normal
    const q = b64(d.q, Int16Array), n = q.length / 12; pos = new Float32Array(n * 24); idx = new Uint32Array(n * 12);
    for (let k = 0; k < n; k++) { pos.set(q.subarray(k * 12, k * 12 + 12), k * 24); pos.set(q.subarray(k * 12, k * 12 + 12), k * 24 + 12); const a = k * 8;
      idx.set([a, a + 1, a + 2, a, a + 2, a + 3, a + 4, a + 6, a + 5, a + 4, a + 7, a + 6], k * 12); }
  } else { pos = Float32Array.from(b64(d.v, Int16Array)); idx = Uint32Array.from(b64(d.i, Uint16Array)); }
  g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); MESH_GEO.set(name, g); return g;
}
function buildPart(p) {
  let g;
  if (p.kind === 'mesh') { g = meshAsset(p.asset).clone(); g.scale(p.sx, p.sy, p.sz); g.computeVertexNormals(); g.translate(p.cx, p.cy, p.cz); return g; }
  if(p.kind==='loft'){
    const n=p.seg||12,pos=[],idx=[];
    for(const [x,y,z,rx,ry] of p.rings)for(let j=0;j<n;j++){const a=j/n*Math.PI*2;pos.push(x+Math.cos(a)*rx,y+Math.sin(a)*ry,z);}
    for(let i=0;i<p.rings.length-1;i++)for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n,c=b+n,d=a+n;idx.push(a,b,d,b,c,d);}
    for(let j=1;j<n-1;j++){idx.push(0,j+1,j);const b=(p.rings.length-1)*n;idx.push(b,b+j,b+j+1);}
    g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();g.translate(p.cx,p.cy,p.cz);return g;
  }
  if(p.kind==='lathe'){
    g=new THREE.LatheGeometry(p.profile.map(q=>new THREE.Vector2(q[0],q[1])),64);
    g.rotateX(Math.PI/2);g.scale(1,p.depthScale,1);g.translate(p.cx,p.cy,p.cz);return g;
  }
  if (p.kind === 'prism') {
    const sh = new THREE.Shape(p.pts.map((q) => new THREE.Vector2(q[0], q[1])));
    for(const hole of p.holes||[])sh.holes.push(new THREE.Path(hole.map(q=>new THREE.Vector2(q[0],q[1]))));
    g = new THREE.ExtrudeGeometry(sh, { depth: p.t, bevelEnabled: false, curveSegments: 1 });
    if (p.plane === 'xy') g.translate(0, 0, p.a0);
    else if (p.plane === 'xz') { g.rotateX(Math.PI / 2); g.translate(0, p.a0 + p.t, 0); }
    else { g.rotateX(Math.PI / 2); g.rotateZ(Math.PI / 2); g.translate(p.a0, 0, 0); }
    g.translate(p.cx, p.cy, p.cz);
    return g;
  }
  if (p.kind === 'tube') {
    const path = new THREE.CurvePath();
    const v = p.pts.map((q) => new THREE.Vector3(q[0] + p.cx, q[1] + p.cy, q[2] + p.cz));
    for (let i = 0; i < v.length - 1; i++) path.add(new THREE.LineCurve3(v[i], v[i + 1]));
    return new THREE.TubeGeometry(path, Math.max(4, (v.length - 1) * 6), p.r, 10, false);
  }
  if (p.kind === 'box') {
    const rMax = Math.min(p.w, p.d, p.h) / 2 - 0.5;
    const r = Math.min(p.round || 0, rMax);
    g = r > 1 ? new RoundedBoxGeometry(p.w, p.d, p.h, 3, r) : new THREE.BoxGeometry(p.w, p.d, p.h);
    if (p.rotZ) g.rotateZ(p.rotZ);
  } else {
    g = new THREE.CylinderGeometry(p.r, p.r * p.taper, p.h, p.seg || 32);
    if (p.axis === 'z') {
      if (p.ry !== p.r) g.scale(1, 1, p.ry / p.r);
      g.rotateX(Math.PI / 2);
    }
    // axis 'y': CylinderGeometry already runs along Y
  }
  g.translate(p.cx, p.cy, p.cz);
  return g;
}

// Flat triangle list helper: returns { pos: Float32Array, idx: Uint32Array }
export function triangles(g) {
  const pos = g.getAttribute('position').array;
  let idx;
  if (g.index) idx = Uint32Array.from(g.index.array);
  else { idx = new Uint32Array(pos.length / 3); for (let i = 0; i < idx.length; i++) idx[i] = i; }
  return { pos, idx };
}

// Can this part be written to Rhino as a true NURBS solid?
export function isNurbsable(p) {
  if (p.kind === 'tube'||p.kind==='lathe'||p.kind==='loft'||p.kind==='mesh'||p.holes?.length) return false;
  if (p.kind === 'prism') return true;
  if (p.kind === 'box') return !(p.round > 1 && Math.min(p.round, Math.min(p.w, p.d, p.h) / 2 - 0.5) > 1);
  return p.ry === p.r && p.taper === 1;
}
