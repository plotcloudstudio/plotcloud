// Preloaded (NODE_OPTIONS=--require) by the CI workflows that open the Workspace (regression.yml through ci-slow-runner.cjs,
// browser-smoke.yml, handoff-review.yml); never in a local run or on the live site.
// (2026-12-05) The weather download goes through the owner's weather proxy to an outside publisher, which sometimes answers
// HTTP 502/503/504 for a few minutes and then failed several unrelated tests at once. On the CI runner only: a 5xx or a dropped
// connection is retried (up to 4 tries, 5 s, 15 s, 30 s apart), and a good archive is kept on disk for the rest of the run so
// the same station is fetched once. The bytes the page receives are the publisher's own; no test assertion changes.
const WEATHER = /^https:\/\/cgxszynizkbiblfiaowf\.supabase\.co\/functions\/v1\/quick-function\?/;
const wDir = require('node:path').join(require('node:os').tmpdir(), 'simusite-ci-weather'), wfs = require('node:fs');
const wKey = (u) => require('node:path').join(wDir, require('node:crypto').createHash('sha1').update(u).digest('hex'));
const weatherRoute = async (route) => {
  const u = route.request().url(), f = wKey(u);
  try { if (wfs.existsSync(f + '.body')) return route.fulfill({ status: 200, headers: JSON.parse(wfs.readFileSync(f + '.json', 'utf8')), body: wfs.readFileSync(f + '.body') }); } catch { }
  let last = null;
  for (const wait of [0, 5000, 15000, 30000]) {
    if (wait) await new Promise((r) => setTimeout(r, wait));
    try { const r = await route.fetch({ timeout: 60000 }); last = r;
      if (r.status() < 500) { if (r.ok()) { try { wfs.mkdirSync(wDir, { recursive: true }); wfs.writeFileSync(f + '.body', await r.body()); const h = { ...r.headers() }; delete h['content-encoding']; delete h['content-length']; delete h['transfer-encoding']; delete h['set-cookie']; wfs.writeFileSync(f + '.json', JSON.stringify(h)); } catch { } } return route.fulfill({ response: r }); }
      console.error('[ci] weather proxy HTTP ' + r.status() + ', retrying'); } catch (e) { console.error('[ci] weather proxy: ' + e.message + ', retrying'); }
  }
  return last ? route.fulfill({ response: last }) : route.abort('failed');
};
let pw; try { pw = require('playwright'); } catch { return; }
const hook = (ctx) => { ctx.route(WEATHER, weatherRoute).catch(() => { }); return ctx; };
const wrap = (b) => { const nc = b.newContext.bind(b), np = b.newPage.bind(b);
  b.newContext = async (...a) => hook(await nc(...a));
  b.newPage = async (...a) => { const pg = await np(...a); hook(pg.context()); return pg; }; return b; };
for (const name of ['chromium', 'firefox', 'webkit']) {
  const t = pw[name]; if (!t || t.__weatherRetry) continue; t.__weatherRetry = true;
  const l = t.launch.bind(t), lp = t.launchPersistentContext.bind(t);
  t.launch = async (...a) => wrap(await l(...a));
  t.launchPersistentContext = async (...a) => hook(await lp(...a));
}
module.exports = { weatherRoute };
