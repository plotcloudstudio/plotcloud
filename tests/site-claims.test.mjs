// Numbers the public pages state must match the product (2026-12-05): the page description names how many simulations there are;
// it must equal the studies the Simulations page offers (SIMS), so adding or removing a study fails here until the text is updated.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
globalThis.location = { href: 'https://simusites.com/mvp/' };
globalThis.localStorage = { getItem: () => null, setItem() { }, removeItem() { } };
const { SIMS } = await import('../mvp/js/data.js');
const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('the page description counts the simulations there are', () => {
  const d = /<meta name="description" content="([^"]*)"/.exec(read('mvp/index.html'))[1];
  const n = /(\d+) building simulations/.exec(d); assert(n, 'a count in: ' + d);
  assert.equal(+n[1], SIMS.length);
});

test('no other public file states a different count of simulations or studies', () => {
  const files = ['mvp/index.html', 'index.html', 'mvp/js/pages/home-v2.js', 'mvp/js/pages/pricing.js', 'mvp/js/pages/marketing-info.js', 'mvp/js/site-content.js', 'mvp/legal-content.json'];
  for (const f of files) for (const m of read(f).matchAll(/\b(\d{1,3}) (?:building )?(?:simulations|studies|simulation types)\b/g)) assert.equal(+m[1], SIMS.length, f + ': "' + m[0] + '"');
});
