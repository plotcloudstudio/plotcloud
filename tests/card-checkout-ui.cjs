// Card subscriptions in the pages, prepared and off (2026-12-05, launch plan item 17). As shipped (CARD_CHECKOUT false) Pricing and
// Account offer e-transfer only. With the switch turned on (here by serving backend-config.js with it set, against a stand-in
// backend): signed out, Subscribe asks for a log-in first; signed in, it posts to the billing function with the person's token and
// follows the Stripe address it returns, and the return shows "Payment received"; Manage card subscription on Pricing and on
// Account › Plan opens the portal, and a person without a subscription is told so. The billing function itself is tested in
// tests/stripe-billing.cjs.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const base = process.env.TEST_BASE || 'http://127.0.0.1:8765', B = base + '/mvp/', API = 'https://fake-backend.test';
const cfgSrc = fs.readFileSync(path.join(__dirname, '../mvp/js/backend-config.js'), 'utf8');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] }), errs = [];
  async function page({ on, signedIn }) {
    const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } }), p = await ctx.newPage(), calls = [];
    p.on('pageerror', (e) => errs.push(e.message));
    if (on) await ctx.route('**/js/backend-config.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: cfgSrc.replace('CARD_CHECKOUT = false', 'CARD_CHECKOUT = true') }));
    await ctx.route(API + '/**', async (r) => { const u = new URL(r.request().url()); calls.push({ path: u.pathname, method: r.request().method(), auth: r.request().headers().authorization || '' });
      if (u.pathname.endsWith('/stripe-billing/checkout')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ url: B + '#/pricing?paid=1' }) });
      if (u.pathname.endsWith('/stripe-billing/portal')) return r.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ error: 'No card subscription on this account.' }) });
      return r.fulfill({ contentType: 'application/json', body: '[]' }); });
    await p.goto(B); await p.evaluate(([api, signedIn]) => { localStorage.clear(); localStorage.setItem('pc-cloud-config', JSON.stringify({ url: api, key: 'publishable-test' }));
      if (signedIn) localStorage.setItem('pc-cloud-session', JSON.stringify({ access_token: 'tok-ann', refresh_token: 'r', expires_at: Math.floor(Date.now() / 1000) + 86400, user: { id: 'u-ann', email: 'ann@test.dev', name: 'Ann' } })); }, [API, signedIn]);
    return { p, calls, ctx };
  }
  const open = async (p, hash) => { await p.goto(B + hash); await p.reload(); await p.waitForFunction(() => !document.querySelector('.pc-skel') && document.body.dataset.page, null, { timeout: 30000 }); };
  const toastText = (p, re) => p.waitForFunction((src) => [...document.querySelectorAll('.toast, [role=status], [aria-live]')].some((e) => new RegExp(src).test(e.textContent)), re.source, { timeout: 10000 });
  try {
    { // as shipped: off
      const { p, ctx } = await page({ on: false, signedIn: true });
      await open(p, '#/pricing'); assert.equal(await p.$('#cardCheckout'), null); assert.equal(await p.$('#cardPortal'), null);
      assert.match(await p.textContent('main, #app'), /no card checkout or automatic charge/);
      await open(p, '#/account?tab=plan'); assert.equal(await p.$('#acctPortal'), null); assert.match(await p.textContent('#plan'), /no automatic charge/);
      await ctx.close(); console.log('PASS off as shipped: e-transfer only on Pricing and Account');
    }
    { // on, signed out: log in first
      const { p, calls, ctx } = await page({ on: true, signedIn: false });
      await open(p, '#/pricing'); await p.click('#cardCheckout'); await p.waitForFunction(() => /#\/login\?next=pricing/.test(location.hash));
      assert(!calls.some((c) => /stripe-billing/.test(c.path)), 'nothing sent to billing'); await ctx.close(); console.log('PASS signed out: Subscribe asks for a log-in');
    }
    { // on, signed in
      const { p, calls, ctx } = await page({ on: true, signedIn: true });
      await open(p, '#/pricing'); assert.match(await p.textContent('#app'), /renewed monthly until you cancel/);
      await p.click('#cardCheckout'); await p.waitForFunction(() => /paid=1/.test(location.hash));
      const co = calls.find((c) => c.path.endsWith('/functions/v1/stripe-billing/checkout')); assert(co && co.method === 'POST' && co.auth === 'Bearer tok-ann', 'checkout call');
      await p.reload(); await toastText(p, /Payment received/);
      await p.click('#cardPortal'); await toastText(p, /No card subscription on this account/);
      await open(p, '#/account?tab=plan'); assert(await p.$('#acctPortal'), 'Account › Plan has Manage card subscription'); assert.match(await p.textContent('#plan'), /renewed monthly until you cancel/);
      const n = calls.filter((c) => c.path.endsWith('/stripe-billing/portal')).length; await p.click('#acctPortal'); await toastText(p, /No card subscription on this account/);
      assert.equal(calls.filter((c) => c.path.endsWith('/stripe-billing/portal')).length, n + 1);
      await ctx.close(); console.log('PASS signed in: checkout follows the Stripe address with the token; portal from Pricing and Account; no-subscription message');
    }
    assert.deepEqual(errs, []);
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
