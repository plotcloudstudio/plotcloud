// Page-view counting prepared but off (2026-12-05, launch plan item 20): with no token nothing is added to the page; with a token
// one Cloudflare beacon in single-page mode, once; the page's Content-Security-Policy lets that script and its report through, so
// turning it on is one line; the privacy draft has the paragraph to publish with it.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const { startAnalytics, BEACON } = await import('../mvp/js/analytics.js');
const { ANALYTICS_TOKEN } = await import('../mvp/js/backend-config.js');
const fakeDoc = () => { const head = []; return { head: { appendChild: (s) => head.push(s) }, added: head,
  querySelector: (q) => head.find((s) => q === 'script[data-cf-beacon]' && s.attrs['data-cf-beacon']) || null,
  createElement: () => ({ attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } }) }; };

test('off as shipped: no token, nothing added', () => {
  assert.equal(ANALYTICS_TOKEN, ''); const d = fakeDoc(); assert.equal(startAnalytics(ANALYTICS_TOKEN, d), false); assert.equal(d.added.length, 0);
});

test('with a token: one beacon, deferred, single-page mode', () => {
  const d = fakeDoc(); assert.equal(startAnalytics('abc123', d), true); assert.equal(startAnalytics('abc123', d), false);
  assert.equal(d.added.length, 1); const s = d.added[0]; assert.equal(s.src, BEACON); assert.equal(s.defer, true);
  assert.deepEqual(JSON.parse(s.attrs['data-cf-beacon']), { token: 'abc123', spa: true });
});

test('the page allows the beacon; the app starts it; the privacy paragraph is drafted', () => {
  const csp = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(read('mvp/index.html'))[1];
  assert.match(/script-src [^;]+/.exec(csp)[0], /https:\/\/static\.cloudflareinsights\.com/); assert.match(/connect-src [^;]+/.exec(csp)[0], / https:/);
  assert.match(read('mvp/js/app.js'), /startAnalytics\(\)/); assert.match(read('docs/legal-drafts-2027-01.md'), /Cloudflare Web Analytics/);
});
