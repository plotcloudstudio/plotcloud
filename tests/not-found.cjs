// An address that is not a page says so (2026-12-05), in the public page frame, with links on; known pages, redirects of retired
// pages and the home page are unchanged; the site-level 404.html exists for addresses with no file.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  try {
    const p = await b.newPage({ viewport: { width: 1366, height: 900 } }), errs = [], base = process.env.TEST_BASE || 'http://127.0.0.1:8765';
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(base + '/mvp/#/no-such-page'); await p.waitForSelector('[data-not-found]');
    assert.match(await p.title(), /Page not found/); assert.match(await p.textContent('[data-not-found]'), /no-such-page/);
    assert(await p.evaluate(() => document.body.classList.contains('pc-public')), 'in the public page frame');
    await p.click('[data-not-found] a[href="#/pricing"]'); await p.waitForFunction(() => !document.querySelector('[data-not-found]') && document.body.dataset.page === 'pricing');
    for (const [hash, page] of [['#/', 'home'], ['#/about', 'about'], ['#/simulations', 'simulations'], ['#/rendering', null], ['#/library', 'resources']]) {
      await p.goto(base + '/mvp/' + hash); await p.waitForFunction(() => !document.querySelector('.pc-skel'), null, { timeout: 30000 });
      assert.equal(await p.$('[data-not-found]'), null, hash + ' is a page');
      if (page) assert.equal(await p.evaluate(() => document.body.dataset.page), page, hash);
    }
    assert(fs.existsSync(path.join(__dirname, '..', '404.html')), 'the site-level 404.html');
    console.log('PASS unknown address → Page not found with links; known pages and redirects unchanged; 404.html present');
    assert.deepEqual(errs, []);
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
