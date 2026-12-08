import {PLANNED_SIMS,plannedStudy} from '../planned-simulations.js';
import {mountSimulationPreview} from '../simulation-picker-preview.js';
import { mountPicker } from '../color-picker.js?v=ill-20261031-1';
import {inspectStudy} from '../study-readiness.js';
import {mountHandoff,createHandoff,baselineSignature} from '../handoff.js?v=muse-20261123-1';
import {editStructuralProperties,structuralSummary} from '../structural-properties.js?v=structural-study-20261028-1';
// The Workspace (#/workspace): Plan Studio in one view (chosen at the top left), with the Workspace's own tools, Rhino-style panels on the
// right (Properties, Layers, Versions; additional views under View tools) and the status bar.
// The command bar is outside the viewport; long panel lists scroll without pagination.
//   Plan        = Plan Studio's 2D (emb/modeler.html?ws=plan): its wall, room, door, window and furniture tools, handles, toolbars and clearance.
//   Perspective = Plan Studio's 3D (?ws=persp): its gumball, Bird / Walkthrough / Explode, plus a Ghosted / Wireframe display switch.
//   (Shaded     = the earlier solid view (viewport2.js); since 2026-10-25 not shown: imported meshes and the site are in Plan Studio's
//                 model, so Perspective draws them. It is kept, hidden and not drawn, so the code that still talks to it keeps working.)
// One model: the project's draft keeps the Plan Studio model (draft.studio) and, next to it, one component per Plan Studio object
// (ids "ps:<kind>:<id>") so layers, versions, exports and simulations keep working. Imported meshes and the site stay ordinary components.
// The earlier Workspace is kept unchanged as an archive (pages/workspace.js, #/workspace-archive). Same project data (store.js), same import code (viewport.js).
import * as S from '../store.js';
import { canUse, isTryProject, fabricSig, sameFabric } from '../beta-access.js';
import * as P from '../parameters.js';
import { mountChecklist } from '../onboarding.js';
import { ensureProjectClimate } from '../project-climate.js';
import { weatherDownloadAvailable } from '../automatic-climate.js?v=epw-connected-20261027-3';
import { studyInputs } from '../parameters.js';
import * as LM from '../layer-materials.js?v=mat-20261031-2';
import { mountChrome } from '../workspace-chrome.js?v=lm21-20261206-2';
import { CATEGORIES, categoryOf } from '../capabilities.js';
import { GROUPS as STUDY_GROUPS, matches as matchesStudy } from '../study-groups.js?v=groups-20261118-1';
import {mountWorkbenchShell} from '../workbench-shell.js?v=float-20261030-2';
import { LAYER_COLORS,SIMS,sampleModel } from '../data.js';
import { $, $$, esc, when, toast, currentProject,currentVersion, setCurrent, setCurrentVersion,refreshProjectContext } from '../app.js';
import { importModel, IMPORT_LIMITS } from '../viewport.js?v=base-20261127-1';
import { previewImport } from '../import-preview.js?v=hf-20261206-4';
import { detectFloors, withGround } from '../level-detect.js?v=levels-20261117-1';
import { createViewport2,levelsOf } from '../viewport2.js';
import { FORMATS, make as makeExport } from '../export3d.js';
import { MODELS, GROUPS } from '../../../furniture/models.js?v=trees-20261208-1';   // Plan Studio's parametric furniture: the same ids Plan Studio places
import { TOOL_ICONS } from '../tool-icons.js?v=landscape-20261031-1';
import { toStudio } from '../studio-convert.js';

// as in the archived Workspace
const TYPES = ['wall', 'slab', 'roof', 'window', 'room', 'mass', 'terrain', 'furniture', 'imported'];
const MATS = ['Concrete', 'Plaster', 'Gypsum', 'Glass', 'Timber', 'Carpet', 'Acoustic panel', 'Grass', 'Context', 'Imported'];

// Tool lists, names exactly as in Plan Studio (emb/modeler.html). Each one starts Plan Studio's own tool in the Plan pane.
const I = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const TOOLS = {
  mass: { label: 'Context', icon: I('<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/>'), sections: [
    ['Massing', ['Mass outline', 'Rectangle mass']]] },   // neighbouring buildings: Context, in Edit site model
  // landscape on the site (2026-10-31): drawn while editing the site model
  landscape: { label: 'Landscape: planting, water and paving', icon: I('<path d="M4 20h16"/><circle cx="9" cy="9" r="4"/><path d="M9 13v7"/><path d="M14 17c1.5-1 3-1 4.5 0"/>'), sections: [
    ['Landscape', ['Planting', 'Paving']], ['Water', ['Water', 'Water rectangle', 'Water circle', 'Water ellipse', 'Water freehand']]] },   // water shapes (2026-11-18)
  draw: { label: 'Draw room', icon: I('<rect x="4" y="4" width="16" height="16"/><path d="M4 12h7v8"/>'), sections: [
    ['Draw rooms', ['Straight wall', 'Rectangle room', 'Arc wall', 'Floor']],
    ['Add structure', ['Straight stair', 'L-shaped stair', 'U-shaped stair', 'Spiral stair', 'Accessible ramp', 'Floor opening']],
    ['Import plan', ['\u0000dxf']]] },   // a CAD plan (DXF) as an underlay, its walls found (2026-11-27, dxf-import-ui.js)
  door: { label: 'Door', icon: I('<path d="M5 20h14"/><path d="M7 20V5h7v15"/><path d="M14 5a9 9 0 0 1 6 8.5"/><circle cx="12" cy="13" r=".6" fill="currentColor"/>'), sections: [
    ['Doors', ['Exterior door', 'Interior door', 'Exit door', 'Accessible door']]] },
  window: { label: 'Window', icon: I('<rect x="4" y="5" width="16" height="14"/><path d="M12 5v14M4 12h16"/>'), sections: [
    ['Windows & openings', ['Window', 'Wall opening']]] },
  furniture: { label: 'Furniture', icon: I('<path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3"/><path d="M3 12a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5H3z"/><path d="M5 17v2M19 17v2"/>'), cards: true,
    sections: GROUPS.map((g) => [g, MODELS.filter((m) => m.group === g).map((m) => m.en)]).filter(([, l]) => l.length) },
  light: { label: 'Light', icon: I('<path d="M12 3v5"/><path d="M7 13a5 5 0 0 1 10 0z"/><path d="M10 16.5h4M12 13v1"/><path d="M8 20l1-2M16 20l-1-2M12 21v-2"/>'), sections: [
    ['Lights', ['Recessed downlight', 'Flush mount', 'Pendant', 'Track spot', 'Wall sconce', 'LED strip']]] },
};
const CONTEXT_TOOL = { label: 'Context', sections: [['Context', ['Context building']]] };
// what each tile starts in Plan Studio (its own tool keys, door models and stair models)
const TMAP = { Planting: { tool: 'lsplant' }, Water: { tool: 'lswater' }, 'Water rectangle': { tool: 'lswrect' }, 'Water circle': { tool: 'lswcirc' }, 'Water ellipse': { tool: 'lswell' }, 'Water freehand': { tool: 'lswfree' }, Paving: { tool: 'lspave' }, 'Context building': { tool: 'ctxadd' }, 'Mass outline': { tool: 'mass' }, 'Rectangle mass': { tool: 'massrect' }, 'Neighbour building': { tool: 'ctxadd' }, 'Straight wall': { tool: 'wall', key: 'W' }, 'Rectangle room': { tool: 'room', key: 'R' }, 'Arc wall': { tool: 'arc', key: 'H' }, Floor: { tool: 'floor', key: 'F' }, Fence: { tool: 'fence' },
  'Straight stair': { stair: 'straight' }, 'L-shaped stair': { stair: 'lshape' }, 'U-shaped stair': { stair: 'ushape' }, 'Spiral stair': { stair: 'spiral' }, 'Accessible ramp': { stair: 'ramp' }, 'Floor opening': { tool: 'void', key: 'O' },
  'Exterior door': { tool: 'door', opm: 'ext' }, 'Interior door': { tool: 'door', opm: 'int', key: 'D' }, 'Exit door': { tool: 'door', opm: 'exit' }, 'Accessible door': { tool: 'door', opm: 'acc' },
  Window: { tool: 'win', opm: 'win', key: 'N' }, 'Wall opening': { tool: 'hole', key: 'E' } };
const ON_WALL = new Set(['door', 'win', 'hole']);
const FURN_BY_NAME = new Map(MODELS.map((m) => [m.en, m]));

// Plan Studio objects ↔ Workspace layers. A Workspace layer's eye and lock act on these Plan Studio layers in every pane.
// undo history of each project's Plan Studio, kept while the person visits another page in this tab (2026-11-24): at most three projects
const HIST = new Map();
const KLAYER = { ctx: 'Site', imp: 'Imported', mass: 'Masses', wall: 'Walls', fence: 'Walls', op: 'Glazing', floor: 'Structure', void: 'Structure', stair: 'Structure', furn: 'Furniture', room: 'Rooms', light: 'Lighting', ceil: 'Lighting', roof: 'Roof' };
const LMAP = { Walls: ['parts.walls'], Glazing: ['parts.openings'], Structure: ['parts.floors'], Furniture: ['soft', 'custom'], Rooms: ['roomNames', 'roomArea', 'roomFill'], Lighting: ['lighting', 'lighting.fix', 'ceiling', 'ceiling.lights', 'ceiling.panels', 'ceiling.vents'], Site: ['ref.site'], Masses: ['mass'] };
const KTYPE = { ctx: 'context', imp: 'imported', mass: 'mass', wall: 'wall', fence: 'wall', floor: 'slab', void: 'slab', stair: 'slab', furn: 'furniture', room: 'room', light: 'furniture', ceil: 'furniture', roof: 'roof' };
const KMAT = { ctx: 'Concrete', imp: 'Imported', mass: 'Concrete', wall: 'Plaster', fence: 'Timber', floor: 'Concrete', void: 'Concrete', stair: 'Concrete', furn: 'Timber', light: 'Imported', ceil: 'Gypsum', roof: 'Concrete' };
const PS = /^ps:([a-z]+):(.*)$/;
const psId = (s) => `ps:${s.k === 'end' ? 'wall' : s.k}:${s.id}`;
const psSel = (id) => { const m = PS.exec(id || ''); return m ? { k: m[1], id: m[2] } : null; };

const GEAR = I('<circle cx="12" cy="12" r="3"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>');
const PROJECT_ICON = I('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>');
const EYE_ON = I('<path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.6"/>');
const EYE_OFF = I('<path d="M3 3l18 18"/><path d="M10.6 6.1A10 10 0 0 1 12 6c6.4 0 10 6 10 6a17 17 0 0 1-3 3.6M6.4 7.4C3.8 9.1 2 12 2 12s3.6 6 10 6a9.6 9.6 0 0 0 4-.9"/>');
const LOCK_ON = I('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>');
const LOCK_OFF = I('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/>');

// imported meshes go to a layer by what their name says; anything unrecognised stays on Imported
const CLASSES = [
  [/wall|墙/i, 'wall', 'Walls', 'Plaster'], [/window|glaz|glass|窗/i, 'window', 'Glazing', 'Glass'],
  [/furn|chair|table|desk|sofa|couch|bed|cabinet|shelf|stool|bench|wardrobe|家具|椅|桌|床|柜/i, 'furniture', 'Furniture', 'Timber'],
  [/slab|floor|楼板/i, 'slab', 'Structure', 'Concrete'], [/roof|屋顶/i, 'roof', 'Roof', 'Concrete'],
];
// a box as triangles, local to its corner (x, y, z up), for the earlier Workspace's boxes
function boxMesh(w, d, h) { const P = [[0, 0, 0], [w, 0, 0], [w, d, 0], [0, d, 0], [0, 0, h], [w, 0, h], [w, d, h], [0, d, h]], F = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]];
  return F.flatMap((t) => t.flatMap((i) => P[i].map((v) => +v.toFixed(3)))); }
function classify(c) { const k = CLASSES.find(([re]) => re.test(c.name)); if (k) Object.assign(c, { type: k[1], layer: k[2], mat: k[3] }); return c; }

const UKEY = 'pc-mvp-ws2';
const DEF_UI = { panel: 'project', snap: { End: true, Near: true, Mid: true, Cen: false }, gumball: true, clearance: false, sels: [], selProject: null, open: [], split: [1, 1, 1], disp: 'shaded', view: 'plan', tabs: ['layers', 'versions', 'explode', 'walk', 'elev'], tab: 'layers', acc: {}, pacc: 'project' };
function readUI() {
  try { const u = JSON.parse(localStorage.getItem(UKEY) || 'null'); if (!u) return { ...DEF_UI };
    if (!u.sels) u.sels = u.sel ? [u.sel] : []; if (!u.ws3) { u.gumball = true; u.ws3 = 1; }   // the gumball works now: on once, then as the person leaves it
    const s = Array.isArray(u.split) && u.split.length === 3 && u.split.every((x) => x > 0.05) ? u.split : DEF_UI.split;
    return { ...DEF_UI, ...u, split: s, snap: { ...DEF_UI.snap, ...(u.snap || {}) } }; } catch (e) { return { ...DEF_UI }; }
}

// a draft made before the panes (Workspace boxes) becomes a Plan Studio model once; imported meshes and the site stay as they are
function ensureStudio(p) {
  const d = p.draft; if (d.studio && d.studio.v === 2 && Array.isArray(d.studio.walls)) return false;
  // an example still as it shipped stays an example once converted (2026-11-23): its fingerprint is taken again from the Plan Studio
  // model, so the conversion itself does not make it 'your own project' (the courtyard sample is stored as blocks)
  const wasTry = (p.sample || p.caseStudy) && !p.copyOf && isTryProject(p);
  const src = { ...d, layers: d.layers.map((l) => ({ ...l, visible: true })), components: d.components.filter((c) => !c.mesh && !PS.test(c.id)) };
  d.studio = toStudio(src, S.siteOf(p), { name: p.name, id: 'ws-' + p.id });
  const CONV = new Set(['wall', 'window', 'slab', 'room', 'furniture', 'roof']);   // Plan Studio makes its own roof over the top level
  d.components = d.components.filter((c) => c.mesh || !CONV.has(c.type));
  if (wasTry) p.trySigFresh = true;   // the fingerprint is taken once the blocks have become imports (render, below)
  return true;
}

