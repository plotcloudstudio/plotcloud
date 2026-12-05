#!/usr/bin/env bash
# Full serial regression (the list in tests/regression-list.txt), one test at a time, against a local static server.
# Usage (from the repository root):  bash tests/run-regression.sh [OUT_DIR] [test ...]
#   OUT_DIR defaults to /tmp/simusite-regression; results go to OUT_DIR/sum.txt ("<exit code> <test>"), logs to OUT_DIR/<test>.log.
#   Tests already in sum.txt are skipped, so a run can be resumed; delete sum.txt to start again.
#   With test names after OUT_DIR only those run. A browser test is tests/<name>.cjs, a unit test tests/<name>.test.mjs.
# Env: PORT (8774), CHROMIUM_PATH (the pre-installed Chromium when present), TIMEOUT per test in seconds (1200),
#   SHARD=i/N runs only every N-th test of the list starting at i (0-based), as CI does in .github/workflows/regression.yml.
#   RETRY=1 runs a failed test once more (CI's slow runners); both runs are listed in OUT_DIR/retried.txt and the summary.
set -u
ROOT=$(cd "$(dirname "$0")/.." && pwd); cd "$ROOT"
OUT=${1:-/tmp/simusite-regression}; shift || true; mkdir -p "$OUT"; F=$OUT/sum.txt
PORT=${PORT:-8774}; TIMEOUT=${TIMEOUT:-1200}
if [ -z "${CHROMIUM_PATH:-}" ]; then CHROMIUM_PATH=$(ls -d /opt/pw-browsers/chromium-*/chrome-linux64/chrome 2>/dev/null | head -1); fi
export CHROMIUM_PATH TEST_BASE=http://127.0.0.1:$PORT SHOT_DIR=$OUT
if ! curl -s -o /dev/null "http://127.0.0.1:$PORT/mvp/"; then
  nohup setsid python3 -m http.server "$PORT" --bind 127.0.0.1 > "$OUT/server.log" 2>&1 &
  for i in $(seq 1 30); do curl -s -o /dev/null "http://127.0.0.1:$PORT/mvp/" && break; sleep 1; done
fi
TESTS=("$@"); [ ${#TESTS[@]} -eq 0 ] && mapfile -t TESTS < <(grep -v '^\s*$' tests/regression-list.txt)
if [ -n "${SHARD:-}" ]; then i=${SHARD%/*}; n=${SHARD#*/}; SEL=(); for k in "${!TESTS[@]}"; do [ $((k % n)) -eq "$i" ] && SEL+=("${TESTS[$k]}"); done; TESTS=("${SEL[@]}"); fi
for t in "${TESTS[@]}"; do
  grep -q " $t$" "$F" 2>/dev/null && continue
  f=tests/$t.cjs; [ -f "$f" ] || f=tests/$t.test.mjs
  if [ ! -f "$f" ]; then echo "127 $t" >> "$F"; continue; fi
  timeout "$TIMEOUT" node "$f" > "$OUT/$t.log" 2>&1; rc=$?
  if [ "$rc" -ne 0 ] && [ "${RETRY:-0}" = 1 ]; then
    # one more run (CI only): the log of the failed run is kept, and a pass on the second run is listed in retried.txt
    mv "$OUT/$t.log" "$OUT/$t.first-run.log"; timeout "$TIMEOUT" node "$f" > "$OUT/$t.log" 2>&1; rc2=$?
    echo "$rc -> $rc2 $t" >> "$OUT/retried.txt"; rc=$rc2
  fi
  echo "$rc $t" >> "$F"
done
echo DONE >> "$F"
n=$(grep -c '^[0-9]' "$F"); bad=$(grep '^[0-9]' "$F" | grep -vc '^0 ')
echo "regression: $n tests, $bad failed ($F)"; grep '^[0-9]' "$F" | grep -v '^0 ' || true
if [ -s "$OUT/retried.txt" ]; then echo "run twice (first exit -> second exit):"; cat "$OUT/retried.txt"; fi
[ "$bad" -eq 0 ]
