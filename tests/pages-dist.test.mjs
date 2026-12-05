// Cloudflare Pages package (2026-12-05, launch plan item 19): tools/build-pages-dist.sh copies every file the site serves, nothing
// only the repository needs, and the _headers file; every local script, style and picture mvp/index.html and the home page name is
// in it; the Cloudflare workflow only runs when started by hand.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'pages-dist-'));
execFileSync('bash', [path.join(root, 'tools/build-pages-dist.sh'), dist], { stdio: 'pipe' });
const has = (f) => fs.existsSync(path.join(dist, f));

test('the package holds the site and leaves out what only the repository needs', () => {
  for (const f of ['index.html', 'mvp/index.html', '404.html', 'robots.txt', 'sitemap.xml', 'simulations/index.html', 'emb/modeler.html', '_headers', 'supabase/appoint-admin.sql']) assert(has(f), f);
  for (const f of ['tests', 'docs', 'tools', '.github', 'supabase/functions', 'AGENTS.md', 'CNAME']) assert(!has(f), f + ' left out');
});

test('every local file the two entry pages load is in the package', () => {
  for (const page of ['index.html', 'mvp/index.html']) {
    const h = fs.readFileSync(path.join(root, page), 'utf8'), dir = path.dirname(page);
    const refs = [...h.matchAll(/(?:src|href)="([^"#:]+?)(?:\?[^"]*)?"/g)].map((m) => m[1]).filter((u) => u && !u.startsWith('//'));
    assert(refs.length > 0, page);
    for (const u of refs) { const f = u.startsWith('/') ? u.slice(1) : path.join(dir, u); if (f.endsWith('/')) continue; assert(has(f), `${page} → ${u}`); }
  }
});

test('the headers file is valid and pages are always revalidated', () => {
  const h = fs.readFileSync(path.join(dist, '_headers'), 'utf8');
  for (const line of h.split('\n')) if (line && !line.startsWith('#')) assert(/^\/\S*$/.test(line) || /^  [A-Za-z-]+: \S/.test(line), line);
  assert.match(h, /\/mvp\/index\.html\n  Cache-Control: no-cache/); assert.match(h, /X-Content-Type-Options: nosniff/);
});

test('the Cloudflare workflow runs only by hand', () => {
  const w = fs.readFileSync(path.join(root, '.github/workflows/cloudflare-pages.yml'), 'utf8');
  assert.match(w, /^on:\n  workflow_dispatch:/m); assert.doesNotMatch(w, /^\s+(push|pull_request|schedule):/m);
});
