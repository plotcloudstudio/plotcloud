// The public pages at laptop widths (2026-12-05, launch plan item 16): at 1366 × 768 and 1440 × 900 every public page fits the width (no
// sideways scrolling), its heading and the main navigation (the Pricing link) are on screen, no text overflows its box sideways, and nothing throws.
const { chromium } = require('playwright'), assert = require('node:assert/strict');
const pages = ['/mvp/', '/mvp/#/pricing', '/mvp/#/about', '/mvp/#/blog', '/mvp/#/blog/fire-evacuation-accuracy', '/mvp/#/resources', '/mvp/#/legal', '/simulations/', '/simulations/daylight/', '/guides/students/', '/guides/bring-your-model/'];
(async () => { const b = await chromium.launch({ args: ['--no-sandbox'] }); const base = process.env.TEST_BASE || 'http://127.0.0.1:8765';
  try { for (const vp of [{ width: 1366, height: 768 }, { width: 1440, height: 900 }]) { const p = await b.newPage({ viewport: vp }), errs = []; p.on('pageerror', (e) => errs.push(e.message));
      for (const u of pages) { await p.goto(base + u); await p.waitForSelector('h1', { timeout: 30000 }); await p.waitForTimeout(600);
        const r = await p.evaluate(() => { const W = innerWidth, h1 = document.querySelector('h1').getBoundingClientRect(), nav = [...document.querySelectorAll('a[href$="#/pricing"], a[href$="/mvp/#/pricing"]')].find((a) => { const q = a.getBoundingClientRect(); return q.width > 0 && q.top >= 0 && q.top < 120; });
          const nr = nav && nav.getBoundingClientRect(), wide = [...document.querySelectorAll('h1,h2,h3,p,li,a,button,table')].filter((e) => { const q = e.getBoundingClientRect(); return q.width && (q.right > W + 1 || q.left < -1) && getComputedStyle(e).position !== 'fixed' && !e.closest('.drift-wall,[aria-hidden="true"],.article-table,pre'); }).slice(0, 3).map((e) => e.tagName + ' ' + e.textContent.trim().slice(0, 40));
          return { sw: document.documentElement.scrollWidth, W, h1: h1.width > 0 && h1.left >= 0 && h1.right <= W + 1, nav: !!nr && nr.width > 0 && nr.top < 120, wide }; });
        assert(r.sw <= r.W + 1, `${u} at ${vp.width}: page is ${r.sw} wide`); assert(r.h1, `${u} at ${vp.width}: heading on screen`); assert(r.nav, `${u} at ${vp.width}: navigation at the top`); assert.deepEqual(r.wide, [], `${u} at ${vp.width}: overflowing`); }
      assert.deepEqual(errs, [], 'page errors at ' + vp.width); await p.close(); }
    console.log(`PASS ${pages.length} public pages fit 1366 and 1440 wide`);
  } finally { await b.close(); } })().catch((e) => { console.error(e); process.exit(1); });
