// The import maps in mvp/index.html (2026-12-05): unique keys, and every versioned alias points at the current version of its own
// file, so an old cached module address loads the one current module, not a second copy. A token-conflict script once renamed
// alias keys into duplicates; this keeps that from reaching main again. IMPORTMAP_HTML=path checks another copy.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(process.env.IMPORTMAP_HTML || new URL('../mvp/index.html', import.meta.url), 'utf8');
const maps = [...html.matchAll(/<script type="importmap">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const importKeys = (src) => { const a = src.indexOf('"imports":{'), b = src.indexOf('}', a); return [...src.slice(a, b).matchAll(/"([^"]+)":"/g)].map((m) => m[1]); };

test('every import map parses, with unique keys', () => {
  assert(maps.length >= 1, 'an import map');
  for (const src of maps) {
    const raw = importKeys(src), dup = [...new Set(raw.filter((k, i) => raw.indexOf(k) !== i))];
    assert.deepEqual(dup, [], 'duplicate keys: ' + dup.join(', '));
    assert.equal(raw.length, Object.keys(JSON.parse(src).imports).length);
  }
});
test('a versioned alias points at the current version of its own file', () => {
  for (const src of maps) {
    const imp = JSON.parse(src).imports, plain = Object.fromEntries(Object.entries(imp).filter(([k]) => !k.includes('?v=')));
    for (const [k, v] of Object.entries(imp)) {
      if (!k.includes('?v=')) continue; const base = k.split('?v=')[0];
      assert.equal(v.split('?v=')[0], base, `${k} → ${v}: another file`);
      if (plain[base]) assert.equal(v, plain[base], `${k} → ${v}, but ${base} is now ${plain[base]}`);
    }
  }
});
