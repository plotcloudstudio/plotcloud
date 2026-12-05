// Search and link-preview basics (2026-12-05): robots.txt points at the sitemap, every sitemap address is a file in the site, the
// app page has one canonical address and an og:image that exists at 1200×630 and is described as a screening estimate.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
const root = new URL('../', import.meta.url), read = (f) => fs.readFileSync(new URL(f, root), 'utf8');
const SITE = 'https://simusites.com/';
const local = (u) => { const p = u.slice(SITE.length); return p === '' || p.endsWith('/') ? p + 'index.html' : p; };

test('robots.txt allows the site and names the sitemap', () => {
  const r = read('robots.txt'); assert.match(r, /^User-agent: \*$/m); assert.doesNotMatch(r, /^Disallow: \/$/m); assert.match(r, /^Sitemap: https:\/\/simusites\.com\/sitemap\.xml$/m);
});

test('every sitemap address is a page in the site', () => {
  const urls = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]); assert(urls.length >= 1);
  for (const u of urls) { assert(u.startsWith(SITE), u); assert(fs.existsSync(new URL(local(u), root)), 'file for ' + u); }
  assert.equal(new Set(urls).size, urls.length, 'no duplicates');
});

test('the app page: canonical, Open Graph and a real 1200×630 preview picture', () => {
  const h = read('mvp/index.html'), meta = (k) => (new RegExp(`<meta (?:property|name)="${k}" content="([^"]*)"`).exec(h) || [])[1];
  assert.equal((h.match(/<link rel="canonical"/g) || []).length, 1); assert.match(h, /<link rel="canonical" href="https:\/\/simusites\.com\/mvp\/">/);
  for (const k of ['og:title', 'og:description', 'og:url', 'og:image', 'og:image:alt', 'twitter:card']) assert(meta(k), k);
  const img = meta('og:image'); assert(img.startsWith(SITE)); const png = fs.readFileSync(new URL(local(img), root));
  assert.equal(png.toString('latin1', 1, 4), 'PNG'); assert.equal(png.readUInt32BE(16), 1200); assert.equal(png.readUInt32BE(20), 630);
  assert.match(meta('og:image:alt'), /screening estimate/);
});

test('a site-level 404 page that is not indexed', () => {
  const h = read('404.html'); assert.match(h, /<meta name="robots" content="noindex">/); assert.match(h, /href="\/mvp\/"/);
});
