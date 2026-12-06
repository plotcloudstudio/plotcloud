require('./ci-weather-retry.cjs');   // (2026-12-05) retry the weather proxy on 5xx; see that file
// Preloaded (NODE_OPTIONS=--require) by .github/workflows/regression.yml only. GitHub's runners have 2 cores and no GPU, so
// WebGL runs in software and the Workspace is several times slower than on a desktop: actions hit Playwright's 30 s default,
// and fixed pauses written for a desktop end before the page has caught up. This changes timing only, never what a test
// checks: default action/navigation limits go to PW_DEFAULT_TIMEOUT (120 s) and page.waitForTimeout(ms) waits
// PW_PAUSE_FACTOR (3) times as long. Explicit { timeout } options in a test are left as written. (2026-12-05)
const T = Number(process.env.PW_DEFAULT_TIMEOUT || 120000), F = Number(process.env.PW_PAUSE_FACTOR || 3);
let pw; try { pw = require('playwright'); } catch { return; }
let pagePatched = false;
const tunePage = (pg) => {
  pg.setDefaultTimeout(T); pg.setDefaultNavigationTimeout(T);
  if (!pagePatched) { pagePatched = true; const P = Object.getPrototypeOf(pg), wt = P.waitForTimeout; P.waitForTimeout = function (ms) { return wt.call(this, ms * F); }; }
  return pg;
};
const tuneContext = (ctx) => {
  ctx.setDefaultTimeout(T); ctx.setDefaultNavigationTimeout(T); ctx.pages().forEach(tunePage); ctx.on('page', tunePage);
  const np = ctx.newPage.bind(ctx); ctx.newPage = async (...a) => tunePage(await np(...a));
  return ctx;
};
const tuneBrowser = (b) => {
  const nc = b.newContext.bind(b), np = b.newPage.bind(b);
  b.newContext = async (...a) => tuneContext(await nc(...a));
  b.newPage = async (...a) => { const pg = await np(...a); tuneContext(pg.context()); return tunePage(pg); };
  return b;
};
for (const name of ['chromium', 'firefox', 'webkit']) {
  const t = pw[name]; if (!t) continue;
  const l = t.launch.bind(t), lp = t.launchPersistentContext.bind(t);
  t.launch = async (...a) => tuneBrowser(await l(...a));
  t.launchPersistentContext = async (...a) => tuneContext(await lp(...a));
}
