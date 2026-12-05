#!/usr/bin/env bash
# Engine validation: sun position (NREL SPA), Sun hours shadows (exact ray-box), Daylight factor (Radiance + an independent integral),
# Outdoor noise (exact line-source integral, ISO 9613-2 screening), Indoor acoustics (ISO 9613-1 air absorption, ray-traced decay),
# climate library (UTCI and SolarCal against pythermalcomfort, irradiation against pvlib's Perez).
# Sun hours against Ladybug (ladybug-core: its sun path and LB Direct Sun Hours step for step).
# Annual daylight sDA/ASE against Radiance daylight coefficients (needs an EPW: $DAYLIGHT_EPW, else downloaded; about 5 min).
# Wind Flow against the AIJ Case A wind tunnel (data downloaded from Zenodo when missing; currently fails, see VALIDATION.md §6).
# Needs: python3 with numpy, pandas, pvlib, pyradiance, pythermalcomfort, ladybug-core; node with playwright; the site served on 8765.
# Known gaps (KNOWN_GAPS, 2026-12-05): a benchmark listed there that finished and wrote "passed": false is reported, not failed.
set -u; cd "$(dirname "$0")"; fail=0
known() { grep -qE "^$1[[:space:]]" KNOWN_GAPS 2>/dev/null; }
judged_fail() { python3 -c 'import json,os,sys; f=sys.argv[1]; sys.exit(0 if os.path.getmtime(f)>=float(sys.argv[2]) and json.load(open(f)).get("passed") is False else 1)' "$1.result.json" "$2" 2>/dev/null; }
report() {   # name, exit status, start time
  if [ "$2" -eq 0 ]; then if known "$1"; then echo "PASSES NOW: remove $1 from KNOWN_GAPS and update VALIDATION.md"; fail=1; else echo "pass"; fi
  elif known "$1" && judged_fail "$1" "$3"; then echo "KNOWN GAP (not met; see KNOWN_GAPS): $(grep -E "^$1[[:space:]]" KNOWN_GAPS | sed -E 's/^[^[:space:]]+[[:space:]]+//')"
  else echo "FAIL"; fail=1; fi
}
for t in sun_position sun_shadow lb_sunhours daylight_df daylight_annual climate_lib; do
  echo "== $t"; s=$(date +%s); python3 "$t.py" > "$t.out.json"; report "$t" $? "$s"
done
echo "== noise_engine"; s=$(date +%s); node noise_engine.cjs; report noise_engine $? "$s"
echo "== wind_aij"; s=$(date +%s); node wind_aij.mjs > wind_aij.out.json; report wind_aij $? "$s"
echo "== room_acoustics"; s=$(date +%s); node room_acoustics.cjs; report room_acoustics $? "$s"
exit $fail
