#!/usr/bin/env bash
# Cloudflare Pages package (2026-12-05, launch plan item 19; prepared, not switched on). Copies every committed file the site
# serves into DIST (default dist/), leaving out what only the repository needs: tests, docs, tools, the server functions (supabase/functions; the SQL files stay,
# the founder setup page links them), workflows
# and the agent notes. GitHub Pages keeps serving the repository as it is; this is only used by the manual Cloudflare workflow.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; DIST="${1:-$ROOT/dist}"
EXCLUDE='^(tests|docs|tools|supabase/functions|\.github|dist)/|^(AGENTS\.md|README\.md|\.gitignore|CNAME)$'
rm -rf "$DIST"; mkdir -p "$DIST"
cd "$ROOT"; git ls-files -z | while IFS= read -r -d '' f; do
  [[ "$f" =~ $EXCLUDE ]] && continue
  mkdir -p "$DIST/$(dirname "$f")"; cp "$f" "$DIST/$f"
done
cp tools/cloudflare/_headers "$DIST/_headers"
echo "dist: $(find "$DIST" -type f | wc -l) files in $DIST"