export function render(app, [pid]) { pid = pid?.split('?')[0];   // #/workspace/{id}?add=sim (2026-11-12)
  const p = (pid && S.project(pid)) || currentProject();
  if (!p) { app.innerHTML = '<div class="wrap"><p>No project yet. <a href="#/">Create one on Home.</a></p></div>'; return; }
  setCurrent(p);
  const disposeStart = mountChecklist(p);   // getting-started checklist (onboarding.js)
  const converted = ensureStudio(p);
  if (!p.draft.layers.find((l) => l.name === 'Masses')) {   // massing (2026-10-25): every project has the layer; a saved draft stays saved
    const lv = p.versions.at(-1), clean = lv && JSON.stringify(lv.model) === JSON.stringify(p.draft), add = (m) => m.layers.splice(Math.max(0, m.layers.findIndex((l) => l.name === 'Site') + 1), 0, { name: 'Masses', color: LAYER_COLORS.Masses, visible: true, locked: false });
    add(p.draft); if (clean) add(lv.model); }
  // one model (2026-10-25): imported meshes move into Plan Studio's model (studio.imports, what can be moved) with their triangles beside it
  // (draft.meshes, kept out of undo and the sync between panes); a saved draft stays saved
  // (the earlier Workspace's boxes, such as the sample's ground and neighbouring blocks, come along as box meshes)
  { const own = (c) => !PS.test(c.id) && c.g && (c.mesh || ['mass', 'terrain', 'imported'].includes(c.type));
    const toImp = (m) => { const ims = (m.components || []).filter(own); if (!ims.length || !m.studio) return false; m.meshes = m.meshes || {};
      m.studio.imports = (m.studio.imports || []).concat(ims.map((c) => { const mesh = c.mesh || boxMesh(c.g.w, c.g.d, c.g.h); m.meshes[c.id] = mesh; return { id: c.id, name: c.name, layer: c.layer || 'Imported', type: c.type || 'imported', mat: c.mat || 'Imported', tris: Math.round(mesh.length / 9), g: { ...c.g } }; }));
      m.components = m.components.filter((c) => !own(c)); return true; };
    const lv = p.versions.at(-1), clean = lv && JSON.stringify(lv.model) === JSON.stringify(p.draft); if (toImp(p.draft) && clean) toImp(lv.model);
    // (2026-11-23) a sample converted before its fingerprint was retaken: it is still an example while its building is one of the
    // sample's two versions as the Workspace converts them (the same conversion run on the shipped sample, compared square by square)
    if (p.sample && !p.copyOf && !p.trySig && !isTryProject(p)) { try { const got = fabricSig(p.draft);
      for (const v of ['A', 'B']) { const t = { id: p.id, name: p.name, site: p.site, sharedConditions: p.sharedConditions, draft: S.clone(sampleModel(v)), versions: [] }; ensureStudio(t); toImp(t.draft); if (sameFabric(fabricSig(t.draft), got)) { p.trySig = got; S.save(); break; } } } catch (e) { console.warn(e); } }
    if (p.draft.meshes && p.draft.studio) { const keep = new Set((p.draft.studio.imports || []).map((o) => o.ref || o.id)); for (const k of Object.keys(p.draft.meshes)) if (!keep.has(k)) delete p.draft.meshes[k]; } }
  if (p.trySigFresh) { p.trySig = fabricSig(p.draft); delete p.trySigFresh; S.save(); }   // once: a later edit makes it your own project
  const M = () => p.draft, comp = (id) => M().components.find((c) => c.id === id);
  const layerOf = (c) => M().layers.find((l) => l.name === c?.layer);
  // A Studio projection is a disposable view cache, not a model edit.
  const signature=m=>{const str=JSON.stringify({...m,components:(m.components||[]).filter(c=>!PS.test(c.id))});let a=2166136261,b=5381;for(let i=0;i<str.length;i++){const c=str.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b,33)^c;}return `${str.length}:${a}:${b}`;};
  const last = () => p.versions.at(-1),baseline=()=>currentVersion(p)||last();
  // speed (2026-11-18): REV counts model changes; the unsaved-changes check (two full serialisations) is kept until the model, the
  // versions or the current version change, instead of being worked out again every 400 ms
  let REV=0,dirtyMemo=null;const bump=()=>{REV++;dirtyMemo=null;};
  const dirty=()=>{const k=REV+'|'+p.versions.length+'|'+(baseline()?.id||'');if(dirtyMemo&&dirtyMemo.k===k)return dirtyMemo.v;const v0=dirtyNow();dirtyMemo={k,v:v0};return v0;};
  const dirtyNow=()=>{const v=baseline();if(!v)return true;const raw=signature(v.model),current=signature(p.draft),clean=p.workspaceHydration;return current!==raw&&!(clean?.id===v.id&&clean.raw===raw&&clean.normalized===current);};
  function rememberHydration(back){const v=baseline();if(!v||dirty())return;p.workspaceHydration={id:v.id,raw:signature(v.model),normalized:signature({...p.draft,studio:JSON.parse(back)})};}

  const UI = readUI(); const saveUI = () => { try { localStorage.setItem(UKEY, JSON.stringify(UI)); } catch (e) { } };
  const open = new Set((UI.open || []).slice(-1));   // one layer open at a time, so the list fits without scrolling
  const openOnly = (n) => { open.clear(); if (n) open.add(n); UI.open = [...open]; };
  let showParams = false, OBJ = [], HIDDEN = new Set(), MESH = new Map(), CLR = [], SNAP = JSON.stringify(p.draft.studio), dead = false;
  const primary = () => UI.sels.at(-1) || null, isSel = (id) => UI.sels.includes(id);

  // ---- the one selection (a list; the last one picked is the primary); every region subscribes to it
  const subs = [], changeSubs = [];   // changeSubs: told after every model change (live: during a drag)
  const selectable = (id) => { const c = comp(id), l = layerOf(c); return !!(c && l && !l.locked && l.visible !== false); };
  function setSel(ids, { params = true, from = null } = {}) {
    ids = [...new Set((Array.isArray(ids) ? ids : [ids]).filter((id) => id && selectable(id)))];
    UI.sels = ids; UI.selProject = p.id; if (ids.length) openOnly(comp(ids.at(-1)).layer); saveUI();
    showParams = ids.length > 0 && params;
    const s = ids.length === 1 ? psSel(ids[0]) : null;   // Plan Studio selects one object: the panes follow a single Plan Studio pick
    for (const [r, I2] of Object.entries(INST)) if (I2.ready) { if (r !== from) I2.ws.select(s); I2.ws.selectMany?.(ids.map(psSel).filter(Boolean)); }
    for (const f of subs) f(ids);
  }
  // Rhino: Shift adds, Ctrl (or Cmd) removes, plain click or box replaces
  function pick(id, { add, remove, toggle } = {}) {
    if (toggle && id) return setSel(isSel(id) ? UI.sels.filter((x) => x !== id) : [...UI.sels, id]);
    if (remove) return setSel(UI.sels.filter((x) => x !== id));
    if (add) return id ? setSel(isSel(id) ? UI.sels : [...UI.sels, id]) : undefined;
    setSel(id ? [id] : []);
  }
  function boxPick(ids, { add, remove, toggle }) { if (remove) setSel(UI.sels.filter((x) => !ids.includes(x))); else if (toggle) setSel([...UI.sels.filter((x) => !ids.includes(x)), ...ids.filter((x) => !isSel(x))]); else if (add) setSel([...new Set([...UI.sels, ...ids])]); else setSel(ids); }

  // the role goes after # (2026-12-05): the three frames then ask for the same address, so the 1.2 MB page is downloaded once, not three times
  const fsrc = (role) => `../emb/modeler.html?v=lm16-20261205-1#ws=${role}`;
  app.innerHTML = `<div class="w2 w3">
  <nav class="w2-rail" aria-label="Tools">
    ${Object.entries(TOOLS).map(([k, t]) => `<button type="button" data-panel="${k}" title="${t.label}" aria-label="${t.label}">${t.icon}</button>`).join('')}
    <button type="button" id="addSimBtn" class="w2-addsim" title="Building simulations" aria-label="Building simulations" aria-haspopup="menu" aria-expanded="false"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M4 20V9l6-4 6 4v11z"/><path d="M16 20v-7h4v7M2.5 20h19M8 12h4M8 16h4"/></svg></button><button type="button" id="addSimInt" class="w2-addsim" title="Interior simulations" aria-label="Interior simulations" aria-haspopup="menu" aria-expanded="false"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><rect x="3.5" y="4.5" width="17" height="15"/><path d="M3.5 12h8V4.5M11.5 15.5v4M15 12h5.5"/></svg></button>
    <span class="sp"></span>
    <button type="button" data-panel="project" title="Project" aria-label="Project">${PROJECT_ICON}</button>
  </nav>
  <aside class="w2-panel" id="panel" aria-label="Panel">
    <div id="panelBody"></div>
    <div class="w3-props" id="propsWrap" data-off="true"><div class="pane w3-ph2"><h2>Parameters <button class="btn sm" id="pDone">Done</button></h2><p class="note" id="pWhat"></p></div>
      <iframe id="fProps" title="Parameters of the selection (Plan Studio)" src="${fsrc('props')}"></iframe></div>
  </aside>
  <section class="stage w2-stage w3-stage" aria-label="Model view">
    <div class="w3-pane" data-pane="plan"><iframe id="fPlan" title="Plan (Plan Studio 2D)" src="${fsrc('plan')}"></iframe></div>
    <div class="w3-pane" data-pane="persp"><iframe id="fPersp" title="Perspective (Plan Studio 3D)" src="${fsrc('persp')}"></iframe></div>
    <div class="w3-pane" data-pane="shaded"><div class="w3-body"><div class="vp" id="vp"></div><div class="hint" id="hint"></div></div></div>
    <div class="w2-cap" id="cap">
      <div style="display:flex;align-items:center"><button type="button" id="levelBtn" aria-haspopup="menu" aria-expanded="false" disabled>Level ▾</button><button type="button" id="addLevel" title="Add level above" aria-label="Add level above" disabled>+</button><button type="button" id="removeLevel" title="Delete current level" aria-label="Delete current level" disabled>−</button><div class="w2-menu" id="levelMenu" role="menu" aria-label="Levels" hidden></div></div>
      <span class="w2-sep" aria-hidden="true"></span>
      <div><button type="button" id="vBtn" aria-haspopup="true" aria-expanded="false"></button><div class="w2-menu" id="vMenu" role="menu" hidden></div></div>
      <span class="w2-sep" aria-hidden="true"></span>
      <div><button type="button" id="dBtn" aria-haspopup="true" aria-expanded="false"></button><div class="w2-menu" id="dMenu" role="menu" hidden></div></div>
    </div>
    <div class="w2-load" id="wsLoad" role="status" aria-live="polite"><b>Opening the model</b><ol><li data-ld="plan">2D plan</li><li data-ld="persp">3D view</li><li data-ld="props">Properties</li></ol><small>The model is still loading. It opens here in a moment.</small></div>
    <div class="w2-tr"><button class="btn accent sm" id="sendSim">Send to Simulation</button><button class="btn sm" id="editSite">Edit site</button><button class="btn sm" id="fit">Fit</button></div>
  </section>
  <aside class="w2-right" aria-label="Panels">
    <div class="w3-tabs"><div class="w3-tlist" role="tablist" id="tabList" aria-label="Panels"></div>
      <div class="w3-gearw"><button type="button" class="w3-gear" id="tabGear" title="Choose which panels show here" aria-label="Choose panels" aria-haspopup="true" aria-expanded="false">${GEAR}</button><div class="w2-menu w3-tabmenu" id="tabMenu" hidden></div></div></div>
    <div class="w3-tbody">
      <section class="pane w3-tp" data-tab="layers" role="tabpanel"><h2>Layers <button class="btn sm" id="addLayer">+ Layer</button></h2>
        <div class="w2-lhead" aria-hidden="true"><span></span><span>Layer</span><span>#</span><span>Material</span><span>Show</span><span>Lock</span></div>
        <div id="layers" class="w3-fit"></div></section>
      <section class="pane w3-tp" data-tab="versions" role="tabpanel"><h2>Versions</h2>
        <p id="dirty" class="dirty"></p>
        <label class="f">Describe this version<input id="note" placeholder="e.g. Larger south windows"></label>
        <button class="btn primary" id="saveV">Save version</button>
        <div id="versions" class="w3-fit"></div>
        <a class="btn accent" id="toSim" href="#/simulations">Choose a simulation</a><p class="note">Simulations run on a saved version, so each result stays linked to the exact model it came from.</p></section>
      <section class="pane w3-tp" data-tab="explode" role="tabpanel"><h2>Explode</h2>
        <p class="note">Pulls the storeys apart in the Perspective view, so each level reads on its own.</p>
        <p class="w3-stat" id="xStat" role="status"></p><button type="button" class="btn primary" id="xGo"></button>
        <label class="f"><span class="w3-lrow">Spacing between storeys <output id="xSpv">1500 mm</output></span><input type="range" id="xSp" min="0" max="5000" step="50" value="1500"></label>
        <label class="w3-ck"><input type="checkbox" id="xLb" checked> Storey labels</label>
        <div class="grid g2"><button type="button" class="btn sm" id="xRs">Reset spacing</button><span></span><button type="button" class="btn sm" id="xPngB">Save PNG 1920</button><button type="button" class="btn sm" id="xSvgB">Save SVG</button></div>
        <p class="note">Display only: selecting, moving and deleting are off while the storeys are apart.</p></section>
      <section class="pane w3-tp" data-tab="walk" role="tabpanel"><h2>Walkthrough</h2>
        <p class="note">Walk through the model at eye height, 1600 mm, in the Perspective view.</p>
        <p class="w3-stat" id="wStat" role="status"></p><div class="w3-btns" id="wBtns"></div>
        <ul class="w3-keys"><li><b>W A S D</b> or arrows: move</li><li><b>Drag</b>: look around</li><li><b>Shift</b>: walk faster</li><li><b>Esc</b>: back to the bird view</li></ul>
        <p class="note">Walls and windows stop you; doors let you through; you can walk through furniture.</p></section>
      <section class="pane w3-tp" data-tab="elev" role="tabpanel"><h2>Interior elevation</h2>
        <p class="note">Looks straight at one wall from inside the room: its doors and windows, the furniture against it and the lights. View only.</p>
        <p class="w3-stat" id="eStat" role="status"></p><div class="w3-btns" id="eBtns"></div>
        <label class="w3-ck"><input type="checkbox" id="eLb" checked> Labels</label></section>
    </div>
    <div class="pane w3-selp" id="selp"></div>
  </aside>
  <footer class="w2-status" aria-label="Status bar">
    ${Object.keys(DEF_UI.snap).map((k) => `<label title="${{ End: 'Wall ends', Near: 'Wall bodies and faces', Mid: 'Wall midpoints', Cen: 'Centres: arc walls, furniture, rooms' }[k]} — for drawing in Plan and for the gumball in Perspective"><input type="checkbox" data-snap="${k}" ${UI.snap[k] ? 'checked' : ''}> ${k}</label>`).join('')}
    <span class="w2-div" aria-hidden="true"></span>
    <button type="button" class="w2-sw" role="switch" data-sw="gumball" aria-checked="${UI.gumball}" title="Move or rotate the selected object in Perspective. Hosted objects keep their constraints.">Gumball</button>
    <button type="button" class="w2-sw" role="switch" data-sw="clearance" aria-checked="${UI.clearance}" title="Show the free space each piece wants round it (front, back and sides), from its own size and clearances. A hint only: walls block the piece, not its clearance.">Clearance</button>
    <span class="sp"></span><span class="w2-state" id="state"></span>
  </footer></div>`;

  // ---- the panes: Plan Studio instances that call window.__wsHub; they are told the model, layers, locks, snaps and selection
  const propertyPanel=document.createElement('section');propertyPanel.className='pane w3-tp wb-properties';propertyPanel.dataset.tab='properties';propertyPanel.setAttribute('role','tabpanel');
  propertyPanel.innerHTML='<div id="propertyBody"><h2>Properties</h2><p class="note">Select an object in the viewport or Layers to inspect its properties.</p></div>';
  propertyPanel.append($('#propsWrap',app));$('.w3-tbody',app).prepend(propertyPanel);
  const INST = { plan: { el: $('#fPlan', app) }, persp: { el: $('#fPersp', app) }, props: { el: $('#fProps', app) } };
  const ready = () => Object.values(INST).filter((x) => x.ready);
  const activePane = () => INST[UI.view === 'persp' ? 'persp' : 'plan'];
  const any = () => INST.plan.ready ? INST.plan.ws : INST.persp.ready ? INST.persp.ws : INST.props.ready ? INST.props.ws : null;
  const importState={busy:false,file:null,asNew:true,message:'Choose a file to import into a new project.',error:false};
  const layerVis = () => { const map = { parts: true, ref: true }; for (const [L, ids] of Object.entries(LMAP)) { const l = M().layers.find((x) => x.name === L), on = l ? l.visible !== false : true; for (const id of ids) map[id] = on; } return map; };
  // while the site model is edited, every other layer is locked (2026-10-31): only the site and its context and landscape change
  const lockList = () => siteMode() ? [...new Set([...M().layers.map((l) => l.name), ...Object.values(KLAYER)])].filter((n) => n !== 'Site') : M().layers.filter((l) => l.locked).map((l) => l.name);
  const offLayers = () => M().layers.filter((l) => l.visible === false).map((l) => l.name);
  // layer materials in the 3D view: each layer's look, which Plan Studio objects belong to which layer, and the imports' layers
  const lookSpec = () => { const names = new Set((M().layers || []).map((l) => l.name)), st = M().studio || {}, ids = {}; for (const k of ['walls', 'floors', 'furn', 'fences']) for (const o of st[k] || []) { const L = names.has(o.sourceLayer) ? o.sourceLayer : names.has(o.layer) ? o.layer : null; if (L) ids[o.id] = L; }   /* Plan Studio keeps a layer of another name as sourceLayer */ return { looks: LM.looks(M().layers), klayer: KLAYER, ids, imports: Object.fromEntries((st.imports || []).map((o) => [o.id, o.layer || 'Imported'])) }; };   // objects on a layer of their own (2026-11-06)
  const tellLooks = () => { for (const I2 of ready()) I2.ws.layerLooks?.(lookSpec()); };
  function tell(I2) { try { if (!I2.win.__pcInputMark) { I2.win.__pcInputMark = 1; for (const ev of ['pointerdown', 'pointermove', 'wheel', 'keydown']) I2.win.addEventListener(ev, markInput, { capture: true, passive: true }); } } catch { } const w = I2.ws;w.projectLabel?.(p.name);w.layerLooks?.(lookSpec()); if (w.importMeshes) { w.importMeshes(M().meshes || {}); w.impOff(offLayers()); } w.layers(layerVis()); w.setLocks(lockList()); w.snaps(UI.snap); w.clearance(UI.clearance); w.gumball(UI.gumball); w.illustration?.(illOf()); w.display(UI.disp);
    const s = UI.sels.length === 1 ? psSel(UI.sels[0]) : null; w.select(s);w.selectMany?.(UI.sels.map(psSel).filter(Boolean)); }
  // loading (2026-11-25): which views are ready, until the 2D plan and the 3D view both are; the time each took is kept for tests
  const LOAD0 = performance.now(), LOADMS = {};
  function loadUI(role) { if (role && LOADMS[role] == null) LOADMS[role] = Math.round(performance.now() - LOAD0); const box = app.querySelector('#wsLoad'); if (!box) return;
    for (const li of box.querySelectorAll('[data-ld]')) li.dataset.done = INST[li.dataset.ld]?.ready ? 'true' : 'false';
    if (INST.plan.ready && INST.persp.ready) box.hidden = true; }
  const hub = {
    ready(role, win) {
      if (dead || !INST[role]) return; const I2 = INST[role]; I2.win = win; I2.ws = win.__ws; I2.ready = true; try { win.__pcHidden = role !== 'props' && role !== shownRole(); } catch { }
      const back = I2.ws.load(SNAP); if (role === 'plan' && back !== SNAP) { rememberHydration(back);hub.change('plan', back, false); }   // Plan Studio tidies a model it opens: that is the one model from now on
      if (role === 'plan') { const h = HIST.get(p.id); HIST.delete(p.id); if (h && I2.ws.histDump && h.snap === I2.ws.histDump().snap) I2.ws.histLoad(h); }   // undo history kept from the last visit (2026-11-24), only onto the same model
      if(p.caseStudy?.id?.startsWith('fallingwater-habs-')&&I2.ws.levels().list.some(l=>l.id==='L3'))I2.ws.level('L3');
      tell(I2); if (role === 'plan' || !OBJ.length) derive(false);
      paneUI(); if (role === 'plan') { levelUI(); if (converted) toast('This project now uses Plan Studio’s model in every view. Imported meshes and the site are kept as they were.'); }
      loadUI(role);
    },
    change(role, snap, live) {
      if (dead || (snap === SNAP && live)) return; SNAP = snap; delete HIDDEN_SNAP[role];   // its own model is newer than anything waiting for it   // the same model again, not live: a drag was let go, so it is kept now
      bump(); for (const [r, I2] of Object.entries(INST)) { if (r === role || !I2.ready) continue; if (r === shownRole() || r === 'props' || (r === 'persp' && !live && document.querySelector('.sp-studycard:not([hidden])'))) I2.ws.apply(snap, live);   /* a study open: its 3D view stays current */ else if (!live) { HIDDEN_SNAP[r] = snap; syncHiddenSoon(); } }   // speed (2026-11-18): the view not shown is brought up to date when idle, or when shown
      // A newly added level must exist in each model before its selection is forwarded.
      if (!live && INST[role]?.ready) { const lv = INST[role].ws.state().lv; for (const [r, I2] of Object.entries(INST)) if (r !== role && I2.ready && !HIDDEN_SNAP[r]) I2.ws.level(lv); }   // a view still to be brought up to date gets the level then
      for (const I2 of ready()) I2.ws.histUI();
      if (!live) { p.draft.studio = JSON.parse(snap); levelUI(); }
      derive(live);
      for (const f of changeSubs) f(live);
    },
    say(role, t) { if (INST.plan.ready) INST.plan.ws.flash(t); if (role === 'props') toast(t); },
    // the history lives in the Plan view: it is brought up to date first, so an undo starts from the model as it is now
    pushUndo(before) { syncHidden('plan'); if (INST.plan.ready) INST.plan.ws.pushUndo(before); },
    undo() { syncHidden('plan'); if (INST.plan.ready) INST.plan.ws.undo(); }, redo() { syncHidden('plan'); if (INST.plan.ready) INST.plan.ws.redo(); },
    hist() { return INST.plan.ready ? INST.plan.ws.hist() : { u: 0, r: 0 }; },
    command(action){if(action==='delete'&&UI.sels.length)delIds([...UI.sels]);else if(action==='selectAll')activePane().ws.selectAll?.();},
    box(role, items, mods) { boxPick(items.map(psId), mods); },
    select(role, s, mods = {}) { if (s && ['sarea', 'sroad', 'parcel'].includes(s.k)) { window.__wsSiteEl?.open(s, role); return; } window.__wsSiteEl?.close();   // the site's areas, roads and boundary (Edit site model): their own card
      if (mods.add || mods.remove || mods.toggle) { pick(s ? psId(s) : null, mods); return; } if (dead) return; const id = s ? psId(s) : null;
      if (!id) { if (UI.sels.some((x) => PS.test(x))) setSel([], { from: role }); return; }   // empty space in a pane clears a Plan Studio pick; an imported mesh picked in Shaded stays
      if (UI.sels.length === 1 && UI.sels[0] === id) return;
      if (comp(id)) setSel([id], { from: role }); else pendSel = { id, role }; },   // just made (placed, drawn): selected once it is listed
    level(role, lv) { if (dead) return; for (const [r, I2] of Object.entries(INST)) if (r !== role && I2.ready) I2.ws.level(lv); levelUI(); },
  };
  window.__wsHub = hub;
  function shownRole(){return UI.view==='persp'?'persp':'plan';}   // the same pane as activePane()
  // input in the page or in a view: heavy follow-up work waits until it has been still for a moment
  let lastInput=0;const markInput=()=>{lastInput=performance.now();};for(const ev of ['pointerdown','pointermove','wheel','keydown'])addEventListener(ev,markInput,{capture:true,passive:true});
  const whenStill=(f,ms=400)=>{const go=()=>{const wait=lastInput+ms-performance.now();if(wait>0)return setTimeout(go,Math.min(wait+20,400));(window.requestIdleCallback||((g)=>setTimeout(g,0)))(()=>f(),{timeout:1200});};return setTimeout(go,ms);};
  const HIDDEN_SNAP={};let hiddenT=0;
  function syncHidden(only){for(const [r,snap]of Object.entries(HIDDEN_SNAP)){if(only&&r!==only)continue;delete HIDDEN_SNAP[r];const I2=INST[r];if(I2?.ready&&!dead){I2.ws.apply(snap,false);const lv=INST[shownRole()]?.ready?INST[shownRole()].ws.state().lv:null;if(lv)I2.ws.level(lv);}}}
  function syncHiddenSoon(){clearTimeout(hiddenT);hiddenT=whenStill(()=>{hiddenT=0;syncHidden();},700);}

  // ---- derived components and the Shaded pane: one component per Plan Studio object (with its meshes in this page only)
  let dT = 0, dRun = false, dAgain = null, dLive = true, pendSel = null; const DERIVED = new WeakMap();
  function derive(live) {
    if (live) return;   // speed (2026-11-18): every mesh is regenerated here; during a drag it waits for the release
    if (dRun) { dAgain = dAgain === null ? live : dAgain && live; return; }
    if (dT) { dLive = dLive && live; return; } dLive = live;
    dT = whenStill(async () => { dT = 0; const lv = dLive; dRun = true; try { await deriveNow(lv); } catch (e) { console.warn(e); } dRun = false; if (dAgain !== null) { const a = dAgain; dAgain = null; derive(a); } }, 350);
  }
  async function deriveNow(live) {
    syncHidden(); const src = INST.persp.ready ? INST.persp.ws : any(); if (!src || dead) return;
    const objs = src.objects(), lvl = src.levels().list, hid = new Set(src.hidden()), clr = src.clearances(), ms = await src.meshes(); if (dead) return;   // the objects of the model the meshes were made from (the meshes come in slices, 2026-11-19)
    OBJ = objs; HIDDEN = hid; CLR = clr;
    const lvZ = new Map(lvl.map((l) => [l.id, l])), by = new Map(ms.map((m) => [m.k + ':' + m.id, m])), out = [];
    const MESHn = new Map();   // filled in slices; in use once complete
    const put = (id, base, m) => {   // a component from a Plan Studio object; its geometry (local to g) is kept here for the Shaded pane, never saved
      let g = base.g; const kept = m && m.pos.length ? DERIVED.get(m.pos) : null;
      if (kept) { g = kept.g; MESHn.set(id, { mesh: kept.loc, meshCol: m.col, glass: m.glass, sig: kept.sig }); }   // the same geometry as last time (a kept import, 2026-11-18)
      else if (m && m.pos.length) { let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity; const P = m.pos;
        for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
        g = { x: +x0.toFixed(3), y: +y0.toFixed(3), z: +z0.toFixed(3), w: +Math.max(0.01, x1 - x0).toFixed(3), d: +Math.max(0.01, y1 - y0).toFixed(3), h: +Math.max(0.01, z1 - z0).toFixed(3) };
        const loc = new Float32Array(P.length); for (let i = 0; i < P.length; i += 3) { loc[i] = P[i] - g.x; loc[i + 1] = P[i + 1] - g.y; loc[i + 2] = P[i + 2] - g.z; }
        let h = P.length; for (let i = 0; i < P.length; i += 97) h = (h * 31 + Math.round(P[i] * 1000)) | 0;
        MESHn.set(id, { mesh: loc, meshCol: m.col, glass: m.glass, sig: h + ':' + P.length }); DERIVED.set(P, { g, loc, sig: h + ':' + P.length }); }
      if (!g) return; out.push({ ...base, id, g, ps: 1 }); };
    let tY = performance.now(); for (const o of objs) { if (performance.now() - tY > 12) { await new Promise((r) => setTimeout(r)); if (dead) return; tY = performance.now(); }   // a frame every ~12 ms (2026-11-19)
      const L = lvZ.get(o.lv), k = o.k === 'furn' && o.stair ? 'stair' : o.k, m = by.get(o.k + ':' + o.id); by.delete(o.k + ':' + o.id);
      const base = { name: o.name, type: o.k === 'op' ? (o.kind === 'door' ? 'door' : 'window') : KTYPE[k] || 'furniture', layer: o.layer || KLAYER[k] || 'Imported', mat: o.mat || (o.k === 'op' ? (o.kind === 'door' ? 'Timber' : 'Glass') : KMAT[k] || 'Imported') };
      if (o.k === 'ctx') { base.g = { x: +o.bb[0].toFixed(3), y: +o.bb[1].toFixed(3), z: +(o.z0 || 0).toFixed(3), w: +Math.max(0.01, o.bb[2] - o.bb[0]).toFixed(3), d: +Math.max(0.01, o.bb[3] - o.bb[1]).toFixed(3), h: +(o.h || 9).toFixed(3) }; put(psId(o), base, null); continue; }
      if (o.k === 'room') { base.g = { x: +o.bb[0].toFixed(3), y: +o.bb[1].toFixed(3), z: +(o.z0 ?? (L ? L.z : 0)).toFixed(3), w: +(o.bb[2] - o.bb[0]).toFixed(3), d: +(o.bb[3] - o.bb[1]).toFixed(3), h: +(o.h || (L ? L.h : 2.7)).toFixed(3) }; base.room = { floor: 'Timber', ceiling: 'Gypsum' }; put(psId(o), base, null); continue; }
      const n0 = out.length; put(psId(o), base, HIDDEN.has(o.id) ? null : m);
      if (out.length === n0 && L) out.push({ ...base, id: psId(o), ps: 1, g: { x: 0, y: 0, z: L.z, w: 0.01, d: 0.01, h: 0.01 } });   // hidden: listed, not drawn
    }
    for (const [key, m] of by) { if (!m.pos.length) continue; const k = m.id === 'roof' ? 'roof' : m.id === 'stair' ? 'stair' : 'misc';   // Plan Studio parts with no object of their own (the roof, stair flights)
      put(`ps:${k}:${m.id}`, { name: m.id === 'roof' ? 'Roof' : m.id === 'stair' ? 'Stairs' : key, type: KTYPE[k] || 'imported', layer: KLAYER[k] || 'Structure', mat: KMAT[k] || 'Concrete' }, m); }
    const native = M().components.filter((c) => !PS.test(c.id));
    MESH = MESHn;
    M().components = [...native, ...out];
    for (const c of out) if (!M().layers.find((l) => l.name === c.layer)) M().layers.push({ name: c.layer, color: LAYER_COLORS[c.layer] || '#cfcac0', visible: true, locked: false });
    if (UI.sels.some((id) => !comp(id))) { UI.sels = UI.sels.filter((id) => comp(id)); saveUI(); }
    drawShaded(!vpFitted); vpFitted = true;
    if (pendSel && comp(pendSel.id)) { const q = pendSel; pendSel = null; setSel([q.id], { from: q.role }); }
    if (!live) { bump(); saveSoon(); state(); layers(); selPane(); toolUI(); rail(); }
  }
  // the Shaded pane draws the project's components; Plan Studio's ones with the meshes made above
  let vpFitted = false;
  const renderModel = () => ({ ...M(), components: M().components.map((c) => { const m = MESH.get(c.id); return m ? { ...c, ...m } : PS.test(c.id) ? null : c; }).filter(Boolean) });
  function drawShaded(refit) { if (UI.view !== 'shaded') return; vp.setModel(renderModel(), { refit }); vp.select(UI.sels); clearance(); }   // no longer shown (see the top)

  let tabInfo = null;
  const vp = createViewport2($('#vp', app), { onPick: pick, onBox: boxPick, onHover: (h) => { tabInfo = h; hint(); } });
  vp.setDisplay('shaded'); vp.setView({ kind: 'persp' });
  const clearance = () => { const vis = M().layers.find((l) => l.name === 'Furniture')?.visible !== false; vp.setClearance(UI.clearance && vis ? CLR.filter((r) => !HIDDEN.has(r.id)).map((r) => ({ id: r.id, z: r.z, pts: r.pts })) : []); };
  const persist = () => { bump(); saveNow(); state(); };
  // the whole database is written to browser storage at once; after an edit that waits for a quiet moment instead of holding the click
  let saveT = 0; const saveNow = () => { clearTimeout(saveT); saveT = 0; S.save(); }, saveSoon = () => { clearTimeout(saveT); saveT = setTimeout(() => { saveT = 0; (window.requestIdleCallback || ((f) => f()))(() => S.save(), { timeout: 1500 }); }, 700); };
  const flushSave = () => { if (saveT) saveNow(); }; addEventListener('pagehide', flushSave); document.addEventListener('visibilitychange', flushSave);
  const SELHELP = 'Click to select · drag a box: left→right inside, right→left touching · Shift adds, Ctrl removes · Tab cycles what is under the cursor';
  function hint() { const h = $('#hint', app); h.title = SELHELP; h.textContent = tabInfo ? `${tabInfo.name} — ${tabInfo.index + 1} of ${tabInfo.count} under the cursor${tabInfo.count > 1 ? ' · Tab for the next one' : ''} · click to select` : 'View only · right-drag orbits · Shift+right-drag pans · scroll zooms · click or box to select'; }
  $('#addLevel', app).onclick = () => { const pane = activePane(); if (!pane.ready) return; pane.ws.addLevel('above'); pane.el.focus(); };
  $('#removeLevel',app).onclick=()=>{const pane=activePane();if(!pane.ready)return;pane.ws.removeLevel();setSel([], {params:false});menus();pane.el.focus();};
  $('#fit', app).onclick = () => { if (UI.view === 'shaded') vp.fit(); else if (UI.view === 'plan' && INST.plan.ready) INST.plan.win.document.getElementById('fitBtn')?.click(); else if (INST.persp.ready) INST.persp.win.document.getElementById('fitBtn')?.click(); };
  hint();

  // ---- one view, chosen at the top left (as before): Plan (Plan Studio 2D) per level, its ceiling plan and interior
  // elevation; Perspective (Plan Studio 3D) with Walkthrough and Explode, which also draws the imports and the site.
  // The three stay loaded on top of each other, so switching is instant and every edit reaches all of them.
  const DISPLAYS = [['shaded', 'Default'], ['ghosted', 'Ghosted'], ['wire', 'Wireframe'], ['illus', 'Illustration'], ['rendered', 'Rendered']];
  // the Display panel (2026-10-31): a card for each mode with a small picture of it; Illustration has its own colour and switches
  const DICON = {
    shaded: '<svg viewBox="0 0 32 32"><path d="M16 4l11 6v12l-11 6-11-6V10z" fill="#e9e7e3" stroke="#3b3f45" stroke-width="1.4" stroke-linejoin="round"/><path d="M16 16l11-6M16 16L5 10M16 16v12" fill="none" stroke="#3b3f45" stroke-width="1.4"/><path d="M16 16l11-6v12l-11 6z" fill="#cfccc6"/><path d="M16 16v12" stroke="#3b3f45" stroke-width="1.4"/></svg>',
    ghosted: '<svg viewBox="0 0 32 32"><path d="M16 4l11 6v12l-11 6-11-6V10z" fill="#dfe6f2" fill-opacity=".6" stroke="#8a93a3" stroke-width="1.4" stroke-linejoin="round"/><path d="M16 16l11-6M16 16L5 10M16 16v12" fill="none" stroke="#8a93a3" stroke-width="1.2" stroke-dasharray="2 2"/></svg>',
    wire: '<svg viewBox="0 0 32 32" fill="none" stroke="#3b3f45" stroke-width="1.3" stroke-linejoin="round"><path d="M16 4l11 6v12l-11 6-11-6V10z"/><path d="M16 16l11-6M16 16L5 10M16 16v12M5 16l11 6 11-6M10.5 7l11 6v12M21.5 7l-11 6v12"/></svg>',
    rendered: '<svg viewBox="0 0 32 32"><defs><linearGradient id="w3rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4efe6"/><stop offset="1" stop-color="#b9b2a6"/></linearGradient></defs><ellipse cx="17" cy="27" rx="11" ry="2.4" fill="#000" opacity=".14"/><path d="M16 4l11 6v12l-11 6-11-6V10z" fill="url(#w3rg)"/><path d="M16 16l11-6v12l-11 6z" fill="#9c958a"/><path d="M5 10l11 6 11-6" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1"/><path d="M19.5 19.5l5-2.8v4l-5 2.8z" fill="#bcd6ee" opacity=".9"/></svg>',
    illus: (c) => `<svg viewBox="0 0 32 32" fill="none" stroke="${c}" stroke-linejoin="round"><path d="M16 4l11 6v12l-11 6-11-6V10z" fill="#fff" stroke-width="1.4"/><path d="M5 10l11 6 11-6" stroke-width="3"/><path d="M16 16v12" stroke-width="1.2"/><path d="M9 20l4 2M19 21l4-2" stroke-width="1"/></svg>` };
  const ILL_PRESETS = ['#1f3fe0', '#111111', '#d8402a', '#0f7b6c', '#7a3fd1', '#c27c0e'];
  const illOf = () => ({ color: '#1f3fe0', site: true, bld: true, ...(UI.illus || {}) });
  const illSend = () => { if (INST.persp.ready) INST.persp.ws.illustration?.(illOf()); };
  function displayPanel(cur) {
    const host = $('#dMenu', app), ill = illOf(), modes = UI.view === 'shaded' ? DISPLAYS.filter(([k]) => k !== 'illus') : DISPLAYS;
    host.classList.add('w3-disp'); host.innerHTML = `<header><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3.5" y="4.5" width="17" height="12" rx="1.5"/><path d="M9 20h6M12 16.5V20"/></svg><b>Display mode</b></header>
      <div class="w3-dgrid">${modes.map(([k, n]) => `<button type="button" role="menuitemradio" data-disp="${k}" aria-checked="${cur === k}"><span class="w3-dic">${k === 'illus' ? DICON.illus(ill.color) : DICON[k]}</span><span>${n}</span></button>`).join('')}</div>
      ${cur === 'illus' ? `<section class="w3-ill"><div class="w3-illrow"><span>Ink</span><button type="button" class="w3-illsw" data-ill="pick" aria-expanded="false"><i style="background:${ill.color}"></i><code>${ill.color.toUpperCase()}</code></button></div>
        <div class="w3-illpick" hidden></div>
        <label class="w3-tog"><span>Site</span><input type="checkbox" data-ill="site" ${ill.site ? 'checked' : ''}><i></i></label>
        <label class="w3-tog"><span>Building</span><input type="checkbox" data-ill="bld" ${ill.bld ? 'checked' : ''}><i></i></label>
        <p class="w3-illnote">One ink for the whole drawing: faces in paper, cut walls solid, edges in the ink.</p></section>` : ''}`;
    host.querySelectorAll('[data-disp]').forEach((x) => x.onclick = (e) => { e.stopPropagation(); const d = x.dataset.disp; if (UI.view === 'shaded') { vp.setDisplay(d); closeMenus(); menus(); return; }
      UI.disp = d; saveUI(); if (INST.persp.ready) { if (d === 'illus') illSend(); INST.persp.ws.display(d); } if (d !== 'illus') closeMenus(); displayPanel(d); menus(); });
    const pick = host.querySelector('[data-ill="pick"]');
    if (pick) { let mounted = null; pick.onclick = (e) => { e.stopPropagation(); const box = host.querySelector('.w3-illpick'), on = box.hidden; box.hidden = !on; pick.setAttribute('aria-expanded', String(on));
      if (on && !mounted) mounted = mountPicker(box, illOf().color, { presets: ILL_PRESETS,
        onInput: (hx) => { pick.querySelector('i').style.background = hx; pick.querySelector('code').textContent = hx.toUpperCase(); },
        onChange: (hx) => { UI.illus = { ...illOf(), color: hx }; saveUI(); illSend(); const ic = host.querySelector('[data-disp="illus"] .w3-dic'); if (ic) ic.innerHTML = DICON.illus(hx); } }); }; }
    host.querySelectorAll('input[data-ill]').forEach((x) => x.onchange = () => { UI.illus = { ...illOf(), [x.dataset.ill]: x.checked }; if (!UI.illus.site && !UI.illus.bld) { UI.illus[x.dataset.ill === 'site' ? 'bld' : 'site'] = true; } saveUI(); illSend(); displayPanel('illus'); if (x.dataset.ill === 'site') setTimeout(() => $('#fit', app)?.click(), 250); });   // the drawing framed again: the whole site, or just the building
    host.onclick = (e) => e.stopPropagation(); }
  if (UI.view === 'shaded') UI.view = 'persp';   // the Shaded view is gone (2026-10-25): Perspective draws the imports and the site
  if (!['plan', 'persp'].includes(UI.view)) UI.view = 'plan';
  function showView(v) { const previous = activePane(), st = previous.ready ? previous.ws.state() : null; UI.view = v; syncHidden(shownRole()); for (const [r, I2] of Object.entries(INST)) if (I2.ready && r !== 'props') try { I2.win.__pcHidden = r !== shownRole(); if (!I2.win.__pcHidden) I2.ws.wake3D?.(); } catch { } const next = activePane(); if (st && next.ready && next !== previous) { if (st.importSpec) next.ws.placeImport(st.importSpec); else next.ws.tool(st.light ? { light: st.light } : (st.tool === 'place' || st.tool === 'fence') && st.pick ? { furn: st.pick } : { tool: st.tool === 'orbit' ? 'select' : st.tool, opm: st.opm }); } toolUI(); saveUI(); $$('.w3-pane', app).forEach((el) => el.classList.toggle('on', el.dataset.pane === v)); if (v === 'shaded') vp.fit(); menus(); }
  // the View panel (2026-11-01): every way to look at the model behind one button, as the Display panel: Plan, Ceiling plan,
  // Perspective and Isometric (from NE, SE, SW or NW: an all but parallel view at the true isometric angle), then Zoom selected
  // and Fit the model
  const VICON = {
    plan: '<svg viewBox="0 0 32 32" fill="none" stroke="#3b3f45" stroke-width="1.4"><rect x="5" y="6" width="22" height="20" rx="1" fill="#f1efea"/><path d="M5 15h10V6M15 15v11M15 19h12"/></svg>',
    ceiling: '<svg viewBox="0 0 32 32" fill="none" stroke="#3b3f45" stroke-width="1.4"><rect x="5" y="6" width="22" height="20" rx="1" fill="#f1efea"/><path d="M5 12h22M5 20h22M12 6v20M20 6v20" stroke-dasharray="1.6 1.6" stroke-width="1"/><circle cx="12" cy="12" r="1.6" fill="#3b3f45"/><circle cx="20" cy="20" r="1.6" fill="#3b3f45"/></svg>',
    persp: '<svg viewBox="0 0 32 32" fill="none" stroke="#3b3f45" stroke-width="1.4" stroke-linejoin="round"><path d="M7 11l9-6 9 6v13l-9 4-9-4z" fill="#e9e7e3"/><path d="M7 11l9 4 9-4M16 15v13"/><path d="M16 15l9-4v13l-9 4z" fill="#cfccc6"/></svg>',
    iso: '<svg viewBox="0 0 32 32" fill="none" stroke="#3b3f45" stroke-width="1.4" stroke-linejoin="round"><path d="M16 4l11 6v12l-11 6-11-6V10z" fill="#e9e7e3"/><path d="M5 10l11 6 11-6M16 16v12"/><path d="M16 16l11-6v12l-11 6z" fill="#cfccc6"/></svg>',
    section: '<svg viewBox="0 0 32 32" fill="none" stroke="#3b3f45" stroke-width="1.4" stroke-linejoin="round"><path d="M6 27V13l10-7 10 7v14z" fill="#f1efea"/><path d="M6 13l10-7 10 7" stroke-width="2.6"/><path d="M6 13v14M26 13v14M4 27h24" stroke-width="2.6"/><path d="M6 19.5h20" stroke-width="2"/><path d="M4 19.5h1.5M26.5 19.5H28" stroke-dasharray="1.5 1.5"/></svg>' };
  const ISOS = [['nw', 'NW'], ['ne', 'NE'], ['sw', 'SW'], ['se', 'SE']];   // laid out as on a compass, north up
  function viewPanel() {
    const host = $('#vMenu', app), a = INST.plan.ready ? INST.plan.ws.state() : null, iso = UI.view === 'persp' && INST.persp.ready ? INST.persp.ws.isoDir?.() : null;
    const cur = UI.view === 'plan' ? (a?.view2d === 'ceiling' ? 'ceiling' : 'plan') : sectionOn() ? 'section' : iso ? 'iso' : 'persp';
    host.classList.add('w3-disp', 'w3-views');
    host.innerHTML = `<header><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4"/><path d="M12 8l4 2v4l-4 2-4-2v-4z"/></svg><b>View</b></header>
      <div class="w3-dgrid">${[['plan', 'Plan'], ['ceiling', 'Ceiling plan'], ['persp', 'Perspective'], ['iso', 'Isometric'], ['section', 'Section']].map(([k, n]) => `<button type="button" role="menuitemradio" data-view="${k}" aria-checked="${cur === k}"><span class="w3-dic">${VICON[k]}</span><span>${n}</span></button>`).join('')}</div>
      ${cur === 'iso' ? `<section class="w3-iso"><p>Look from</p><div class="w3-isogrid" role="group" aria-label="Isometric direction">${ISOS.map(([k, n]) => `<button type="button" data-iso="${k}" aria-pressed="${iso === k}" title="Isometric from the ${n}"><span aria-hidden="true">${({ nw: '↖', ne: '↗', sw: '↙', se: '↘' })[k]}</span> ${n}</button>`).join('')}</div><p class="w3-illnote">A parallel view at the isometric angle. Orbit to leave it; Perspective puts the normal lens back.</p></section>` : ''}
      <div class="w3-vacts"><button type="button" data-vact="sel">${'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><rect x="9" y="9" width="6" height="6"/></svg>'}Zoom selected</button><button type="button" data-vact="fit">${'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>'}Fit the model</button></div>`;
    host.onclick = (e) => e.stopPropagation();
    host.querySelectorAll('[data-view]').forEach((x) => x.onclick = async () => { const k = x.dataset.view;
      if (k === 'section') { closeMenus(); await sectionView(true); return; }
      if (k === 'iso') { if (UI.view !== 'persp') { goView('persp'); for (let i = 0; i < 40 && !INST.persp.ready; i++) await new Promise((r) => setTimeout(r, 100)); await new Promise((r) => setTimeout(r, 150)); } INST.persp.ws.iso?.(INST.persp.ws.isoDir?.() || UI.iso || 'se'); viewPanel(); menus(); return; }
      if (k === 'persp' && UI.view === 'persp' && INST.persp.ready) INST.persp.ws.iso?.(null);
      closeMenus(); goView(k); });
    host.querySelectorAll('[data-iso]').forEach((x) => x.onclick = () => { UI.iso = x.dataset.iso; saveUI(); INST.persp.ws.iso?.(x.dataset.iso); viewPanel(); });
    host.querySelectorAll('[data-vact]').forEach((x) => x.onclick = () => { closeMenus(); if (x.dataset.vact === 'fit') $('#fit', app)?.click(); else { const pane = activePane(); pane.ready && pane.win.document.getElementById('fitSelectedBtn')?.click(); } });
  }
  function viewName() {
    const st = INST.plan.ready ? INST.plan.ws.state() : null;
    if (sectionOn()) return 'Section ' + (INST.persp.ws.section?.()?.name || 'A');
    return UI.view === 'plan' ? (st?.view2d === 'ceiling' ? 'Ceiling plan' : 'Plan') : 'Perspective';
  }
  // the Section view (2026-11-07; unfolded along a free polyline since 2026-11-10): the model's section line, looked at square on in
  // the 3D pane (parallel, pan and zoom, the levels drawn); without a line yet, the section editor opens
  const sectionOn = () => !!(UI.view === 'persp' && INST.persp.ready && INST.persp.ws.sectionState?.()?.view);
  async function sectionView(on) {
    if (!on) { if (INST.persp.ready) INST.persp.ws.sectionView?.(false); menus(); return false; }
    const wait = async (k) => { for (let i = 0; i < 80 && !INST[k].ready; i++) await new Promise((r) => setTimeout(r, 100)); return INST[k].ready; };
    const has = INST.plan.ready ? INST.plan.ws.section?.() : INST.persp.ready ? INST.persp.ws.section?.() : null;
    if (!has) { window.__wsSection?.edit(); menus(); return false; }   // no cut yet: the section editor (2026-11-10)
    if (UI.view !== 'persp') { await goView('persp'); if (!(await wait('persp'))) return false; await new Promise((r) => setTimeout(r, 250)); }   // after goView's own camera hand-over
    const r = INST.persp.ws.sectionView?.(true); menus(); return !!r; }
  function menus() {
    const L = (INST.plan.ready ? INST.plan.ws : any())?.levels(), a = INST.plan.ready ? INST.plan.ws.state() : null, b = INST.persp.ready ? INST.persp.ws.state() : null;
    const it = (attrs, on, label, small = '') => `<button role="menuitemradio" ${attrs} aria-checked="${on}">${label}${small ? `<small>${small}</small>` : ''}</button>`;
    $('#vBtn', app).textContent = viewName() + ' ▾'; { const iso = UI.view === 'persp' && INST.persp.ready ? INST.persp.ws.isoDir?.() : null; if (iso) $('#vBtn', app).textContent = 'Isometric ' + iso.toUpperCase() + ' ▾'; }
    const current = L?.list.find(l => l.id === L.lv);
    $('#levelBtn', app).textContent = L?.whole ? 'Whole model ▾' : current ? `Level · ${current.short} ▾` : 'Level ▾';
    $('#levelBtn', app).title = current ? `${current.name} · ${current.z.toFixed(2)} m` : 'Choose level';
    $('#levelBtn', app).disabled = !L;
    $('#levelMenu', app).innerHTML = L ? it('data-level="*"', !!L.whole, 'Whole model · every level', 'in 3D') + L.list.slice().reverse().map(l => it(`data-level="${esc(l.id)}"`, !L.whole && l.id === L.lv, `${esc(l.short)} · ${esc(l.name)}`, `${l.z.toFixed(2)} m`)).join('') : '';   // Whole model (2026-12-02): the 3D shows every level and its roofs, uncut; the working level stays
    if(L){$('#levelMenu',app).insertAdjacentHTML('beforeend',`<hr><button type="button" role="menuitem" data-level-action="rename">Rename current level…</button><button type="button" role="menuitem" data-level-action="below">Add level below</button><button type="button" role="menuitem" data-level-action="remove" ${L.list.length<2?'disabled title="Keep at least one level"':''}>Delete current level…</button>${(activePane().ready&&activePane().ws.importSources?.().length)?'<button type="button" role="menuitem" data-level-action="detect">Find floors in the imported model…</button>':''}`);
    $$('[data-level-action]',app).forEach(button=>button.onclick=()=>{closeMenus();const pane=activePane();if(!pane.ready)return;if(button.dataset.levelAction==='rename'){const name=prompt('Level name',current?.name||'');if(name!==null)pane.ws.renameLevel(name);}else if(button.dataset.levelAction==='below')pane.ws.addLevel('below');else if(button.dataset.levelAction==='detect')findFloors(pane);else pane.ws.removeLevel();menus();});}
    $('#removeLevel',app).disabled=!L||L.list.length<2;
    $('#removeLevel',app).title=L?.list.length<2?'Keep at least one level':'Delete current level';
    $$('#levelMenu [data-level]', app).forEach(x => x.onclick = () => { closeMenus(); setSel([], { params: false }); for (const pane of ready()) (x.dataset.level === '*' ? pane.ws.whole?.(true) : (pane.ws.whole?.(false), pane.ws.level(x.dataset.level))); menus(); });
    if ($('#vMenu', app).hidden) viewPanel();
    const plan = UI.view === 'plan', cur = UI.view === 'shaded' ? vp.display : (b?.disp || UI.disp);
    $('#dBtn', app).textContent = plan ? 'Plan drawing' : (DISPLAYS.find(([k]) => k === cur) || DISPLAYS[0])[1] + ' ▾'; $('#dBtn', app).disabled = plan;$('#dBtn',app).parentElement.hidden=plan;
    if ($('#dMenu', app).hidden) displayPanel(cur);
  }
  // 2D and 3D show the same place (2026-10-31): the view switched to starts from the one left, same centre and the same width
  async function goView(v, level) {
      const from = UI.view === 'plan' ? INST.plan : UI.view === 'persp' ? INST.persp : null, toPlan = v === 'plan' || v === 'ceiling' || v === 'elev', to = toPlan ? INST.plan : v === 'persp' ? INST.persp : null;
      let camv = null; try { if (from && to && from !== to && from.ready) camv = from.ws.camGet?.(); } catch { }
      await goView0(v, level);
      if (camv && to.ready) requestAnimationFrame(() => { try { to.ws.camSet?.(camv); } catch { } }); }
  async function goView0(v, level) {
      if (v === 'plan' || v === 'ceiling' || v === 'elev') { showView('plan'); if (level) for (const I2 of ready()) I2.ws.level(level); if (INST.plan.ready) await INST.plan.ws.view(v === 'ceiling' ? 'ceiling' : v === 'elev' ? 'elev' : 'plan'); }
      else if (v === 'persp' || v === 'walk' || v === 'explode') { showView('persp'); if (INST.persp.ready) { const st = INST.persp.ws.state(); if (v === 'persp') await INST.persp.ws.view('bird'); else if (v === 'walk' && !st.walking && !st.walkpick) await INST.persp.ws.view('walk'); else if (v === 'explode' && !st.explode) await INST.persp.ws.view('explode'); } }
      else showView('shaded');
      menus(); }

  // floors of a model imported earlier (2026-11-17): found from its geometry; the person says which is the ground floor; the model
  // moves so that floor is at height 0 and the floors become levels (added, none removed, when the project has its own drawing)
  function findFloors(pane){const srcs=pane.ws.importSources();if(!srcs.length)return;const src=srcs.length===1?srcs[0].src:(prompt('Which imported file? '+srcs.map((x,i)=>`${i+1}: ${x.src}`).join(' · '),'1')||'').trim();const pick=srcs.length===1?srcs[0]:srcs[(+src||0)-1];if(!pick)return;
    const det=detectFloors(pane.ws.importsOf(pick.src),{}),st=det.floors.filter(x=>!x.roof);if(!st.length){toast(det.note);return;}
    const ans=prompt(`${det.note}\n\nWhich floor is the ground floor (1F)? Count from the bottom (1 to ${st.length}):\n${st.map((x,i)=>`${i+1}: +${x.z.toFixed(2)} m`).join('  ')}`,String(det.ground+1));if(ans===null)return;
    const g=withGround(det,(+ans||1)-1);if(g.offset)pane.ws.moveImport(pick.src,g.offset,{levels:false});const res=pane.ws.applyLevels(g.floors,pick.src);
    toast(`${st.length} floors${det.floors.length>st.length?' and a roof':''} from ${pick.src}: ${res?.replaced?'now the project’s levels':(res?.added||0)+' levels added'}${g.offset?`; the model moved ${Math.abs(g.offset).toFixed(2)} m ${g.offset<0?'down':'up'}`:''}.`);}
  const closeMenus = () => { for (const [b, m] of [['levelBtn', 'levelMenu'], ['vBtn', 'vMenu'], ['dBtn', 'dMenu']]) { $('#' + m, app).hidden = true; $('#' + b, app).setAttribute('aria-expanded', 'false'); } };
  for (const [b, m] of [['levelBtn', 'levelMenu'], ['vBtn', 'vMenu'], ['dBtn', 'dMenu']]) $('#' + b, app).onclick = (e) => { e.stopPropagation(); const was = !$('#' + m, app).hidden; closeMenus(); if (!was) { menus(); $('#' + m, app).hidden = false; $('#' + b, app).setAttribute('aria-expanded', 'true'); } };
  const outside = (e) => { if (!e.target.closest('#cap, .sp-menuwrap')) closeMenus(); if (!e.target.closest('.w3-gearw')) gearMenu(false); }; document.addEventListener('click', outside);
  const away = () => { closeMenus(); gearMenu(false); }; addEventListener('blur', away);   // a click in a view (an iframe) closes the menus too
  // the panes' own buttons (Explode in the toolbar, Esc out of a walkthrough, the level) change the name in the pill too
  let paneKey = ''; const levelUI = () => menus(), paneUI = () => { const k = REV + '|' + UI.view + '|' + (INST.plan.ready ? INST.plan.ws.level?.() : '') + '|' + (INST.persp.ready ? INST.persp.ws.level?.() : ''); if (k === paneKey) return; paneKey = k; if (['levelMenu', 'vMenu', 'dMenu'].every(id => $('#' + id, app).hidden)) menus(); tabState(); };
  const paneT = setInterval(paneUI, 700);


  // Continuous lists retain their entries and native scroll position on resize.
  function fit(box, items, key) {
    box.querySelectorAll('.w3-pager').forEach(e=>e.remove());items.forEach(e=>e.classList.remove('w3-pghide'));
  }

  // ---- right: Rhino-style panels. The gear chooses which ones show; Layers always does.
  const PANELS = [['properties','Project data',I('<rect x="3.5" y="4.5" width="17" height="15" rx="1.5"/><path d="M3.5 9.5h17M3.5 14.5h17M9.5 9.5v10"/>')],['layers', 'Layers', I('<path d="M12 4l8 4-8 4-8-4z"/><path d="M4 12l8 4 8-4"/><path d="M4 16l8 4 8-4"/>')],
    ['versions', 'Compare versions', I('<circle cx="6" cy="5.5" r="2"/><circle cx="6" cy="18.5" r="2"/><circle cx="18" cy="8" r="2"/><path d="M6 7.5v9M18 10c0 4.5-6.5 3.5-10.6 7"/>')],
    ['explode', 'Explode', I('<path d="M4 7l8-3.5L20 7l-8 3.5z"/><path d="M4 17l8-3.5 8 3.5-8 3.5z"/><path d="M12 11.5v1.5" stroke-dasharray="1 1.5"/>')],
    ['walk', 'Walkthrough', I('<circle cx="13" cy="4.5" r="1.8"/><path d="M10.5 21l2-6 3 3v3M8.5 12.5l2.5-5 4 1.2 2 3.8M12.8 8.5l-1.3 5"/>')],
    ['elev', 'Interior elevation', I('<rect x="3" y="4" width="18" height="16"/><path d="M6.5 20v-9h4v9M13.5 9h4.5v5h-4.5z"/>')]];
  let lastMode = null;
  function tabsUI() {
    UI.tabs = PANELS.map(([k])=>k);if(!UI.tabs.includes(UI.tab))UI.tab='layers';
    $('#tabList', app).innerHTML = PANELS.filter(([k]) => ['layers','properties','versions',UI.tab].includes(k)).map(([k, n]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${k === UI.tab}" title="${n}" aria-label="${n}">${PANELS.find(([q]) => q === k)[2]}<span>${n}</span></button>`).join('');
    $$('#tabList [data-tab]', app).forEach((b) => b.onclick = () => { UI.tab = b.dataset.tab; saveUI(); tabsUI(); });
    $$('.w3-tp', app).forEach((el) => el.hidden = el.dataset.tab !== UI.tab);
    $('#tabMenu', app).innerHTML = '<p class="w2-mnote">View tools</p>' + PANELS.filter(([k])=>!['layers','properties','versions'].includes(k)).map(([k,n])=>`<button type="button" data-view-panel="${k}">${n}</button>`).join('');
    $$('[data-view-panel]',app).forEach(b=>b.onclick=()=>{UI.tab=b.dataset.viewPanel;saveUI();gearMenu(false);tabsUI();});
    tabState(true);
  }
  const gearMenu = (on) => { $('#tabMenu', app).hidden = !on; $('#tabGear', app).setAttribute('aria-expanded', String(on)); };
  $('#tabGear', app).onclick = (e) => { e.stopPropagation(); gearMenu($('#tabMenu', app).hidden); };
  const doc = (I2) => { try { return I2.ready ? I2.win.document : null; } catch (e) { return null; } };
  const tap = (I2, id) => doc(I2)?.getElementById(id)?.click();
  const BTNS = {};   // a panel's buttons are drawn again only when its state changes, so a click is never lost
  const btns = (id, key, list) => { if (BTNS[id] === key) return; BTNS[id] = key; const host = $('#' + id, app);
    host.innerHTML = list.map(([k, label, cls]) => `<button type="button" class="btn ${cls || ''}" data-act="${k}">${label}</button>`).join('');
    $$('[data-act]', host).forEach((b) => b.onclick = () => ACT[b.dataset.act]()); };
  const persp3 = async (v) => { showView('persp'); if (INST.persp.ready) await INST.persp.ws.view(v); menus(); tabState(true); };
  const ACT = {
    walk: () => persp3('walk'), walkGo: () => { tap(INST.persp, 'wmGo'); setTimeout(() => tabState(true), 300); }, walkX: () => { tap(INST.persp, 'wmX'); tap(INST.persp, 'walkX'); setTimeout(() => tabState(true), 300); },
    elev: async () => { showView('plan'); if (INST.plan.ready) await INST.plan.ws.view('elev'); menus(); setTimeout(() => tabState(true), 100); }, elevRe: () => { tap(INST.plan, 'elvRe'); setTimeout(() => tabState(true), 200); },
    elevX: async () => { const dl = doc(INST.plan)?.getElementById('elvDlg'); if (dl && !dl.hidden) tap(INST.plan, 'wpX'); else if (INST.plan.ready) await INST.plan.ws.view('plan'); menus(); tabState(true); },
  };
  $('#xGo', app).onclick = () => persp3(INST.persp.ready && INST.persp.ws.state().explode ? 'bird' : 'explode');
  $('#xSp', app).oninput = (e) => { const r = doc(INST.persp)?.getElementById('xD'); if (!r) return; r.value = e.target.value; r.dispatchEvent(new Event('input', { bubbles: true })); tabState(true); };
  $('#xLb', app).onchange = (e) => { const c = doc(INST.persp)?.getElementById('xLab'); if (!c) return; c.checked = e.target.checked; c.dispatchEvent(new Event('change', { bubbles: true })); };
  $('#xRs', app).onclick = () => { tap(INST.persp, 'xReset'); tabState(true); };
  $('#xPngB', app).onclick = () => tap(INST.persp, 'xPng'); $('#xSvgB', app).onclick = () => tap(INST.persp, 'xSvg');
  $('#eLb', app).onchange = (e) => { const c = doc(INST.plan)?.getElementById('elvLab'); if (!c) return; c.checked = e.target.checked; c.dispatchEvent(new Event('change', { bubbles: true })); };
  function tabState(force) {
    const a = INST.plan.ready ? INST.plan.ws.state() : null, b = INST.persp.ready ? INST.persp.ws.state() : null, pd = doc(INST.persp), qd = doc(INST.plan);
    if (pd && !pd.getElementById('wsHideX')) { const st = pd.createElement('style'); st.id = 'wsHideX'; st.textContent = '#xPanel{display:none!important}'; pd.head.appendChild(st); }   // its controls are the Explode panel now
    // started somewhere else (the 3D toolbar's Explode, the Plan's own menu): its panel comes to the front
    const dlg = qd?.getElementById('elvDlg'), ev = qd?.getElementById('elvView'), picking = !!dlg && !dlg.hidden, picked = !!ev && !ev.hidden, eon = picking || picked;   // Plan Studio: a wall-picker box, then the elevation
    const mode = b?.explode ? 'explode' : b?.walking || b?.walkpick ? 'walk' : eon ? 'elev' : null;
    if (mode !== lastMode) { lastMode = mode; if (mode && UI.tabs.includes(mode) && UI.tab !== mode) { UI.tab = mode; saveUI(); return tabsUI(); } }
    if (['layers','properties','versions'].includes(UI.tab)) return;
    const xon = !!b?.explode;
    $('#xStat', app).textContent = !b ? 'The Perspective view is still starting.' : xon ? 'Exploded: the storeys are apart in Perspective.' : 'Off.';
    $('#xGo', app).textContent = xon ? 'Put the storeys back' : 'Explode the storeys'; $('#xGo', app).disabled = !b;
    for (const id of ['xSp', 'xLb', 'xRs', 'xPngB', 'xSvgB']) $('#' + id, app).disabled = !xon;
    const xd = pd?.getElementById('xD'); if (xd && document.activeElement !== $('#xSp', app)) $('#xSp', app).value = xd.value;
    if (pd?.getElementById('xDv')) $('#xSpv', app).textContent = pd.getElementById('xDv').textContent; if (pd?.getElementById('xLab')) $('#xLb', app).checked = pd.getElementById('xLab').checked;
    const w = b?.walking ? 'on' : b?.walkpick ? 'pick' : 'off';
    $('#wStat', app).textContent = !b ? 'The Perspective view is still starting.' : w === 'on' ? 'Walking. Click the view first if the keys do nothing.' : w === 'pick' ? 'Where do you start? Drag the figure in the view to move it, drag its arrow to turn it.' : 'Off.';
    btns('wBtns', w + !!b, w === 'on' ? [['walkX', 'Exit walkthrough']] : w === 'pick' ? [['walkGo', 'Start walking', 'primary'], ['walkX', 'Cancel']] : [['walk', 'Choose where to start', 'primary']]);
    $$('#wBtns button', app).forEach((x) => x.disabled = !b);
    $('#eStat', app).textContent = !a ? 'The Plan view is still starting.' : picked ? (qd.getElementById('elvTitle')?.textContent || 'Elevation') : picking ? 'Click a wall in the box over the view, on the side you want to look at.' : 'Off.';
    btns('eBtns', `${picking}${picked}${!!a}`, picked ? [['elevRe', 'Pick another wall'], ['elevX', 'Back to plan']] : picking ? [['elevX', 'Cancel']] : [['elev', 'Pick a wall', 'primary']]);
    $$('#eBtns button', app).forEach((x) => x.disabled = !a); $('#eLb', app).disabled = !picked;
    if (qd?.getElementById('elvLab')) $('#eLb', app).checked = qd.getElementById('elvLab').checked;
  }

  // ---- left: rail + panel (project / tool group / parameters of the selection)
  let LIGHTS = null;
  function rail() { const k = UI.panel; $$('[data-panel]', app).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.panel === k)));
    // the next step, from what the model has (2026-10-25): an empty model starts with Massing; masses and no walls go on to Make floors
    const st = M().studio || {}, walls = (st.walls || []).length, ms = (st.masses || []).length, next = !walls ? 'draw' : null;
    $$('.w2-rail [data-panel]', app).forEach((b) => { const t = TOOLS[b.dataset.panel]; b.classList.toggle('w2-next', b.dataset.panel === next); if (t) b.title = b.dataset.panel === next ? (next === 'mass' ? `${t.label} · start here: draw masses on the site` : `${t.label} · next: select a mass and use Make floors in its panel, or draw rooms`) : t.label; }); }
  $$('[data-panel]', app).forEach((b) => b.onclick = () => { if (b.getAttribute('aria-disabled') === 'true') return; UI.panel = b.dataset.panel; saveUI(); showParams = false; rail(); panel(); });
  const propsOn = (on) => { $('#propsWrap', app).dataset.off = String(!on); $('#propertyBody',app).hidden=on; };
  function panel() {
    const host = $('#panelBody', app); propsOn(false);
    const propertyHost=$('#propertyBody',app);
    if(showParams&&UI.sels.length){UI.tab='properties';tabsUI();}
    if (showParams && UI.sels.length > 1) return multi(propertyHost);
    const c = comp(primary());
    if (showParams && c && PS.test(c.id)) { propsOn(true); $('#pWhat', app).textContent = `${c.name} · ${c.layer}. Plan Studio’s own parameters; changes show in all three panes.`; const ap = $('#apHost', app) || Object.assign(document.createElement('div'), { id: 'apHost' }); $('#pWhat', app).after(ap); ap.innerHTML = analysisProps(c); bindAnalysisProps(ap, c); return; }
    if (showParams && c) return params(propertyHost, c);
    propertyHost.innerHTML='<h2>Properties</h2><p class="note">Select an object in the viewport or Layers to inspect its properties.</p>';
    if (UI.panel === 'project') return projectPanel(host);
    const t0 = siteMode() && UI.panel === 'mass' ? CONTEXT_TOOL : TOOLS[UI.panel], mine = UI.panel === 'furniture' ? myFurn() : null;
    const t = mine ? { ...t0, sections: [['My furniture', ['\u0000import', ...mine.map((x) => '\u0000' + x.id)]], ...t0.sections] } : t0;   // your own pieces first (2026-10-25)
    const tile = (n) => { if (n === '\u0000dxf') return `<button type="button" class="w2-card w3-impf" data-tool="Import CAD plan" data-impdxf="1" aria-pressed="false" title="Import a floor plan from CAD (.dxf): it goes under this level as lines to trace and snap to, and its double wall lines can become walls"><span class="im"><svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="32" height="32" stroke-dasharray="3 3"/><path d="M8 24h14v16M24 8v10h16"/><path d="M30 30l6 6M36 30v6h-6"/></svg></span><span>Import CAD plan<small>.dxf from AutoCAD, Revit, Rhino…</small></span></button>`;
      if (n === '\u0000import') return `<button type="button" class="w2-card w3-impf" data-tool="Import furniture" data-impfurn="1" aria-pressed="false" title="Import a piece of furniture (.obj, .glb, .stl, .3dm): it joins My furniture and can be placed like the others"><span class="im"><svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 28v-6a4 4 0 0 1 4-4h12a4 4 0 0 1 4 4v6"/><path d="M10 30a3 3 0 0 1 6 0v4h16v-4a3 3 0 0 1 6 0v8H10z"/><path d="M24 4v10M19 9l5 5 5-5"/></svg></span><span>Import furniture</span></button>`;
      if (n[0] === '\u0000') { const x = mine.find((q) => '\u0000' + q.id === n); return `<button type="button" class="w2-card" data-tool="${esc(x.name)}" data-myfurn="${x.id}" aria-pressed="false" title="${esc(x.name)} · ${x.w} × ${x.d} × ${x.h} m: click it, then click in the current view to place it (R turns it)"><span class="im"><img src="${x.thumb || ''}" alt="" loading="lazy"></span><span>${esc(x.name)}<i class="w3-mfx" data-myfx="${x.id}" role="button" tabindex="0" title="Remove ${esc(x.name)} from My furniture" aria-label="Remove ${esc(x.name)} from My furniture">×</i></span></button>`; } if (t.cards) { const m = FURN_BY_NAME.get(n); return `<button type="button" class="w2-card" data-tool="${esc(n)}" data-furn="${m.id}" aria-pressed="false" title="${esc(n)}: click it, then click in the current view to place it"><span class="im"><img src="img/furniture/${m.id}.png?v=entourage-20261102-1" alt="" loading="lazy"></span><span>${esc(n)}</span></button>`; }
      const ic = TOOL_ICONS[n], k = TMAP[n]?.key; return `<button type="button" class="w2-tile" data-tool="${esc(n)}" aria-pressed="false" title="${esc(n)}${k ? ` (${k})` : ''}"><span class="im">${ic?.img ? `<img src="${ic.img}" alt="">` : ic?.svg || ''}</span><span>${esc(n)}${k ? ` <em>(${k})</em>` : ''}</span></button>`; };
    const many = t.sections.length > 1, oi = Math.min(UI.acc[UI.panel] ?? (mine&&!mine.length?1:0), t.sections.length - 1);
    host.innerHTML = `<div class="pane w2-tools"><h2>${t.label}</h2>${t.sections.map(([h, items], i) => `<div class="w2-sec${i === oi ? ' w3-fit' : ''}">${many ? `<button type="button" class="w3-acc" data-acc="${i}" aria-expanded="${i === oi}"><span>${i === oi ? '▾' : '▸'} ${esc(h)}</span><small>${items.length}</small></button>` : `<h3>${esc(h)}</h3>`}${i === oi ? `<div class="w2-grid">${items.map(tile).join('')}</div>` : ''}</div>`).join('')}
      <p class="note" id="toolMsg" role="status" aria-live="polite"></p></div>`;
    host.dataset.library=UI.panel;
    if(t.cards){const controls=document.createElement('div');controls.innerHTML=`<label class="f">Category<select id="furnitureCategory">${t.sections.map(([name],i)=>`<option value="${i}" ${i===oi?'selected':''}>${esc(name)}</option>`).join('')}</select></label><input class="wb-library-search" type="search" id="furnitureSearch" aria-label="Search this category" placeholder="Search this category"><p class="note" id="furnitureMatch" role="status"></p>`;host.querySelector('h2').after(controls);controls.querySelector('select').onchange=e=>{UI.acc.furniture=+e.target.value;saveUI();panel();};controls.querySelector('input').oninput=e=>{const q=e.target.value.trim().toLowerCase(),buttons=$$('[data-tool]',host);let n=0;for(const b of buttons){b.hidden=!b.dataset.tool.toLowerCase().includes(q);if(!b.hidden)n++;}controls.querySelector('#furnitureMatch').textContent=n?n+' items':'No matching furniture in this category.';};}
    $$('[data-tool]', host).forEach((b) => b.onclick = (e) => { const fx = e.target.closest('[data-myfx]'); if (fx) { e.stopPropagation(); return dropMyFurn(fx.dataset.myfx); } startTool(b); });
    $$('[data-tool]', host).forEach(b => b.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('[data-myfx]') || b.dataset.impfurn) return;
      e.preventDefault();
      const x = e.clientX, y = e.clientY; let moved = false;
      b.setPointerCapture(e.pointerId);
      const move = ev => { if (Math.hypot(ev.clientX-x, ev.clientY-y)>5) moved = true; };
      const end = ev => { b.removeEventListener('pointermove', move); b.removeEventListener('pointerup', end); b.removeEventListener('pointercancel', cancel); if (!moved) return;
        const pane = activePane(), r = pane.el.getBoundingClientRect();
        if (!pane.ready || ev.clientX<r.left || ev.clientX>r.right || ev.clientY<r.top || ev.clientY>r.bottom) return;
        b.setAttribute('aria-pressed','false'); startTool(b);
        const w = pane.win, cv = w.document.getElementById('cv'), init = {clientX:ev.clientX-r.left,clientY:ev.clientY-r.top,button:0,bubbles:true,pointerId:1};
        for (const type of ['pointermove','pointerdown','pointerup']) cv.dispatchEvent(new w.PointerEvent(type, init));
        // Pointer capture retargets the generated click to the card; suppress its toggle.
        b.addEventListener('click', ev => { ev.stopImmediatePropagation(); ev.preventDefault(); }, {once:true,capture:true});
      };
      const cancel = () => { b.removeEventListener('pointermove',move); b.removeEventListener('pointerup',end); b.removeEventListener('pointercancel',cancel); };
      b.addEventListener('pointermove',move); b.addEventListener('pointerup',end); b.addEventListener('pointercancel',cancel);
    }));
    if (mine) host.insertAdjacentHTML('beforeend', '<input type="file" id="furnFile" accept=".obj,.glb,.gltf,.stl,.3dm" hidden>');
    if (host.querySelector('[data-impdxf]')) { host.insertAdjacentHTML('beforeend', '<input type="file" id="dxfFile" accept=".dxf" hidden>'); $('#dxfFile', host).onchange = (e) => { const f = e.target.files[0]; if (f) importDxf(f); e.target.value = ''; }; }
    const ff = $('#furnFile', host); if (ff) ff.onchange = (e) => { const f = e.target.files[0]; if (f) importFurn(f); e.target.value = ''; };
    $$('[data-acc]', host).forEach((b) => b.onclick = () => { UI.acc[UI.panel] = +b.dataset.acc; saveUI(); panel(); });
    toolUI(); const box = $('.w3-fit', host); if (box) fit(box, $$('[data-tool]', box), 'tools:' + UI.panel + ':' + oi);
  }
  // ---- My furniture (2026-10-25): pieces you import, kept in your account (this browser) for every project, with a picture made by Plan Studio
  // in the same light and view as the library's. One piece = one file, merged into one mesh standing on the floor, front towards −y.
  function myFurn() { const A = S.account(); return A.furniture || (A.furniture = []); }
  function dropMyFurn(id) { const x = myFurn().find((q) => q.id === id); if (!x || !confirm(`Remove ${x.name} from My furniture? Pieces already placed in projects stay.`)) return; S.account().furniture = myFurn().filter((q) => q !== x); S.save(); panel(); }
  async function importFurn(file) { const msg = $('#toolMsg', app); if (msg) msg.textContent = `Reading ${file.name}…`;
    try { if (!INST.plan.ready) throw Error('The Plan pane is still starting. Try again in a moment.');
      const r = await importModel(file, { unit: 1, up: 'auto' }), all = []; for (const c of r.components) for (let i = 0; i < c.mesh.length; i += 3) all.push(c.mesh[i] + c.g.x, c.mesh[i + 1] + c.g.y, c.mesh[i + 2] + c.g.z);
      let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < all.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], all[i + k]); mx[k] = Math.max(mx[k], all[i + k]); }
      // furniture files come in metres, centimetres or millimetres: read by the size (a piece is 0.1–8 m); a .3dm says its own units
      const big = Math.max(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]), k = /\.3dm$/i.test(file.name) ? 1 : big > 80 ? 0.001 : big > 8 ? 0.01 : 1, unit = k === 0.001 ? 'millimetres' : k === 0.01 ? 'centimetres' : 'metres';
      const mesh = all.map((v, i) => +((v - mn[i % 3]) * k).toFixed(4)), w = +((mx[0] - mn[0]) * k).toFixed(3), d = +((mx[1] - mn[1]) * k).toFixed(3), h = +((mx[2] - mn[2]) * k).toFixed(3);
      if (Math.max(w, d, h) > 12) throw Error(`That is ${Math.max(w, d, h).toFixed(1)} m across: too big for a piece of furniture. Use Project › Import model for buildings and sites.`);
      const thumb = await INST.plan.ws.thumbMesh(mesh), name = (file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'My piece').slice(0, 40);
      const x = { id: S.uid('mf'), name: name[0].toUpperCase() + name.slice(1), w, d, h, tris: Math.round(mesh.length / 9), mesh, thumb, file: file.name, unit, at: new Date().toISOString() };
      myFurn().unshift(x); S.save(); UI.acc.furniture = 0; saveUI(); panel();
      const m2 = $('#toolMsg', app); if (m2) m2.textContent = `${x.name}: ${w} × ${d} × ${h} m (read as ${unit}), ${x.tris.toLocaleString('en')} triangles. Click it, then click in the current view to place it.`; }
    catch (e) { if (msg) msg.textContent = e.message || 'This file could not be read.'; } }
  // a CAD plan (2026-11-27): read and shown in a dialog first; then the underlay and the walls go onto the plan's current level
  async function importDxf(f) { const pl = INST.plan; if (!pl || !pl.ready) { const m0 = $('#toolMsg', app); if (m0) m0.textContent = 'The 2D plan is still starting. Try again in a moment.'; return; }
    const say = (t) => { const m = $('#toolMsg', app); if (m) m.textContent = t; try { toast(t); } catch (e) { } };
    try { const { openDxfImport } = await import('../dxf-import-ui.js?v=dxf-20261127-1'); await openDxfImport(f, pl.ws, say); } catch (e) { say('The DXF could not be read: ' + (e.message || e)); } }
  window.__wsImportDxf = importDxf;   // the drop on the Workspace hands a .dxf here
  function startTool(b) {
    const pane = activePane(), w = pane.ready ? pane.ws : null, msg = $('#toolMsg', app), n = b.dataset.tool; if (!w) { if (msg) msg.textContent = 'The view is still starting. Try again in a moment.'; return; }
    const st = w.state(), on = b.getAttribute('aria-pressed') === 'true';
    if (on) { w.tool({ tool: 'select' }); toolUI(); return; }   // a second click puts the tool down
    if (b.dataset.impfurn) { $('#furnFile', app).click(); return; }
    if (b.dataset.impdxf) { $('#dxfFile', app).click(); return; }
    if (b.dataset.myfurn) { const x = myFurn().find((q) => q.id === b.dataset.myfurn); if (!x) return;
      M().meshes = M().meshes || {}; if (!M().meshes[x.id]) { M().meshes[x.id] = x.mesh; for (const I2 of ready()) if (I2.ws.importMeshes) I2.ws.importMeshes(M().meshes); }   // the project keeps the mesh once; every piece placed shares it
      w.placeImport({ ref: x.id, name: x.name, w: x.w, d: x.d, h: x.h, tris: x.tris, layer: 'Furniture' }); pane.el.focus(); try { pane.win.document.getElementById('cv').focus({ preventScroll: true }); } catch (e) { }
      if (msg) msg.textContent = `Click in the current view to place the ${x.name}; R turns it, Esc stops.`; toolUI(); return; }
    let spec = b.dataset.furn ? { furn: b.dataset.furn } : TMAP[n] || null;
    if (!spec && UI.panel === 'light') { const k = (LIGHTS || []).find(([, nm]) => nm === n); spec = k ? { light: k[0] } : null; }
    if (!spec) return; void st;

    for (const other of ready()) if (other !== pane && other !== INST.props) other.ws.tool(spec);
    const okk = w.tool(spec); pane.el.focus(); try { pane.win.document.getElementById('cv').focus({ preventScroll: true }); } catch (e) { }
    if (msg) msg.textContent = !okk ? 'This tool could not start: see the message in the current view pane.' : spec.furn ? `Click in the current view to place the ${n}. Esc to stop.` : ON_WALL.has(spec.tool) ? `Click on a wall in the current view to place the ${n.toLowerCase()}. It cuts its own opening and moves with the wall.` : spec.stair ? `Click in the current view to place the ${n.toLowerCase()}.` : spec.light ? `Click in the current view to place the ${n.toLowerCase()}.` : `${n}: draw in the current view. ${spec.tool === 'wall' ? 'Click corner to corner, double-click to finish.' : ['room','floor','void','massrect'].includes(spec.tool) ? 'Drag a rectangle.' : spec.tool === 'arc' ? 'Click the start, the end, then the bend.' : 'Click the points, double-click to finish.'}`;
    toolUI();
  }
  function toolUI() {   // which tile is on: the active Plan Studio view's tool
    $('#addLevel', app).disabled = !activePane().ready;
    const pane = activePane(), w = pane.ready ? pane.ws : null; if (!w) return; const st = w.state();
    const waterHint = $('#siteWaterHint', app);
    if (waterHint) { const name = {lsplant:'Planting',lswater:'Water',lspave:'Paving',lswrect:'Water rectangle',lswcirc:'Water circle',lswell:'Water ellipse',lswfree:'Water freehand'}[st.tool], how = {lswrect:'Drag corner to corner',lswcirc:'Click the centre, drag the radius',lswell:'Drag the long axis, then click the short one',lswfree:'Press and draw, release to close'}[st.tool]; waterHint.hidden = !name; if(name)waterHint.textContent = name + ' · ' + (how || 'Trace boundary · Enter to finish') + ' · Esc to cancel'; }
    $$('#panelBody [data-tool]', app).forEach((b) => { const n = b.dataset.tool, s = b.dataset.furn ? { furn: b.dataset.furn } : TMAP[n]; let on = false;
      if (b.dataset.myfurn) on = st.impPend === b.dataset.myfurn; else if (b.dataset.furn) on = (st.tool === 'place' || st.tool === 'fence') && st.pick === b.dataset.furn; else if (s?.stair) on = st.tool === 'place' && st.pick === s.stair; else if (s?.tool) on = st.tool === s.tool && (!s.opm || st.opm == null || st.opm === s.opm); else if (UI.panel === 'light') { const k = (LIGHTS || []).find(([, nm]) => nm === n); on = !!k && st.light === k[0]; }
      b.setAttribute('aria-pressed', String(on)); });
  }
  const toolT = setInterval(() => { if (!document.hidden) toolUI(); }, 500);
  $('#pDone', app).onclick = () => { showParams = false; rail(); panel(); };
  function projectPanel(host) {
    host.innerHTML = `<div class="pane w3-accp${UI.pacc === 'project' ? ' on' : ''}"><h2><button type="button" class="w3-acc" data-pacc="project" aria-expanded="${UI.pacc === 'project'}"><span>${UI.pacc === 'project' ? '▾' : '▸'} Project</span></button></h2><div class="w3-accb">
      <select class="inp" id="proj" aria-label="Project">${S.projects().map((x) => `<option value="${x.id}" ${x.id === p.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
      <p class="note">Site: ${esc(S.siteOf(p)?.label || '—')}${S.siteOf(p)?.sample ? ' (sample)' : ''} · north ${S.siteOf(p)?.north ?? 0}° · ${p.siteLinked === false ? 'this project\'s own site' : '<a href="#/account">from Account</a>'}</p><p class="note">${p.sample ? 'Sample project. Edits are kept in this browser.' : 'Stored in this browser.'}</p>
      <p class="note">Plan and Perspective show the one model (Plan Studio’s): walls, masses, the site and imported meshes. Edit here, then run simulations on a saved version.</p></div></div>
    <div class="pane w3-accp${UI.pacc === 'import' ? ' on' : ''}"><h2><button type="button" class="w3-acc" data-pacc="import" aria-expanded="${UI.pacc === 'import'}"><span>${UI.pacc === 'import' ? '▾' : '▸'} Import model</span></button></h2><div class="w3-accb">
      <select id="importMode" hidden><option value="add" selected>Add to current project</option></select><div class="drop" id="drop"><button class="btn sm" id="pick">Choose model to import</button><div style="margin-top:6px">or drop a file here · read locally</div></div>
      <input type="file" id="file" accept=".obj,.stl,.glb,.gltf,.3dm" hidden>
      <input type="file" id="newModelFile" accept=".obj,.stl,.glb,.gltf,.3dm" hidden><p class="note" id="importDestinationNote">The model opens in a preview first; Confirm import adds it to this project, Cancel leaves the project as it is.</p><p class="note">Maximum file size: ${IMPORT_LIMITS.mib} MiB. Maximum geometry: ${IMPORT_LIMITS.tris.toLocaleString('en-CA')} triangles. OBJ, STL, GLB, glTF and Rhino 3DM are supported.</p><p><a href="examples/building-metres.obj" download="SimuSite-example-10x8x6m.obj">Download example building · 10 × 8 × 6 m · Z up</a></p>
      <div class="grid g2"><label class="f">Units<select id="unit"><option value="auto">Read file metadata / review scale</option><option value="1">Metres</option><option value="0.001">Millimetres</option><option value="0.01">Centimetres</option><option value="0.3048">Feet</option></select></label>
        <label class="f">Up axis<select id="up"><option value="auto">File default</option><option value="z">Z up</option><option value="y">Y up</option></select></label></div>
      <p class="msg note" id="impMsg" role="status" aria-live="polite"></p><button type="button" class="btn sm" id="retryImport" hidden>Retry last import</button>
      ${M().importAudit?`<p class="note">Last import: ${esc(M().importAudit.source||'Model')} · ${M().importAudit.meshObjects??M().studio.imports.length} surface object${(M().importAudit.meshObjects??M().studio.imports.length)===1?'':'s'} · ${Number(M().importAudit.triangles).toLocaleString('en-CA')} triangles · converted to metres.${M().importAudit.definitionObjects?' Unplaced block definitions are excluded.':''}${M().importAudit.simplified?` <b>Simplified at import</b> from ${Number(M().importAudit.simplified.from).toLocaleString('en-CA')} triangles; the surface moved ${M().importAudit.simplified.maxChangeM<0.001?'under 1 mm':(M().importAudit.simplified.maxChangeM*100).toFixed(1)+' cm'} at most.`:''}</p>`:''}
      <p class="note">Meshes named like walls go to Walls, furniture to Furniture, windows to Glazing, slabs to Structure, roofs to Roof; the rest to Imported. Imported meshes become part of the model: an outline in Plan, the mesh in Perspective; drag one to move it.</p></div></div>
    <div class="pane w3-accp${UI.pacc === 'site' ? ' on' : ''}"><h2><button type="button" class="w3-acc" data-pacc="site" aria-expanded="${UI.pacc === 'site'}"><span>${UI.pacc === 'site' ? '▾' : '▸'} Site</span></button></h2><div class="w3-accb">
      <p class="note">${M().studio?.site ? `${esc((M().studio.site.origin.label || "").split(",")[0] || "Site")}: ${M().studio.site.buildings.filter((b) => !b.excluded).length} buildings, ${(M().studio.site.roads || []).length} roads${M().studio.site.terrain ? `, ground ${M().studio.site.terrain.relief} m` : ""} · ${esc(M().studio.site.sources?.[0]?.attribution || "")}` : "No site yet."}</p><a class="btn sm" id="siteBtn" href="#/new-site?project=${p.id}">${M().studio?.site ? "Choose another site on the map" : "Choose the site on the map"}</a>
      <p class="note">The surroundings are on the Site layer, locked; the eye in Layers shows or hides them. Unlock it to change a building’s height, leave one out or draw a missing neighbour (Massing › Neighbour building). Masses go on the Masses layer.</p>
      <p class="note">Terrain source: ${esc(M().studio?.site?.terrain?.provider || "No elevation grid")}</p><button type="button" class="btn sm" id="usgsTerrain">Load USGS 3DEP elevation</button><p class="note">Uses this project’s location. Buildings and roads stay in place.</p><p class="note" id="siteMsg" role="status" aria-live="polite"></p></div></div>
    <div class="pane w3-accp${UI.pacc === 'export' ? ' on' : ''}"><h2><button type="button" class="w3-acc" data-pacc="export" aria-expanded="${UI.pacc === 'export'}"><span>${UI.pacc === 'export' ? '▾' : '▸'} Export</span></button></h2><div class="w3-accb">
      <h3 class="w2-exh">Simulation pictures and report</h3><p class="note">Choose the simulations, see the time each one takes, generate their pictures, then the report (PDF), slides or pictures.</p><button type="button" class="btn sm primary" id="openExportList">Open the export list</button>
      <h3 class="w2-exh">Model</h3><div class="w2-exp">${FORMATS.map(([k, n, d]) => `<button type="button" class="btn sm" data-exp="${k}" title="${esc(d)}">${esc(n)}</button>`).join('')}</div>
      <p class="note">Exports what is visible, in metres; hidden layers are left out. SketchUp's own .skp can only be written by SketchUp, so use the .dae, which SketchUp opens directly.</p>
      <p class="note" id="expMsg" role="status" aria-live="polite"></p></div></div>`;
    $$('[data-pacc]', host).forEach((b) => b.onclick = () => { UI.pacc = b.dataset.pacc; saveUI(); panel(); });
    $('#usgsTerrain',host).onclick=async()=>{
      const button=$('#usgsTerrain',host),message=$('#siteMsg',host),draft=M(),before=JSON.stringify(draft.studio.site||null),location=S.siteOf(p);
      if(!Number.isFinite(location?.lat)||!Number.isFinite(location?.lon)||location.sample){message.textContent='Choose a real project location before loading elevation.';return;}
      button.disabled=true;message.textContent='Reading USGS elevation…';
      try{const [{sitec},{fetchUSGSTerrain,USGS_3DEP}]=await Promise.all([import('../studio-bridge.js'),import('../usgs-terrain.js')]),SC=await sitec();
        const old=draft.studio.site,origin=old?.origin||{lat:location.lat,lon:location.lon,label:location.label};
        const site=S.clone(old||SC.newSite(origin,{kind:'radius',r:150}));
        const terrain=await fetchUSGSTerrain(SC.frame(origin),site.boundary?.r||150);
        if(dead||M()!==draft||JSON.stringify(draft.studio.site||null)!==before)return;
        if(site.features3d?.length&&!confirm('Replace this reconstructed terrain with USGS elevation? The case’s decorative waterfall and woodland geometry will be removed from this draft. Saved versions stay unchanged.'))return;
        site.terrain=terrain;delete site.features3d;SC.addSource(site,{provider:terrain.provider,attribution:'USGS National Map 3DEP',url:USGS_3DEP,at:new Date().toISOString()});
        draft.studio.site=site;loadAll();persist();panel();toast('USGS elevation loaded. Save a new version to keep this terrain with the model.');
      }catch(error){message.textContent=error.message||'USGS elevation is unavailable. Existing terrain was kept.';}finally{button.disabled=false;}
    };
    $('#proj', host).onchange = (e) => { location.hash = '#/workspace/' + e.target.value; };
    $('#openExportList', host)?.addEventListener('click', (e) => { e.stopPropagation(); const b = app.querySelector('.sp-xlb'); if (b) setTimeout(() => b.click(), 0); });   // the export list (Generate pictures) lives under Add simulation
    $$('[data-exp]', host).forEach((b) => b.onclick = async () => {
      const k = b.dataset.exp, f = FORMATS.find((x) => x[0] === k), msg = $('#expMsg', host), base = p.name.replace(/\W+/g, '-').replace(/^-|-$/g, '');
      const save = (href, name) => { const a = document.createElement('a'); a.href = href; a.download = name; document.body.appendChild(a); a.click(); a.remove(); };
      if (k === 'png') { const w = INST.persp.ready && INST.persp.win; if (!w || !w.S3 || !w.S3.png) { msg.textContent = 'The Perspective view is still opening; try again in a moment.'; return; } save(w.S3.png(), `${base}.png`); msg.textContent = 'Saved the Perspective view as PNG.'; return; }
      msg.textContent = `Writing ${f[1]}…`; b.disabled = true;
      try { const blob = await makeExport(k, renderModel(), p.name), url = URL.createObjectURL(blob); save(url, `${base}.${k}`); setTimeout(() => URL.revokeObjectURL(url), 4000);
        msg.textContent = `Saved ${base}.${k} (${(blob.size / 1024).toFixed(0)} KB).`; }
      catch (e) { msg.textContent = e.message || 'The file could not be written.'; } finally { b.disabled = false; }
    });
    for(const note of host.querySelectorAll('.note'))note.title=note.textContent;
    const mode=$('#importMode',host),pickButton=$('#pick',host),retry=$('#retryImport',host);
    const report=(message,error=false)=>{importState.message=message;importState.error=error;const msg=$('#impMsg',app);if(msg){msg.textContent=message;msg.title=message;msg.setAttribute('role',error?'alert':'status');}const retry=$('#retryImport',app);if(retry)retry.hidden=!error||!importState.file;};
    const modeUI=()=>{const add=mode.value==='add';pickButton.textContent=importState.busy?'Importing…':'Choose model to import';pickButton.disabled=importState.busy;pickButton.setAttribute('aria-busy',String(importState.busy));mode.disabled=importState.busy;for(const el of [$('#unit',host),$('#up',host)])if(el)el.disabled=importState.busy;void add;};
    mode.value=importState.asNew?'new':'add';mode.onchange=()=>{importState.asNew=mode.value==='new';modeUI();};report(importState.message,importState.error);modeUI();
    // a large model (2026-11-18): reading shows its progress with Cancel; a model over the browser's limits is explained in a dialog
    const impProgress=(name,cancel)=>{const el=document.createElement('div');el.className='w2-impprog';el.setAttribute('role','status');el.style.cssText='position:fixed;left:50%;bottom:96px;transform:translateX(-50%);z-index:60;background:#fff;border:1px solid #d9dde3;border-radius:10px;box-shadow:0 6px 24px rgba(0,0,0,.12);padding:12px 14px;display:flex;gap:12px;align-items:center;font:13px/1.3 inherit;width:min(380px,calc(100vw - 32px));box-sizing:border-box';   /* (2026-12-05) a fixed width: the box is centred, so a growing percentage moved the Cancel button under the pointer */
      el.innerHTML=`<div style="flex:1;min-width:0"><b style="display:block;margin-bottom:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Reading ${esc(name)}</b><div style="height:6px;background:#eef0f3;border-radius:3px;overflow:hidden"><i data-bar style="display:block;height:100%;width:0;background:#2f6fd8;transition:width .15s"></i></div><span data-pct style="display:block;margin-top:4px;color:#666;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Starting…</span></div><button type="button" class="btn sm" data-cancel>Cancel</button>`;
      el.querySelector('[data-cancel]').onclick=()=>{cancel();el.remove();};let shown=false;const t=setTimeout(()=>{shown=true;document.body.appendChild(el);},250);   // a small file never shows it
      return{set(x){el.querySelector('[data-bar]').style.width=Math.round(x*100)+'%';el.querySelector('[data-pct]').textContent=Math.floor(x*100)+'% read'+(x>=1?' · preparing the preview…':'');},done(){clearTimeout(t);if(shown)el.remove();}};};
    const impTooBig=(name,err)=>{const b=err.tooBig,bg=document.createElement('div');bg.className='w2-impbig';bg.style.cssText='position:fixed;inset:0;z-index:70;background:rgba(20,24,30,.35);display:flex;align-items:center;justify-content:center';
      const what=b.kind==='mib'?`${b.mib.toLocaleString('en-CA')} MiB (limit ${b.limit} MiB)`:`${b.tris.toLocaleString('en-CA')} triangles (limit ${b.limit.toLocaleString('en-CA')})`;
      bg.innerHTML=`<div role="alertdialog" aria-labelledby="impBigT" style="background:#fff;border-radius:12px;max-width:460px;padding:20px 22px;box-shadow:0 12px 40px rgba(0,0,0,.2);font:14px/1.45 inherit"><h3 id="impBigT" style="margin:0 0 8px;font-size:17px">This model is too large to open here</h3><p style="margin:0 0 10px"><b>${esc(name)}</b>: ${what}. Nothing was imported; the project is unchanged.</p><p style="margin:0 0 6px">To make it fit:</p><ul style="margin:0 0 14px;padding-left:18px"><li>Export only the layers or parts you need for this study (hide the rest before exporting).</li><li>Reduce the mesh before export: Rhino <i>Mesh › Reduce Mesh</i>, or a coarser mesh setting in SketchUp or Revit.</li><li>Leave out detailed furniture, plants and vehicles; the studies use walls, floors and masses.</li><li>For a big file, GLB is usually smaller than OBJ.</li></ul><div style="text-align:right"><button type="button" class="btn sm" data-ok>OK</button></div></div>`;
      const close=()=>bg.remove();bg.onclick=(e)=>{if(e.target===bg)close();};bg.querySelector('[data-ok]').onclick=close;document.body.appendChild(bg);bg.querySelector('[data-ok]').focus();};
    const doImport=async(f,asNew=false)=>{   // into the current project, after the full-screen preview (2026-10-31)
      if(importState.busy){toast('An import is already in progress. Please wait for its status.');return;}
      importState.file=f;importState.asNew=asNew;importState.busy=true;importState.error=false;report('Reading '+f.name+'…');modeUI();retry.disabled=true;
      const ac=new AbortController(),prog=impProgress(f.name,()=>ac.abort());
      try{let initial;try{initial=await importModel(f,{unit:$('#unit',host)?.value||'auto',up:$('#up',host)?.value||'auto',signal:ac.signal,onProgress:(x)=>{prog.set(x);report('Reading '+f.name+'… '+Math.floor(x*100)+'%');}});}finally{prog.done();}if(dead)return;report('Preview the model, then confirm or cancel the import.');const r=await previewImport(initial,{name:f.name,destination:'Into this project: '+p.name}),by={};if(!r){report('Import cancelled. The existing model is unchanged.');return;}if(dead)return;
        report('Preparing '+r.components.length+' imported component'+(r.components.length===1?'':'s')+'…');
        if (!asNew&&!INST.plan.ready) throw Error('Wait a moment for the Plan pane to open, then import again.');
        const list = r.components.map(({ srcLayer, ...c }) => ({ id: S.uid('c'), ...classify(c),...(srcLayer?{layer:srcLayer}:{}), src: f.name }));
        if(asNew){const layers=[...new Set(list.map(c=>c.layer))].map(name=>({name,color:LAYER_COLORS[name]||'#cfcac0',visible:true,locked:false})),next=S.createProject(f.name.replace(/\.[^.]+$/,''),{units:'m',layers,components:list,...(r.audit?{importAudit:{...r.audit,triangles:r.triangles,fileName:f.name}}:{})});setCurrent(next);location.hash='#/workspace/'+next.id;return;}
        M().meshes = M().meshes || {};for (const c of list) { by[c.layer] = (by[c.layer] || 0) + 1; M().meshes[c.id] = c.mesh; open.add(c.layer); if (!M().layers.find((l) => l.name === c.layer)) M().layers.push({ name: c.layer, color: LAYER_COLORS[c.layer] || '#cfcac0', visible: true, locked: false }); }
        for (const I2 of ready()) if (I2.ws.importMeshes) I2.ws.importMeshes(M().meshes);
        // a first import into a project with a plot goes onto the plot (2026-12-07): its footprint centred on the plot's middle, as
        // Revit links a first model "centre to centre"; a project's origin is the middle of the study area, so a model at its own origin
        // could stand in the neighbours. Later imports are left where the preview puts them (as before: each file with its lowest corner at
        // the origin), so a second file is not stacked onto the first; place it with the Move panel.
        let placeNote = ''; const pc = !(M().studio?.imports || []).length && INST.plan.ws.plotCentre?.();
        if (pc && list.length) { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const c of list) { x0 = Math.min(x0, c.g.x); x1 = Math.max(x1, c.g.x + c.g.w); y0 = Math.min(y0, c.g.y); y1 = Math.max(y1, c.g.y + c.g.d); }
          const dx = pc[0] - (x0 + x1) / 2, dy = pc[1] - (y0 + y1) / 2; if (Number.isFinite(dx + dy) && Math.hypot(dx, dy) > 0.05) { for (const c of list) c.g = { ...c.g, x: +(c.g.x + dx).toFixed(3), y: +(c.g.y + dy).toFixed(3) }; placeNote = ` Placed on your plot: centred on it (moved ${Math.hypot(dx, dy).toFixed(1)} m); move it with the Move panel, or Undo.`; } }
        INST.plan.ws.addImports(list.map(({ mesh, ...c }) => ({ ...c, tris: Math.round(mesh.length / 9) })));   // Plan Studio keeps it; the sync brings it to the other panes and the project
        // the floors found in the model become the project's levels (2026-11-17)
        let lvNote='';if(r.levels?.floors?.length){const res=INST.plan.ws.applyLevels?.(r.levels.floors,f.name);if(res)lvNote=` Floors: ${r.levels.floors.length} found; ${res.replaced?'they are now the project’s levels':res.added?res.added+' added to the project’s levels (none removed)':'the project already has levels at these heights'}${r.levels.offset?`; the model moved ${r.levels.offset>0?'up':'down'} ${Math.abs(r.levels.offset).toFixed(2)} m so its ground floor is at 0`:''}.`;}
        if(r.audit)p.draft.importAudit={...r.audit,triangles:r.triangles,fileName:f.name};
        UI.open = [...open]; saveUI(); persist(); refresh(true);
        for (const I2 of ready()) I2.ws.whole?.(true); menus(); setTimeout(() => { if (!dead) $('#fit', app)?.click(); }, 700);   // an imported model opens whole (2026-12-02): every level with its roofs, not cut at the ground floor, framed in the view
        report(`${f.name}: ${r.components.length} component${r.components.length > 1 ? 's' : ''}, ${r.triangles.toLocaleString('en-CA')} triangles. ${Object.entries(by).map(([l, n]) => `${n} on ${l}`).join(', ')}.${lvNote}${placeNote}${S.persistent() ? '' : ' Browser storage is unavailable; save will not persist.'}`); }
      catch(error){if(error.name==='AbortError'){report('Import cancelled. The existing model is unchanged.');return;}if(error.tooBig){report(error.message,true);impTooBig(f.name,error);return;}const message='Import did not finish: '+(error.message||'Unknown reader error')+' Retry the import or choose the file again.';report(message,true);toast(message);}
      finally{importState.busy=false;retry.disabled=false;if(!dead){const pick=$('#pick',app),mode=$('#importMode',app),again=$('#retryImport',app);if(pick){pick.disabled=false;pick.setAttribute('aria-busy','false');pick.textContent='Choose model to import';}for(const el of [mode,$('#unit',app),$('#up',app),again])if(el)el.disabled=false;}}
    };
    retry.onclick=()=>{if(importState.file)doImport(importState.file,importState.asNew);};
    pickButton.onclick=()=>{report('Choose a model file: it opens in a preview before it joins '+p.name+'.');$('#file',host).click();};
    $('#newModelFile',host).onchange=e=>{const file=e.target.files[0];if(file)doImport(file);e.target.value='';};
    $('#file',host).onchange=e=>{const file=e.target.files[0];if(file)doImport(file);else report('No file selected. The current model is unchanged.');e.target.value='';};
    for(const input of [$('#file',host),$('#newModelFile',host)])input.addEventListener('cancel',()=>report('No file selected. The current model is unchanged.'));
    const drop = $('#drop', host);
    ['dragenter', 'dragover'].forEach((n) => drop.addEventListener(n, (e) => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach((n) => drop.addEventListener(n, (e) => { e.preventDefault(); drop.classList.remove('over'); if (n === 'drop' && e.dataTransfer.files[0]) doImport(e.dataTransfer.files[0]); }));
  }
  const ch = () => { persist(); drawShaded(false); layers(); selPane(); };
  // Plan Studio objects are deleted / duplicated by Plan Studio (so undo, wall openings and the other panes follow); the rest here
  const psDel = (ids) => { const w = INST.plan.ready ? INST.plan.ws : null;if(!w)return;const items=ids.map(psSel).filter(s=>s&&!['room','roof','stair','misc'].includes(s.k));if(w.delMany)w.delMany(items);else for(const s of items)w.del(s); };
  function delIds(ids) { const ps = ids.filter((id) => PS.test(id)), nat = new Set(ids.filter((id) => !PS.test(id))); setSel([], { params: false });   // the selection cleared first, while the views are current: no second rebuild of the 3D for it (2026-11-18)
    const go = () => { if (dead) return; if (nat.size) { M().components = M().components.filter((x) => !nat.has(x.id)); persist(); drawShaded(false); } psDel(ps); setSel([]); };
    // in 3D the deleted objects disappear at once (the frame is drawn first); the model and every view follow straight after
    const pane = INST.persp; if (UI.view === 'persp' && pane.ready && pane.ws.hideNow && ps.length && pane.ws.hideNow(ps.map(psSel).filter(Boolean)) > 0) { DELQ++; requestAnimationFrame(() => setTimeout(() => { DELQ--; go(); }, 0)); return; }
    go(); }
  let DELQ = 0;
  // several selected: what they share, move them to a layer, delete them
  function multi(host) {
    const list = UI.sels.map(comp).filter(Boolean), byL = {}; for (const c of list) byL[c.layer] = (byL[c.layer] || 0) + 1;
    const nat = list.filter((c) => !PS.test(c.id));
    host.innerHTML = `<div class="pane"><h2>${list.length} selected <button class="btn sm" id="pBack">Done</button></h2>
      <p class="note">${Object.entries(byL).map(([l, n]) => `${n} on ${esc(l)}`).join(' · ')}</p>
      <div class="w2-mlist">${list.map((c) => `<button type="button" data-one="${c.id}" title="Edit only this one">${esc(c.name)}<small>${esc(c.layer)}</small></button>`).join('')}</div>
      ${nat.length ? `<label class="f">Move ${nat.length < list.length ? `the ${nat.length} imported` : 'all'} to layer<select id="mLayer"><option value="">Choose…</option>${M().layers.filter((l) => !l.locked).map((l) => `<option>${esc(l.name)}</option>`).join('')}</select></label>` : '<p class="note">Plan Studio objects keep their layers (walls on Walls, doors and windows on Glazing…).</p>'}
      <button class="btn danger" id="mDel">Delete</button></div>`;
    $('#pBack', host).onclick = () => { showParams = false; rail(); panel(); };
    $$('[data-one]', host).forEach((b) => b.onclick = () => setSel([b.dataset.one]));
    $('#mLayer', host)?.addEventListener('change', (e) => { if (!e.target.value) return; for (const c of nat) c.layer = e.target.value; openOnly(e.target.value); ch(); setTimeout(panel, 0); });
    $('#mDel', host).onclick = () => { if (!confirm(`Delete ${list.length} components?`)) return; delIds(list.map((c) => c.id)); };
  }
  // parameters of an imported mesh or a site component: the fields it has in the project data
  function params(host, c) {
    const isMesh = !!c.mesh, num = (k, label) => `<label class="f">${label}<input type="number" step="0.05" data-g="${k}" value="${c.g[k]}" ${isMesh && 'wdh'.includes(k) ? 'disabled title="Imported meshes keep their size"' : ''}></label>`;
    host.innerHTML = `<div class="pane"><h2>Parameters <button class="btn sm" id="pBack">Done</button></h2>
      <label class="f">Name<input id="pName" value="${esc(c.name)}"></label>
      <div class="grid g2"><label class="f">Layer<select id="pLayer">${M().layers.map((l) => `<option ${l.name === c.layer ? 'selected' : ''} ${l.locked && l.name !== c.layer ? 'disabled' : ''}>${esc(l.name)}</option>`).join('')}</select></label>
        <label class="f">Type<select id="pType">${TYPES.map((t) => `<option ${t === c.type ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
      <label class="f">Material<select id="pMat">${MATS.map((m) => `<option ${m === c.mat ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
      <span class="note">Position (m)</span><div class="dims">${num('x', 'x')}${num('y', 'y')}${num('z', 'z')}</div>
      <span class="note">Size (m)</span><div class="dims">${num('w', 'Width')}${num('d', 'Depth')}${num('h', 'Height')}</div>
      <p class="note">${c.mesh ? 'Imported mesh: position can change, size stays as imported.' : 'A component kept from the earlier Workspace: it is listed and exported; Plan and Perspective draw Plan Studio’s model.'}</p>${analysisProps(c)}</div>`;
    $('#pBack', host).onclick = () => { showParams = false; rail(); panel(); };
    $('#pName', host).onchange = (e) => { c.name = e.target.value.trim() || c.name; ch(); };
    $('#pLayer', host).onchange = (e) => { c.layer = e.target.value; open.add(c.layer); ch(); };
    $('#pType', host).onchange = (e) => { c.type = e.target.value; ch(); };
    $('#pMat', host).onchange = (e) => { c.mat = e.target.value; ch(); };
    $$('[data-g]', host).forEach((i) => i.onchange = () => { const v = parseFloat(i.value); if (!Number.isFinite(v) || ('wdh'.includes(i.dataset.g) && v <= 0)) { i.value = c.g[i.dataset.g]; return; } c.g[i.dataset.g] = v; ch(); });
    bindAnalysisProps(host, c);
  }
  // analysis properties: one record per object and property, shared with the project page (parameters.js, scope plan-object)
  function bindAnalysisProps(host, c) {
    $$('[data-ap]', host).forEach((i) => i.onchange = () => { const path = i.dataset.ap, def = P.DEFS[path], raw = i.value.trim(), msg = $('#apMsg', host);
      try { if (raw === '') { S.restoreProjectDefault(p, { path, scope: 'plan-object', target: c.id }); msg.textContent = 'Removed; the default chain applies.'; return; } const r = S.setProjectParameter(p, { path, target: c.id }, { scope: 'plan-object', target: c.id, value: def.type === 'number' ? Number(raw) : raw, valueOrigin: 'workbench-input', acquisition: 'manual-entry' }); msg.textContent = `${path} = ${r.value} ${r.unit} · ${r.label}`; }
      catch (er) { msg.textContent = er.message; i.value = ''; } });
  }
  // Separate optical, thermal, acoustic, structural and lighting fields (a render colour or texture is none of these).
  function analysisProps(c) {
    const kinds = { window: ['object.optical.visibleTransmittance', 'object.thermal.uValue', 'object.thermal.shgc'], wall: ['object.optical.reflectance', 'object.thermal.uValue', 'object.acoustic.absorption500', 'object.structure.section', 'object.structure.materialGrade'], slab: ['object.optical.reflectance', 'object.thermal.uValue', 'object.structure.section', 'object.structure.materialGrade'], roof: ['object.optical.reflectance', 'object.thermal.uValue'], furniture: ['object.optical.reflectance', 'object.acoustic.absorption500'], room: ['program.use'], light: ['object.lighting.watts'] };
    const list = [...(kinds[c.type] || (/light|lamp/i.test(c.name || '') ? kinds.light : [])), 'object.analysis.include'];
    return `<details class="w2-ap" style="margin-top:10px"><summary>Analysis properties</summary><p class="note">Saved once for this object and used wherever a study reads it. Empty = default chain. Visibility in the viewport is separate from “include in analysis”.</p>${list.map((path) => { const d = P.DEFS[path], r = P.resolve(p, { path, target: c.id }), own = r.status === 'ok' && r.scope === 'plan-object'; return `<label class="f">${esc(path.replace(/^object\./, ''))} <small>${esc(d.unit)}</small>${d.values ? `<select data-ap="${path}"><option value="">${own ? 'default' : 'default' + (r.status === 'ok' ? ' (' + esc(r.value) + ')' : '')}</option>${d.values.map((v) => `<option ${own && r.value === v ? 'selected' : ''}>${v}</option>`).join('')}</select>` : `<input data-ap="${path}" ${d.type === 'number' ? `type="number" step="any" min="${d.min}" max="${d.max}"` : ''} value="${own ? esc(r.value) : ''}" placeholder="${r.status === 'ok' ? esc(r.value) + ' · ' + esc(r.label) : 'not set'}">`}</label>`; }).join('')}<p class="note" id="apMsg" role="status"></p></details>`;
  }

  // ---- right: layers (Rhino-style rows), selection, versions, next
  function layers() {
    const siteLayer = M().layers.find(l => l.name === 'Site');
    $('#editSite', app).textContent = siteLayer?.locked === false ? 'Finish site editing' : 'Edit site';
    siteBanner(siteLayer?.locked === false);
    const host = $('#layers', app), comps = M().components;
    for (const c of comps) if (!M().layers.find((l) => l.name === c.layer)) M().layers.push({ name: c.layer, color: LAYER_COLORS[c.layer] || '#ccc', visible: true, locked: false });
    const hid = (c) => { const s = psSel(c.id); return !!s && HIDDEN.has(s.id); };
    host.innerHTML = M().layers.map((l, i) => { const list = comps.filter((c) => c.layer === l.name), o = open.has(l.name), nh = list.filter(hid).length; return `<div class="w2-layer ${l.visible ? '' : 'off'} ${l.locked ? 'locked' : ''}">
      <div class="w2-lrow"><span class="sw" style="background:${l.color}"></span><button class="nm" data-open="${i}" aria-expanded="${o}">${o ? '▾' : '▸'} ${esc(l.name)}${nh ? ` <small class="w3-hidn">${nh} hidden</small>` : ''}</button><span class="cnt">${list.length}</span>
      ${(() => { const m = LM.materialOf(l); return `<button type="button" class="w3-lmat${m ? '' : ' none'}" data-lmat="${i}" title="${m ? esc(m.name) + ': open its properties' : 'Choose a material for ' + esc(l.name)}" aria-label="Material for ${esc(l.name)}: ${m ? esc(m.name) : 'not set'}"><i style="background:${m ? m.color : 'transparent'}"></i><span>${m ? esc(m.name.split(',')[0]) : 'Set'}</span></button>`; })()}
      <button class="ic" data-vis="${i}" title="${l.visible ? 'Hide' : 'Show'} ${esc(l.name)}" aria-label="${l.visible ? 'Hide' : 'Show'} ${esc(l.name)}" aria-pressed="${!l.visible}">${l.visible ? EYE_ON : EYE_OFF}</button>
      <button class="ic" data-lock="${i}" title="${l.locked ? 'Unlock' : 'Lock'} ${esc(l.name)}" aria-label="${l.locked ? 'Unlock' : 'Lock'} ${esc(l.name)}" aria-pressed="${l.locked}">${l.locked ? LOCK_ON : LOCK_OFF}</button>${!Object.hasOwn(LAYER_COLORS,l.name)?`<button type="button" class="ic" data-remove-layer="${i}" ${list.length||l.locked?'disabled':''} title="${list.length?'Move or delete the layer’s objects first':l.locked?'Unlock this layer first':'Remove empty layer'}" aria-label="Remove empty layer ${esc(l.name)}">×</button>`:''}</div>
      ${o ? `<div class="comps">${(() => { const m = LM.materialOf(l); return `<details class="w3-matbox" ${UI.matOpen === l.name ? 'open' : ''} data-mat-layer="${i}"><summary><i style="background:${m ? m.color : 'transparent'}"></i>Material & properties <small>${m ? esc(m.name) : 'not set'}</small></summary>
          <label class="w3-mf"><span>Material</span><select data-layer-mat="${i}" aria-label="Material for ${esc(l.name)}"><option value="">Not set</option>${LM.groups().map(([g, list]) => `<optgroup label="${esc(g)}">${list.map((x) => `<option value="${x.id}" ${l.material === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</optgroup>`).join('')}</select></label>
          ${m ? LM.FIELDS.filter(([k]) => k !== 'vt' || m.vt != null || (l.props || {}).vt != null).map(([k, label, type, unit, use]) => `<label class="w3-mf" title="${esc(use)}"><span>${esc(label)}${unit ? ` <small>${esc(unit)}</small>` : ''}</span><input data-mat-prop="${k}" data-mat-i="${i}" type="${type}" ${type === 'number' ? 'step="any"' : ''} value="${esc(m[k] ?? '')}" placeholder="—"></label>`).join('') + '<p class="note">A preset fills these; change any value. Colour is used by the 3D view and rendering; the structural material goes to the structure study. The other values are kept with the model; studies use their own settings for now.</p>' : '<p class="note">Choose a material to see and set its properties.</p>'}</details>`; })()}<button type="button" class="btn sm" data-layer-structure="${i}" style="white-space:normal;text-align:left" title="Structural role and material for this layer">Structure · ${esc(structuralSummary(l.structural))}</button>${list.map((c) => { const h = hid(c), dis = l.locked || !l.visible || h; return `<div class="w3-crow${h ? ' hid' : ''}"><button data-sel="${c.id}" aria-current="${isSel(c.id)}" ${dis ? `aria-disabled="true" title="${h ? 'Hidden piece: show it with the eye' : l.locked ? 'Locked layer: unlock it to select' : 'Hidden layer: show it to select'}"` : 'title="Shift-click adds, Ctrl-click removes"'}>${esc(c.name)}</button>${psSel(c.id)?.k === 'furn' ? `<button class="ic sm" data-pshide="${esc(c.id)}" aria-pressed="${h}" title="${h ? 'Show this piece again' : 'Hide this piece'}" aria-label="${h ? 'Show' : 'Hide'} ${esc(c.name)}">${h ? EYE_OFF : EYE_ON}</button>` : ''}</div>`; }).join('') || '<span class="note">Empty</span>'}</div>` : ''}</div>`; }).join('');
    fit(host, $$('.w2-lrow, .comps > *', host), 'layers');   // the tree, line by line: layers and the open layer's components
    $$('[data-lmat]', host).forEach((b) => b.onclick = () => { const l = M().layers[+b.dataset.lmat]; openOnly(l.name); UI.matOpen = l.name; saveUI(); layers(); host.querySelector('.w3-matbox[open]')?.scrollIntoView({ block: 'nearest' }); });   // the material column opens the layer's Material & properties
    $$('[data-mat-layer]', host).forEach((d) => d.ontoggle = () => { UI.matOpen = d.open ? M().layers[+d.dataset.matLayer].name : (UI.matOpen === M().layers[+d.dataset.matLayer].name ? null : UI.matOpen); saveUI(); });
    $$('[data-mat-prop]', host).forEach((inp) => inp.onchange = () => { const l = M().layers[+inp.dataset.matI], k = inp.dataset.matProp; let v = inp.value; if (inp.type === 'number') { if (v === '') v = null; else { v = +v; if (!Number.isFinite(v) || v < 0 || (['reflectance', 'vt', 'alpha'].includes(k) && v > 1)) { toast('Enter a number' + (['reflectance', 'vt', 'alpha'].includes(k) ? ' from 0 to 1.' : ' of 0 or more.')); layers(); return; } } }
      LM.setProp(l, k, v); persist(); if (k === 'color') tellLooks(); layers(); });
    $$('[data-layer-mat]', host).forEach((sel) => sel.onchange = () => { const l = M().layers[+sel.dataset.layerMat]; LM.assign(l, sel.value); UI.matOpen = l.name; persist(); tellLooks(); layers(); const m = LM.preset(sel.value); saveUI(); toast(m ? `${l.name}: ${m.name}${m.structural ? ' · structure study material set' : ''}` : `${l.name}: material cleared`); });
    $$('[data-layer-structure]',host).forEach(button=>button.onclick=()=>{const layer=M().layers[+button.dataset.layerStructure];editStructuralProperties(layer.structural||{},layer.name+' · Structural properties',value=>{layer.structural=value;persist();layers();toast('Structural assignment saved to the draft. Save a version to use it in a study.');});});
    $$('[data-remove-layer]',host).forEach(button=>button.onclick=()=>{const i=+button.dataset.removeLayer,l=M().layers[i];if(!l||l.locked||Object.hasOwn(LAYER_COLORS,l.name)||M().components.some(c=>c.layer===l.name))return;M().layers.splice(i,1);open.delete(l.name);saveUI();persist();layers();toast('Empty layer removed');});
    $$('[data-open]', host).forEach((b) => b.onclick = () => { const n = M().layers[b.dataset.open].name; openOnly(open.has(n) ? null : n); saveUI(); layers(); });
    $$('[data-vis]', host).forEach((b) => b.onclick = () => { const l = M().layers[b.dataset.vis]; l.visible = !l.visible; persist(); const map = layerVis(), off = offLayers(); for (const I2 of ready()) { I2.ws.layers(map); if (I2.ws.impOff) I2.ws.impOff(off); } drawShaded(false);
      if (!l.visible && UI.sels.some((id) => comp(id)?.layer === l.name)) setSel(UI.sels.filter((id) => comp(id)?.layer !== l.name)); else { vp.select(UI.sels); layers(); } });
    $$('[data-lock]', host).forEach((b) => b.onclick = () => { const l = M().layers[b.dataset.lock]; l.locked = !l.locked; persist(); const lk = lockList(); for (const I2 of ready()) I2.ws.setLocks(lk);
      if (l.locked && UI.sels.some((id) => comp(id)?.layer === l.name)) setSel(UI.sels.filter((id) => comp(id)?.layer !== l.name)); else layers(); });
    $$('[data-sel]', host).forEach((b) => b.onclick = (e) => { if (b.getAttribute('aria-disabled') === 'true') return; pick(b.dataset.sel, { add: e.shiftKey, remove: e.ctrlKey || e.metaKey }); });
    $$('[data-pshide]', host).forEach((b) => b.onclick = () => { const s = psSel(b.dataset.pshide), w = INST.plan.ready ? INST.plan.ws : null; if (!s || !w) return; w.hide(s.id, !HIDDEN.has(s.id)); });
  }
  function selPane() {
    const host = $('#selp', app), list = UI.sels.map(comp).filter(Boolean), c = list.at(-1);
    if (!c) { host.innerHTML = `<h2>Selection</h2><p class="note">Nothing selected: click an object in the view or a name in Layers.</p>`; return; }
    if (list.length > 1) {
      host.innerHTML = `<h2>Selection <button class="btn sm" id="desel">Clear</button></h2><p style="font-weight:600">${list.length} components</p><p class="note">${esc(list.map((x) => x.name).slice(0, 4).join(', '))}${list.length > 4 ? ` and ${list.length - 4} more` : ''}</p>
        <button class="btn sm" id="edit">Edit selection</button><button class="btn danger" id="del">Delete</button>`;
      $('#desel', host).onclick = () => setSel([]); $('#edit', host).onclick = () => { showParams = true; rail(); panel(); };
      $('#del', host).onclick = () => { if (!confirm(`Delete ${list.length} components?`)) return; delIds(list.map((x) => x.id)); };
      return;
    }
    const s = psSel(c.id), fixed = s && (s.k === 'room' || s.k === 'roof' || s.k === 'stair' || s.k === 'misc');
    host.innerHTML = `<h2>Selection <button class="btn sm" id="desel">Clear</button></h2>
      <p style="font-weight:600">${esc(c.name)}</p><p class="note">${esc(c.layer)} · ${esc(c.type)} · ${c.g.w} × ${c.g.d} × ${c.g.h} m${s ? ' · Plan Studio object' : ''}</p>
      <button class="btn sm" id="edit">Edit parameters</button>
      ${fixed ? `<p class="note">${s.k === 'room' ? 'A room is the space between walls: move or delete its walls to change it.' : 'Made by Plan Studio from other objects.'}</p>` : '<div class="grid g2"><button class="btn" id="dup">Duplicate</button><button class="btn danger" id="del">Delete</button></div>'}`;
    $('#desel', host).onclick = () => setSel([]);
    $('#edit', host).onclick = () => { showParams = true; rail(); panel(); };
    $('#dup', host)?.addEventListener('click', () => { if (s) { if (INST.plan.ready && !INST.plan.ws.dup(s)) toast('Plan Studio does not duplicate this kind of object.'); return; } const n = S.clone(c); n.id = S.uid('c'); n.name = c.name + ' copy'; n.g.x += 1; M().components.push(n); persist(); drawShaded(false); setSel([n.id]); });
    $('#del', host)?.addEventListener('click', () => delIds([c.id]));
  }
  function state() {
    const v = baseline(), d = dirty();refreshProjectContext(p);
    $('#state', app).innerHTML = `${p.sample ? 'Sample project. Edits are kept in this browser.' : 'Edits are kept in this browser.'} · ${esc(p.name)} · ${v ? 'Model v' + v.n : 'no version yet'} · ${p.runs.filter(r=>r.versionId!==v?.id).length} results on other versions${d ? ' · <span class="dirty">unsaved changes</span>' : ''}`;
    $('#state',app).title=$('#state',app).textContent;
    $('#dirty', app).textContent = d ? (v ? `Changes since v${v.n} are not saved.` : 'Save the first version to run simulations.') : `Up to date with v${v.n}.`;
    $('#versions', app).innerHTML = p.versions.slice().reverse().map((x) => `<div class="vrow ${x === v && !d ? 'cur' : ''}"><span class="vn">v${x.n}</span><div><div>${esc(x.note)}</div><div class="vmeta">${when(x.created)} · ${p.runs.filter((r) => r.versionId === x.id).length} results</div></div>
      <div style="display:grid;gap:4px"><button class="btn sm" data-load="${x.id}">Open</button><a class="btn sm" href="#/simulations" data-simv="${x.id}">Simulate</a></div></div>`).join('') || '<p class="note">No versions yet.</p>';
    fit($('#versions', app), $$('#versions .vrow', app), 'versions');
    $$('[data-load]', app).forEach((b) => b.onclick = () => { if (dirty() && !confirm('Discard unsaved changes and open this version?')) return; p.draft = S.clone(S.version(p, b.dataset.load).model);setCurrentVersion(p,b.dataset.load); const conv = ensureStudio(p); persist(); loadAll(); setSel([]); toast(conv ? 'Version opened (converted to Plan Studio’s model)' : 'Version opened'); });
    $$('[data-simv]', app).forEach((a) => a.onclick = () => setCurrentVersion(p, a.dataset.simv));
    $('#toSim', app).href = '#/simulations'; $('#toSim', app).onclick = () => { if (baseline()) setCurrentVersion(p, baseline().id); };
  }
  function loadAll() { SNAP = JSON.stringify(p.draft.studio); for (const I2 of ready()) { const back = I2.ws.load(SNAP); if (I2 === INST.plan && back !== SNAP) { rememberHydration(back);SNAP = back; p.draft.studio = JSON.parse(back); } tell(I2); } vpFitted = false; derive(false); levelUI(); refresh(true); }
  async function flushCurrentModel(pane=activePane()){
    if(!pane.ready)throw Error('The model is still loading. Try again when the view is ready.');
    const snapshot=pane.ws.model();p.draft.studio=JSON.parse(snapshot);SNAP=snapshot;for(const i of ready())if(i!==pane)i.ws.apply(snapshot,false);
    if(dT){cancelAnimationFrame(dT);dT=0;}while(dRun&&!dead)await new Promise(r=>setTimeout(r,20));if(dead)throw Error('The view changed before saving completed.');await deriveNow(false);if(dead)throw Error('The view changed before saving completed.');
  }
  let preflightCache=null,preflightKey='';
  const checkHandoff=()=>{const pane=activePane(),st=M().studio,key=JSON.stringify([studyChoice?.value,S.conditionsOf(p),st,pane.ready]);if(preflightCache&&key===preflightKey)return preflightCache;preflightKey=key;const r=inspectStudy(p,{id:baseline()?.id||'draft',n:baseline()?.n||1,model:M()},studyChoice?.value||'sunhours',{site:S.conditionsOf(p).site,defaults:S.conditionsOf(p).defaults,draftChanged:false});r.checks=r.checks.filter(c=>c.key!=='version');r.loaded=pane.ready;r.study=studyChoice?.value||'sunhours';if(pane.ready){const native=pane.win.__pcWorkflow?.preflight?.(r.study);for(const [kind,state]of [['errors','error'],['warnings','warning']])for(const issue of native?.[kind]||[])r.checks.push({key:'native-'+issue.code,state,title:issue.msg,ref:issue.ref});}else r.checks.push({key:'loading',state:'error',title:'Model is still loading'});r.errors=r.checks.filter(c=>c.state==='error');r.warnings=r.checks.filter(c=>c.state==='warning');r.ready=!r.errors.length;return preflightCache=r;};
  const studyChoice=document.createElement('select');studyChoice.id='workspaceStudy';studyChoice.setAttribute('aria-label','Simulation study');studyChoice.innerHTML=SIMS.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('');
  try{const saved=localStorage.getItem('pc-workspace-study');if(SIMS.some(s=>s.id===saved))studyChoice.value=saved;}catch{}
  $('#sendSim',app).before(studyChoice);studyChoice.onchange=()=>{try{localStorage.setItem('pc-workspace-study',studyChoice.value);}catch{}};
  // "Add simulation" on the left rail: pick a study, then the same pre-flight and handoff as Send to Simulation
  const addSim=$('#addSimBtn',app),simMenu=document.createElement('div');simMenu.className='w2-simmenu';simMenu.setAttribute('role','menu');simMenu.hidden=true;
  // grouped by the design question (2026-11-17): every study under its own name, a search by name or the words people use
  const simItem=x=>`<button type="button" role="menuitem" data-addsim="${x.id}" ${x.status==='planned'?'data-planned="true"':''}${x.status!=='planned'&&!canUse(x.id,p)?' data-locked="true" aria-disabled="true" tabindex="-1"':''}>${esc(x.name)}${x.status==='planned'?'<span class="study-soon">Coming soon</span>':''}</button>`,simById=Object.fromEntries(SIMS.map(x=>[x.id,x])),grouped=new Set(STUDY_GROUPS.flatMap(g=>g.ids));
  simMenu.innerHTML=`<label class="w2-simfind"><span class="sr-only">Find a simulation</span><input type="search" data-simfind placeholder="Search: comfort, sDA, wind…" autocomplete="off"></label><p class="w2-simnone" hidden>No simulation matches. Try another word.</p>`+CATEGORIES.filter(c=>c.id!=='table').map(c=>STUDY_GROUPS.filter(g=>g.scope===c.id).map(g=>`<div class="w2-simsec" data-cat="${c.id}" data-group="${g.id}"><div class="w2-simcat">${esc(g.label)}</div>`+g.ids.map(id=>simById[id]).filter(Boolean).map(simItem).join('')+'</div>').join('')+(()=>{const rest=SIMS.filter(x=>x.id!=='movementdepth'&&!grouped.has(x.id)&&(x.category||categoryOf(x.id))===c.id);return rest.length?`<div class="w2-simsec" data-cat="${c.id}" data-group="more"><div class="w2-simcat">More</div>${rest.map(simItem).join('')}</div>`:'';})()).join('');
  const simFind=simMenu.querySelector('[data-simfind]'),findSims=()=>{const q=simFind.value.trim();simMenu.querySelectorAll('[data-addsim]').forEach(b=>b.hidden=!!q&&!matchesStudy(b.dataset.addsim,simById[b.dataset.addsim]?.name,q));simMenu.querySelectorAll('.w2-simsec').forEach(sec=>sec.hidden=(!q&&sec.dataset.cat!==simMenu.dataset.cat)||![...sec.querySelectorAll('[data-addsim]')].some(b=>!b.hidden));simMenu.querySelector('.w2-simnone').hidden=!q||!!simMenu.querySelector('.w2-simsec:not([hidden])');};
  simFind.addEventListener('input',findSims);simFind.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();simMenu.querySelector('.w2-simsec:not([hidden]) [data-addsim]:not([hidden]):not([data-locked])')?.click();}});
  const addInt=$('#addSimInt',app);let menuBtn=addSim;   // two entries (2026-11-01): Building simulations and Interior simulations, each with its own list
  document.body.append(simMenu);   // fixed-position popover; removed with the page (cleanup)
  const disposeSimPreview=mountSimulationPreview(simMenu,addSim,[...SIMS,...PLANNED_SIMS]);
  const placeMenu=()=>{const r=menuBtn.getBoundingClientRect(),h=Math.min(simMenu.scrollHeight,innerHeight*0.7);simMenu.style.left=(r.right+8)+'px';simMenu.style.top=Math.max(8,Math.min(innerHeight-h-8,r.top-h/2))+'px';};
  const closeMenu=()=>{simMenu.hidden=true;addSim.setAttribute('aria-expanded','false');addInt.setAttribute('aria-expanded','false');};
  const openFor=(btn,cat)=>e=>{e.stopPropagation();const same=!simMenu.hidden&&menuBtn===btn;closeMenu();if(same)return;menuBtn=btn;simMenu.dataset.cat=cat;simFind.value='';findSims();simMenu.hidden=false;placeMenu();btn.setAttribute('aria-expanded','true');simMenu.querySelector(`[data-cat="${cat}"] button`)?.focus();};
  addSim.onclick=openFor(addSim,'building');addInt.onclick=openFor(addInt,'interior');
  simMenu.onclick=e=>{const b=e.target.closest('[data-addsim]');if(!b)return;if(b.dataset.locked){e.preventDefault();return;}closeMenu();if(plannedStudy(b.dataset.addsim)){if(window.__wsHost)window.__wsHost.open(b.dataset.addsim);else location.hash='#/simulations/'+b.dataset.addsim;return;}studyChoice.value=b.dataset.addsim;studyChoice.onchange();$('#sendSim',app).click();};
  simMenu.onkeydown=e=>{if(e.key==='Escape'){closeMenu();addSim.focus();}};
  const simOutside=e=>{if(!simMenu.hidden&&!simMenu.contains(e.target)&&!addSim.contains(e.target)&&!addInt.contains(e.target))closeMenu();};document.addEventListener('click',simOutside);
  $('#sendSim', app).onclick = async () => {
    const button=$('#sendSim',app),pane=activePane(),shell=$('.wb-shell',app);if(!pane.ready){toast('The model is still loading.');return;}button.disabled=true;button.textContent='Preparing simulation…';button.setAttribute('aria-busy','true');shell.inert=true;shell.setAttribute('aria-busy','true');
    try{
      // a study that reads weather gets it from the project's address first (2026-10-31): the nearest station, fetched now
      if(studyInputs(studyChoice.value).includes('weather.epw')&&!S.conditionsOf(p).site.climate&&weatherDownloadAvailable()){button.textContent='Getting the weather for this address…';toast('Getting the weather for this address…');try{await ensureProjectClimate(p);}catch(error){}}
      // Flush the active model and its derived geometry before freezing the version.
      await flushCurrentModel(pane);
      preflightKey='';const checks=checkHandoff();if(checks.errors.length){shell.inert=false;button.removeAttribute('aria-busy');handoff.refresh();app.querySelector('#geometryHealth').click();throw Error('Resolve the pre-flight issues in Workbench first.');}
      p.baselineReview={signature:baselineSignature(p),confirmedAt:new Date().toISOString(),automatic:true};S.save();   // no confirmation step (2026-10-31): the study shows these inputs
      const v=dirty()||!baseline()?S.saveVersion(p,'Sent from Workspace'):baseline();
      const record=createHandoff(p,v,studyChoice.value,checkHandoff().checks);p.handoffs=[...(p.handoffs||[]),record];S.save();setCurrent(p);setCurrentVersion(p,v.id);
      const levels=pane.ws.levels(),selected=levels.list.find(l=>l.id===levels.lv),level=levelsOf(v.model).find(l=>Math.abs(l.z-(selected?.z??0))<.001);
      if(level)sessionStorage.setItem('pc-sim-level:'+p.id,'L'+level.n);
      // since 2026-10-30 the study opens inside the Workspace (workspace-chrome.js); its own page stays for links and other entry points
      if(window.__wsHost?.open){button.disabled=false;button.textContent='Send to Simulation';button.removeAttribute('aria-busy');shell.inert=false;shell.removeAttribute('aria-busy');window.__wsHost.open(studyChoice.value);}
      else location.hash='#/simulations/'+studyChoice.value+'?autorun=workspace';
    }catch(error){toast('The current model could not be sent: '+(error.message||'storage unavailable'));button.disabled=false;button.textContent='Send to Simulation';button.removeAttribute('aria-busy');shell.inert=false;shell.removeAttribute('aria-busy');}
  };
  // site edit mode banner (bottom centre): the Site layer is unlocked until Done
  // editing the site model (2026-10-31): a green frame round the screen and a banner; only the site tools (Context, Landscape) work
  const SITE_TOOLS = new Set(['mass', 'landscape']);
  function siteMode() { return M().layers.find((l) => l.name === 'Site')?.locked === false; }
  function siteBanner(on) { let b = $('#siteEditBanner', app); if (!b) { b = document.createElement('div'); b.id = 'siteEditBanner'; b.className = 'wb-site-banner'; b.setAttribute('role', 'status'); b.innerHTML = '<span></span><span id="siteWaterHint" hidden>Water · Trace shoreline · Enter to finish · Esc to cancel</span><button type="button">Done</button>'; app.querySelector('.wb-shell').append(b); b.querySelector('button').onclick = () => editSiteGeometry(); }
    b.querySelector('span').innerHTML = '<b>Editing site model</b>'; b.hidden = !on; app.querySelector('.wb-shell').classList.toggle('wb-site-editing', on);
    $$('[data-panel]', app).forEach((x) => { if (x.closest('#panel')) return; const off = x.dataset.panel === 'landscape' || x.dataset.panel === 'mass' ? !on : on && x.dataset.panel !== 'project' && !SITE_TOOLS.has(x.dataset.panel); x.setAttribute('aria-disabled', String(off)); x.classList.toggle('sp-off', off); if (x.dataset.panel === 'mass') x.title = on ? 'Context' : 'Context (in Edit site model)'; if (x.dataset.panel === 'landscape') x.title = on ? TOOLS.landscape.label : 'Landscape: planting, water and paving (in Edit site model)'; });
    if (!on && SITE_TOOLS.has(UI.panel)) UI.panel = 'draw';
    if (on && !SITE_TOOLS.has(UI.panel) && UI.panel !== 'project') { UI.panel = 'mass'; }
    if (siteBanner.was !== on) { siteBanner.was = on; if (on && UI.sels.length) setSel([], { params: false }); for (const I2 of ready()) I2.ws.setLocks?.(lockList()); try { derive(false); } catch { } try { panel(); } catch { } } }
  const editSiteGeometry = () => { const l = M().layers.find(l => l.name === 'Site'); if (!l) return; l.locked = !l.locked; $('#editSite', app).textContent = l.locked ? 'Edit site' : 'Finish site editing'; persist(); for (const i of ready()) i.ws.setLocks(lockList()); layers(); };
  const handoff=mountHandoff(app,p,{model:M,version:baseline,dirty,check:checkHandoff,locate:ref=>{const k=({Wall:'wall',Opening:'op',Furniture:'furn',Floor:'floor','Floor opening':'void'})[ref.k]||ref.k;setSel(['ps:'+k+':'+ref.id],{params:true});},onGeometryEdit:editSiteGeometry});
  $('#editSite',app).onclick=()=>editSiteGeometry();
  $('#addLayer', app).onclick = () => { const name = prompt('Layer name'); if(name===null)return;if(!name.trim()){toast('Enter a layer name.');return;}if(M().layers.find(l=>l.name.toLowerCase()===name.trim().toLowerCase())){toast('A layer with that name already exists.');return;} M().layers.push({ name: name.trim(), color: '#cfcac0', visible: true, locked: false }); openOnly(name.trim()); saveUI(); persist(); layers(); };
  $('#saveV',app).onclick=async()=>{const button=$('#saveV',app);if(button.disabled)return;if(!dirty()&&baseline()){toast('No changes since v'+baseline().n);return;}button.disabled=true;button.textContent='Saving version…';button.setAttribute('aria-busy','true');const shell=$('.wb-shell',app);shell.inert=true;shell.setAttribute('aria-busy','true');try{await new Promise(requestAnimationFrame);await flushCurrentModel();const v=S.saveVersion(p,$('#note',app).value.trim());setCurrentVersion(p,v.id);$('#note',app).value='';state();toast('Saved v'+v.n);}catch(error){toast('The version could not be saved: '+error.message);}finally{button.disabled=false;button.textContent='Save version';button.removeAttribute('aria-busy');shell.inert=false;shell.removeAttribute('aria-busy');}};

  // ---- status bar: snaps for the Plan pane's drawing and the gumball, the gumball itself, clearance in Plan and Shaded
  $$('[data-snap]', app).forEach((i) => i.onchange = () => { UI.snap[i.dataset.snap] = i.checked; saveUI(); for (const I2 of ready()) I2.ws.snaps(UI.snap); });
  $$('[data-sw]', app).forEach((b) => b.onclick = () => { const k = b.dataset.sw; UI[k] = !UI[k]; b.setAttribute('aria-checked', String(UI[k])); saveUI();
    for (const I2 of ready()) { if (k === 'clearance') I2.ws.clearance(UI.clearance); if (k === 'gumball') I2.ws.gumball(UI.gumball); }
    if (k === 'clearance') clearance(); });
  // Esc clears the selection (not while typing)
  const onKey = (e) => { if (e.target.closest?.('input,select,textarea,[contenteditable=true]')) return;
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='a'){e.preventDefault();const pane=activePane();if(pane.ready)pane.ws.selectAll?.();}
    if(e.key==='Escape'){const open=['levelMenu','vMenu','dMenu','tabMenu'].some(id=>!$('#'+id,app).hidden);if(open){e.preventDefault();closeMenus();gearMenu(false);return;}if(UI.sels.length)setSel([]);const pane=activePane();if(pane.ready)pane.win.document.dispatchEvent(new pane.win.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));}
    if((e.key==='Delete'||e.key==='Backspace')&&UI.sels.length){e.preventDefault();delIds([...UI.sels]);}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();if(e.shiftKey)hub.redo();else hub.undo();}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();hub.redo();}
  };
  addEventListener('keydown', onKey);

  subs.push((ids) => vp.select(ids), () => layers(), () => selPane(), () => { rail(); panel(); });
  function refresh(refit) { drawShaded(refit); layers(); selPane(); state(); }

  const disposeShell=mountWorkbenchShell(app,{activePane,deleteSelection:()=>{if(!UI.sels.length)return false;delIds([...UI.sels]);return true;},fit:()=>$('#fit',app).click(),center:async()=>{
    const pane=activePane(),shell=$('.wb-shell',app);if(!pane.ready)return;shell.inert=true;shell.setAttribute('aria-busy','true');
    try{const result=await pane.ws.centerToOrigin();toast(result.moved?'Centered '+result.count+' imported building object'+(result.count===1?'':'s')+'. Furniture was not moved. Undo restores the previous position.':'The imported building is already centered at the origin.');}
    catch(error){toast(error.message||'The model could not be centered.');}
    finally{shell.inert=false;shell.removeAttribute('aria-busy');}
  }});
  // the floating layout (workspace-chrome.js): the model fills the window, the controls above move onto cards and rails
  document.body.classList.add('sp-full');
  { const site = S.conditionsOf(p).site; if (weatherDownloadAvailable() && !site.climate && Number.isFinite(site.lat)) ensureProjectClimate(p).catch(() => { }); }   // weather from the address, ready before a study needs it
  const disposeChrome = mountChrome(app, { p, UI, saveUI, goView, activePane, dirty, baseline, INST, sectionView, rev: () => REV, syncViews: () => syncHidden(), select: (ids) => setSel(ids), onSel: (f) => subs.push(f), onChange: (f) => changeSubs.push(f), studio: () => M().studio, layers: () => M().layers, sims: [...SIMS,...PLANNED_SIMS] });
  // first paint: whatever the draft has (imported meshes, site); the panes add Plan Studio's objects as soon as they start
  drawShaded(true); showView(UI.view);
  state(); layers(); selPane(); rail(); panel(); tabsUI();
  setSel(UI.selProject === p.id ? UI.sels.filter((id) => comp(id)) : [], { params: false });
  // read-only hook for the browser checks in tests
  window.__ws2 = { loadMs: LOADMS, vp, UI, sel: () => primary(), sels: () => [...UI.sels], model: () => p.draft, inst: INST, objects: () => OBJ, hub, renderModel, syncViews: () => syncHidden(), ready: () => INST.plan.ready && INST.persp.ready && INST.props.ready && OBJ.length > 0 };
  (async () => { for (let i = 0; i < 60 && !LIGHTS; i++) { if (INST.plan.ready) LIGHTS = INST.plan.ws.lights(); else await new Promise((r) => setTimeout(r, 250)); } })();
  return () => { try { if (INST.plan.ready && INST.plan.ws.histDump) { const h = INST.plan.ws.histDump(); if (h.u.length || h.r.length) { HIST.delete(p.id); HIST.set(p.id, h); while (HIST.size > 3) HIST.delete(HIST.keys().next().value); } } } catch { } clearTimeout(hiddenT); flushSave(); removeEventListener('pagehide', flushSave); document.removeEventListener('visibilitychange', flushSave); clearTimeout(dT); dead = true; for (const f of app.querySelectorAll('iframe')) { try { f.contentWindow?.S3?.release?.(); } catch { } }   /* the 3D view's GPU memory let go at once (2026-11-15): seconds faster to the next page */
    disposeSimPreview();document.removeEventListener('click',simOutside);disposeChrome(); document.body.classList.remove('sp-full'); disposeStart(); document.querySelector('.w2-simmenu')?.remove(); handoff.dispose();disposeShell();document.removeEventListener('click', outside); removeEventListener('blur', away); clearInterval(paneT); clearInterval(toolT); removeEventListener('keydown', onKey); vp.dispose(); if (window.__wsHub === hub) delete window.__wsHub; delete window.__ws2; };
}
