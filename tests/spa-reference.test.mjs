// Sun position reference (30 November 2026): sunPosition() in mvp/js/environment/analysis.js (the NOAA / Meeus low-precision solar
// equations, used by Sun hours, the solar envelope and the sky-view sun paths) against the NREL Solar Position Algorithm test case
// (Reda & Andreas 2008, "Solar Position Algorithm for Solar Radiation Applications", NREL/TP-560-34302, Table A4.1;
// https://midcdmz.nrel.gov/spa/): 17 October 2003, 12:30:30 local time, UTC −7, latitude 39.742476°, longitude −105.1786°,
// elevation 1830.14 m, pressure 820 mbar, temperature 11 °C, ΔT 67 s.
// SPA reference output: topocentric azimuth 194.34024°, topocentric zenith 50.11162° (refraction applied), equation of time
// 14.641503 min. The engine does not apply atmospheric refraction, so the refraction is put back here with SPA's own formula
// (Reda & Andreas eq. 42): Δe = (P/1010)·(283/(273 + T))·1.02 / (60·tan(e0 + 10.3/(e0 + 5.11))) → ≈ 0.0163°, giving a geometric
// zenith of ≈ 50.12795°. SPA's values are topocentric; the engine's are geocentric — the solar parallax (8.794″·sin z ≈ 0.0019° at
// this zenith) is inside the tolerance. ΔT (67 s) moves the sun's ecliptic longitude by < 0.001° and is ignored by the engine.
// Tolerance 0.01° on angles; for the equation of time the same 0.01° of hour angle = 0.04 min.
import test from 'node:test'; import assert from 'node:assert/strict';
const { sunPosition } = await import('../mvp/js/environment/analysis.js');
const rad = Math.PI / 180;

test('NREL SPA reference case, 17 October 2003 12:30:30 MST, Golden CO', () => {
  const r = sunPosition(2003, 10, 17, 12 + 30 / 60 + 30 / 3600, 39.742476, -105.1786, -7);
  const zRef = 50.11162, azRef = 194.34024, eotRef = 14.641503, P = 820, T = 11;
  let e0 = 90 - zRef; for (let k = 0; k < 5; k++) { const de = (P / 1010) * (283 / (273 + T)) * 1.02 / (60 * Math.tan((e0 + 10.3 / (e0 + 5.11)) * rad)); e0 = 90 - zRef - de; }   // solve e = e0 + Δe(e0) for the true elevation e0
  const zGeo = 90 - e0, zEng = 90 - r.alt;
  console.log(`refraction ${(zGeo - zRef).toFixed(5)}°; zenith expected ${zGeo.toFixed(5)}°, engine ${zEng.toFixed(5)}°; azimuth expected ${azRef}°, engine ${r.az.toFixed(5)}°; EoT expected ${eotRef} min, engine ${r.eot.toFixed(6)} min`);
  assert.ok(Math.abs(zGeo - 50.12795) < 2e-4, 'refraction recomputed as quoted');
  assert.ok(Math.abs(zEng - zGeo) <= 0.01, `zenith ${zEng} vs ${zGeo}`);
  assert.ok(Math.abs(r.az - azRef) <= 0.01, `azimuth ${r.az} vs ${azRef}`);
  assert.ok(Math.abs(r.eot - eotRef) <= 0.04, `equation of time ${r.eot} vs ${eotRef}`);
});
