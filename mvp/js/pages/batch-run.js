// One simulation of a batch, run by Results in a hidden frame: the simulation page itself (sim-engine.js) in its batch mode.
import { SIMS } from '../data.js';
export async function render(app, rest, params) {
  const sim = SIMS.find((s) => s.id === params.get('sim'));
  if(sim?.id==='fire-evacuation'){window.parent.postMessage({pcBatch:params.get('batch'),ok:false,why:'Fire Evacuation runs in the Workspace on the whole building: open the project and choose it from Add simulation › Interior.'},location.origin);return;}
  // Wind, Stormwater and Snow run only in the Workspace (since 2026-11-01; emb/wind.html and emb/stormwater.html are gone, Snow has no
  // batch engine): say so at once instead of letting the batch wait for an engine that never starts (2026-12-02)
  if (['wind', 'stormwater', 'snow'].includes(sim?.id)) { window.parent.postMessage({ pcBatch: params.get('batch'), ok: false, why: `${sim.name} runs in the Workspace: open the project and choose it from Add simulation › Exterior.` }, location.origin); return; }
  if (!sim) { try { window.parent.postMessage({ pcBatch: params.get('batch'), ok: false, why: 'Unknown simulation.' }, location.origin); } catch (e) { } return; }
  return (await import('./sim-engine.js?v=whole-20261202-1')).render(app, sim, params);
}
