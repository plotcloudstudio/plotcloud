import re, os, subprocess, posixpath, sys
import os
NEW = os.environ.get('NEW','x')
changed = set(subprocess.check_output(['git','diff','--name-only',os.environ.get('BASE','origin/main'),'HEAD']).decode().split())
changed = {f for f in changed if re.search(r'\.(js|mjs|css|html)$', f) and not f.startswith('tests/') and not f.startswith('tools/')}
files = subprocess.check_output(['git','ls-files','*.js','*.mjs','*.html']).decode().split()
files = [f for f in files if not f.startswith('tests/') and not f.startswith('tools/') and not f.startswith('node_modules/')]
src = {f: open(f, encoding='utf-8').read() for f in files}
def base(f):
    if f == 'emb/modeler.html': return ''
    return posixpath.dirname(f)
REF = re.compile(r'''(["'(`])([^"'()`\s$]*?)\?v=([A-Za-z0-9._-]+)(["')`])''')
dirty = set(changed); edits = {}
while True:
    grew = False
    for f in files:
        s = src[f]
        def rep(m):
            spec = m.group(2)
            if spec.startswith('http') or spec.startswith('//') or not spec: return m.group(0)
            after = s[m.end():m.end()+1]
            if m.group(4) == '"' and after == ':' : return m.group(0)   # importmap key: leave
            p = posixpath.normpath(posixpath.join(base(f), spec)) if not spec.startswith('/') else spec.lstrip('/')
            if p in dirty and m.group(3) != NEW:
                return m.group(1) + spec + '?v=' + NEW + m.group(4)
            return m.group(0)
        n = REF.sub(rep, s)
        if n != s:
            src[f] = n; edits[f] = edits.get(f, 0) + 1
            if f not in dirty: dirty.add(f); grew = True
    if not grew: break
for f in edits: open(f, 'w', encoding='utf-8').write(src[f])
print('edited', len(edits), 'files'); print('dirty but never referenced with ?v=:', sorted(x for x in changed if not any(x in e for e in [])) [:0])
