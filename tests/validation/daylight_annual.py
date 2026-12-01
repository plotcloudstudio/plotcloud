"""Annual daylight of the Daylight engine (mvp/js/interior/daylight.js) against Radiance: sDA300/50 % and ASE1000/250 (IES LM-83),
on the test room of daylight_df.py, a year of hourly weather (EPW), occupied hours 08:00-18:00 local standard time.

Test room: 5 m wide, 6 m deep, 2.7 m high, window 3 m wide in the south wall, sill 0.9 m, head 2.1 m; glass tau 0.6;
floor 0.2, walls 0.5, ceiling 0.8, ground 0.15; sensors on a 0.5 m grid on the 0.8 m work plane (120 points, the engine's own
grid, read back from it). No blinds: the engine's daOpen / sdaOpen (blinds open), ASE from direct sun only.

Radiance reference, the Honeybee-Radiance annual-daylight recipe (two-phase daylight coefficients with the direct sun
replaced by exact suns):
  total     = DC_total . S_total  -  DC_direct . S_sun_patches  +  E_sun_exact
  DC_total  rfluxmtx, Tregenza sky (145 patches) + ground hemisphere, room with its reflectances: reference -ab 12 -ad 150000
            -lw 1e-7; also run at -ab 6 -ad 20000 -lw 4e-6 and -ab 8 -ad 60000 -lw 1e-6 to show convergence
  DC_direct rfluxmtx, same receivers, every surface black (glass kept): -ab 1 -ad 150000 -lw 1e-7
  S_total   gendaymtx -m 1 -g 0.15 0.15 0.15 -O0 (Perez all-weather sky with its sun spread over the patches), from epw2wea
  S_sun     gendaymtx -m 1 -d -g 0 0 0 -O0 (the same sun alone, spread over the patches, no ground)
  E_sun     rcontrib -V+ -ab 0, the 4400-ish exact suns of gendaymtx -D (one per daylit hour, 0.533 deg), black scene
ASE: E_sun alone (direct sun only, no reflections, no blinds), >= 1,000 lux for more than 250 occupied hours (LM-83-12).
Illuminance = 179 x (0.265 R + 0.670 G + 0.065 B).

Criteria fixed before running: room sDA within +-5 points (percent of the floor) of Radiance, room ASE within +-5 points.
(The first run used -ab 6 -ad 20000 as the reference and passed the open view by -3.3 points; that reference was not converged,
and against the converged reference the open view fails. The converged setting is kept as the reference.)
Per-point DA300 mean absolute difference and maximum are reported (not pass criteria).
Two cases: an open view, and a building 10 m opposite, 8 m high (0.15 reflectance).

Location from the EPW header; the same latitude, longitude and time zone are given to the engine (it does not read the header).
Hours: EPW hour h covers h-1..h; both sides use its midpoint (epw2wea writes h-0.5; the engine uses index%24 + 0.5) and count
the hours whose midpoint is in [08:00, 18:00): 10 a day, 3,650 a year.

Needs pyradiance (with its Radiance binaries) and node; about 5 minutes on 4 cores. EPW: argument 1, or $DAYLIGHT_EPW, or
~/.cache/simusite/toronto_bishop_tmyx_2007-2021.epw, downloaded from climate.onebuilding.org when missing (Toronto, Billy
Bishop City Airport, TMYx 2007-2021). The EPW is not committed."""
import json, os, subprocess, sys, tempfile, pathlib, math, urllib.request, io, zipfile, hashlib
import numpy as np, pyradiance
HERE = pathlib.Path(__file__).parent
BIN = pathlib.Path(pyradiance.__file__).parent / 'bin'
env = dict(os.environ, PATH=f"{BIN}:{os.environ['PATH']}", RAYPATH=str(pathlib.Path(pyradiance.__file__).parent / 'lib'))
DEFAULT_EPW = pathlib.Path.home() / '.cache/simusite/toronto_bishop_tmyx_2007-2021.epw'
CACHE = pathlib.Path(os.environ.get('DAYLIGHT_RADCACHE', pathlib.Path.home() / '.cache/simusite/radiance'))   # the Radiance results per case
EPW_URL = 'https://climate.onebuilding.org/WMO_Region_4_North_and_Central_America/CAN_Canada/ON_Ontario/CAN_ON_Bishop-Toronto.City.AP.712650_TMYx.2007-2021.zip'
OCC = [8, 18]
TOL_SDA, TOL_ASE = 5.0, 5.0     # points of percent of the floor, fixed before running
# ambient settings for the room's daylight coefficients, increasing accuracy: the last is the reference, the others show convergence
SETTINGS = [(6, 20000, 4e-6), (8, 60000, 1e-6), (12, 150000, 1e-7)]
R0 = dict(width=5.0, depth=6.0, ceil=2.7, win=[1.0, 4.0], sill=0.9, head=2.1, wp=0.8, tau=0.6, rf=0.2, rw=0.5, rc=0.8, ground=0.15)

def run(cmd, **kw):
    return subprocess.run(cmd, capture_output=True, env=env, check=True, **kw)

def get_epw():
    p = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else os.environ.get('DAYLIGHT_EPW', DEFAULT_EPW))
    if not p.exists():
        p.parent.mkdir(parents=True, exist_ok=True)
        z = zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(EPW_URL, timeout=60).read()))
        name = next(n for n in z.namelist() if n.endswith('.epw')); p.write_bytes(z.read(name))
    return p

def poly(mat, name, P): return f"{mat} polygon {name}\n0\n0\n{3*len(P)} " + " ".join(f"{a:.4f} {b:.4f} {c:.4f}" for a, b, c in P) + "\n"
def scene(R, black):
    """Room x 0..W (east), y 0..D (north), window in the wall y = 0 looking south (-y). No ground polygon: the ground is the
    sky matrix's ground hemisphere (reflectance 0.15 x global horizontal), as the engine's uniform ground."""
    W, D, H, (x0, x1), s, h = R['width'], R['depth'], R['ceil'], R['win'], R['sill'], R['head']
    rf, rw, rc = (0, 0, 0) if black else (R['rf'], R['rw'], R['rc'])
    tn = (math.sqrt(0.8402528435 + 0.0072522239 * R['tau'] ** 2) - 0.9166530661) / 0.0036261119 / R['tau']   # Radiance glass transmissivity for tau
    s_ = f"void plastic floor 0 0 5 {rf} {rf} {rf} 0 0\nvoid plastic wallm 0 0 5 {rw} {rw} {rw} 0 0\nvoid plastic ceilm 0 0 5 {rc} {rc} {rc} 0 0\n"
    s_ += f"void glass glazing 0 0 3 {tn:.4f} {tn:.4f} {tn:.4f}\n"
    s_ += poly('floor', 'fl', [(0, 0, 0), (W, 0, 0), (W, D, 0), (0, D, 0)]) + poly('ceilm', 'cl', [(0, 0, H), (0, D, H), (W, D, H), (W, 0, H)])
    s_ += poly('wallm', 'back', [(0, D, 0), (W, D, 0), (W, D, H), (0, D, H)]) + poly('wallm', 'left', [(0, 0, 0), (0, D, 0), (0, D, H), (0, 0, H)]) + poly('wallm', 'right', [(W, 0, 0), (W, 0, H), (W, D, H), (W, D, 0)])
    for i, P in enumerate([[(0, 0, 0), (x0, 0, 0), (x0, 0, H), (0, 0, H)], [(x1, 0, 0), (W, 0, 0), (W, 0, H), (x1, 0, H)], [(x0, 0, 0), (x1, 0, 0), (x1, 0, s), (x0, 0, s)], [(x0, 0, h), (x1, 0, h), (x1, 0, H), (x0, 0, H)]]):
        s_ += poly('wallm', f'front{i}', P)
    s_ += poly('glazing', 'pane', [(x0, 0, s), (x1, 0, s), (x1, 0, h), (x0, 0, h)])
    if R.get('opposite'):
        d, hh, ro = R['opposite']['d'], R['opposite']['h'], 0 if black else 0.15
        s_ += f"void plastic oppm 0 0 5 {ro} {ro} {ro} 0 0\n" + poly('oppm', 'opp', [(-200, -d, 0), (-200, -d, hh), (200, -d, hh), (200, -d, 0)])
    return s_

SKY_RECEIVER = """#@rfluxmtx h=u u=Y
void glow ground_glow 0 0 4 1 1 1 0
ground_glow source ground 0 0 4 0 0 -1 180
#@rfluxmtx h=r1 u=Y
void glow sky_glow 0 0 4 1 1 1 0
sky_glow source sky 0 0 4 0 0 1 180
"""

def read_mtx(b, ncomp=3):
    """Radiance ascii matrix (header, blank line, rows) -> array (rows, cols, ncomp)."""
    txt = b.decode()
    head, _, body = txt.partition('\n\n') if txt.startswith('#?') else ('', '', txt)
    nrows = ncols = None
    for l in head.splitlines():
        if l.startswith('NROWS='): nrows = int(l[6:])
        if l.startswith('NCOLS='): ncols = int(l[6:])
    a = np.array(body.split(), dtype=float)
    if nrows is None: nrows = len(body.strip().splitlines())
    return a.reshape(nrows, -1, ncomp)
lum = lambda a: 179 * (0.265 * a[..., 0] + 0.670 * a[..., 1] + 0.065 * a[..., 2])

def radiance(R, pts, wea, d):
    """-> {setting: hourly illuminance (points, 8760)}, the exact-sun direct illuminance (points, 8760), the sun's direct normal
    and the sky's diffuse horizontal illuminance (lux, 8760): Radiance's Perez efficacy against the EPW's illuminance columns."""
    rays = "".join(f"{x} {y} {R['wp']} 0 0 1\n" for x, y in pts).encode()
    open(f'{d}/sky.rad', 'w').write(SKY_RECEIVER)
    for key, black in [('room', False), ('black', True)]: open(f'{d}/{key}.rad', 'w').write(scene(R, black))
    dcm = lambda key, ab, ad, lw: read_mtx(run(['rfluxmtx', '-I+', '-faa', '-y', str(len(pts)), '-ab', str(ab), '-ad', str(ad), '-lw', str(lw), '-n', str(os.cpu_count() or 1), '-', f'{d}/sky.rad', f'{d}/{key}.rad'], input=rays).stdout)  # (points, 146, 3)
    rot = ['-r', str(R['rot'])] if R.get('rot') else []                           # the sky turned about the zenith (the room's window then faces another way)
    S_tot = read_mtx(run(['gendaymtx', '-m', '1', *rot, '-g', '0.15', '0.15', '0.15', '-O0', wea]).stdout)            # (146, 8760, 3)
    S_sun = read_mtx(run(['gendaymtx', '-m', '1', *rot, '-d', '-g', '0', '0', '0', '-O0', '-D', f'{d}/suns.rad', '-M', f'{d}/suns.mod', wea]).stdout)
    mods = open(f'{d}/suns.mod').read().split()
    open(f'{d}/sun.oct', 'wb').write(run(['oconv', f'{d}/suns.rad', f'{d}/black.rad']).stdout)
    o = run(['rcontrib', '-I+', '-faa', '-h', '-V+', '-ab', '0', '-lw', '1e-6', '-dj', '0', '-ds', '0', '-dc', '1', '-dt', '0', '-n', str(os.cpu_count() or 1), '-M', f'{d}/suns.mod', f'{d}/sun.oct'], input=rays).stdout
    hours = [int(m[5:]) // 60 for m in mods]                                       # solar<minutes of the year> -> hour index
    E_sun = np.zeros((len(pts), 8760)); E_sun[:, hours] = lum(np.array(o.split(), dtype=float).reshape(len(pts), len(mods), 3))  # -V+: contributions
    sub = lum(np.einsum('pkc,khc->phc', dcm('black', 1, SETTINGS[-1][1], SETTINGS[-1][2]), S_sun))   # the patch sun seen directly, to remove
    E = {f'-ab {ab} -ad {ad} -lw {lw:g}': lum(np.einsum('pkc,khc->phc', dcm('room', ab, ad, lw), S_tot)) - sub + E_sun for ab, ad, lw in SETTINGS}
    om = 2 * math.pi * (1 - math.cos(math.radians(0.533 / 2))); dni = np.zeros(8760)
    for blk, h in zip(open(f'{d}/suns.rad').read().split('void light ')[1:], hours): dni[h] = 179 * float(blk.split()[5]) * om
    # the sky's diffuse horizontal illuminance (sun removed), at an upward sensor far from the room, 50 m up: nothing above its horizon
    up = read_mtx(run(['rfluxmtx', '-I+', '-faa', '-y', '1', '-ab', '1', '-ad', '200000', '-lw', '1e-7', '-', f'{d}/sky.rad', f'{d}/black.rad'], input=b"2.5 -2000 50 0 0 1\n").stdout)
    dhi = lum(np.einsum('pkc,khc->phc', up, S_tot - S_sun))[0]
    return E, E_sun, dni, dhi

def epw_info(p):
    h = open(p).readline().split(',')
    rows = [l.split(',') for l in open(p).read().splitlines()[8:8 + 8760]]
    col = lambda c: np.array([float(r[c]) for r in rows])
    dni, dhi = col(17), col(18)
    return dict(name=h[1], lat=float(h[6]), lon=float(h[7]), tz=float(h[8])), np.where(dni >= 999990, np.nan, dni), np.where(dhi >= 999990, np.nan, dhi)

def main():
    epw = get_epw(); loc, dni_epw, dhi_epw = epw_info(epw)
    hod = (np.arange(8760) % 24) + 0.5; occ = (hod >= OCC[0]) & (hod < OCC[1]); n_occ = int(occ.sum())
    # diagnostic hours: the sunniest occupied winter hour (Dec/Jan, by direct normal), the sunniest June hour, the brightest overcast hour
    doy = np.arange(8760) // 24; win = occ & ((doy < 31) | (doy >= 334)); jun = occ & (doy >= 151) & (doy < 181); ovc = occ & (np.nan_to_num(dni_epw) == 0)
    diag = {'clear winter': int(np.nanargmax(np.where(win, dni_epw, -1))), 'clear June': int(np.nanargmax(np.where(jun, dni_epw, -1))), 'overcast': int(np.nanargmax(np.where(ovc, dhi_epw, -1)))}
    # the third case (2026-12-01), added with the hourly split flux to check it on a room it was not developed on: the window
    # faces west (Radiance: the sky turned 90 degrees anticlockwise about the zenith, so the south-facing pane sees the west sky;
    # the engine: plan north turned -90 degrees); its ASE agreeing is the check that both turned the same way
    CASES = [('room, open view', {}), ('room, building 10 m opposite, 8 m high', {'opposite': {'d': 10.0, 'h': 8.0}}), ('room facing west, open view', {'rot': 90, 'north': -90}),
             # the fourth (2026-12-01), set as a hold-out after the method was settled on the first three. Its first run (sDA +5.8, the back
             # of the room too bright) was seen before the last changes (the floor's own first light, walls in four bands, the light over
             # the work plane traced to the walls it reaches, view factors cut up near the spot), made for the grid dependence found then,
             # so it is no longer a clean hold-out
             ('room facing north, darker walls (0.3), wider window', {'rot': 180, 'north': 180, 'rw': 0.3, 'win': [0.5, 4.5], 'sill': 0.8, 'head': 2.3})]
    report, ok = [], True
    with tempfile.TemporaryDirectory() as d:
        run(['epw2wea', str(epw), f'{d}/w.wea']); wea = f'{d}/w.wea'
        for name, extra in CASES:
            R = dict(R0, **extra)
            args = dict(room=R, epw=str(epw), loc=dict(name=loc['name'], lat=loc['lat'], lon=loc['lon'], tz=loc['tz']), occ=OCC, spacing=0.5, bearings=720, hours=list(diag.values()))
            eng = json.loads(subprocess.run(['node', str(HERE / 'daylight_annual_engine.cjs'), json.dumps(args)], capture_output=True, text=True, check=True).stdout)
            pts = [(p['x'], p['y']) for p in eng['points']]
            ck = CACHE / (hashlib.sha1(json.dumps([R, pts, SETTINGS, str(epw)], sort_keys=True).encode()).hexdigest()[:16] + '.npz')
            if ck.exists():                                                   # the reference does not change with the engine: kept between runs
                z = np.load(ck); Es = {k[2:]: z[k] for k in z.files if k.startswith('E:')}; E_sun, dni_rad, dhi_rad = z['sun'], z['dni'], z['dhi']
            else:
                Es, E_sun, dni_rad, dhi_rad = radiance(R, pts, wea, d); CACHE.mkdir(parents=True, exist_ok=True)
                np.savez_compressed(ck, sun=E_sun, dni=dni_rad, dhi=dhi_rad, **{'E:' + k: v for k, v in Es.items()})
            da_e = np.array([p['da'] for p in eng['points']]); ase_h_e = np.array([p['ase_hours'] for p in eng['points']])
            sda_e, ase_e = 100 * (da_e >= 0.5).mean(), 100 * (ase_h_e > 250).mean()
            ase_h_r = (E_sun[:, occ] >= 1000).sum(1); ase_r = 100 * (ase_h_r > 250).mean()
            conv = {k: dict(sDA=round(100 * float(((E[:, occ] >= 300).sum(1) / n_occ >= 0.5).mean()), 1), DA_mean=round(100 * float(((E[:, occ] >= 300).sum(1) / n_occ).mean()), 1)) for k, E in Es.items()}
            ref = list(Es)[-1]; E = Es[ref]                                   # the most accurate setting is the reference
            da_r = (E[:, occ] >= 300).sum(1) / n_occ; sda_r = 100 * (da_r >= 0.5).mean()
            p_sda, p_ase = abs(sda_e - sda_r) <= TOL_SDA, abs(ase_e - ase_r) <= TOL_ASE; ok &= p_sda and p_ase
            dd = 100 * (da_e - da_r); ia = int(np.argmax(np.abs(dd)))
            band = lambda y: np.array([abs(p[1] - y) < 1e-3 for p in pts])
            ys = sorted(set(round(y, 2) for _, y in pts))
            rows = [dict(depth=y, da_engine=round(100 * float(da_e[band(y)].mean()), 1), da_radiance=round(100 * float(da_r[band(y)].mean()), 1),
                         ase_hours_engine=round(float(ase_h_e[band(y)].mean())), ase_hours_radiance=round(float(ase_h_r[band(y)].mean()))) for y in ys]
            lux_e = np.array([p['lux'] for p in eng['points']])                # (points, diag hours)
            hourly = {}
            for j, (lab, h) in enumerate(diag.items()):
                hourly[lab] = dict(hour_of_year=h, epw_dni_lux=float(dni_epw[h]), epw_dhi_lux=float(dhi_epw[h]),
                    by_depth=[dict(depth=y, engine=round(float(lux_e[band(y), j].mean())), radiance=round(float(E[band(y), h].mean()))) for y in (0.75, 2.25, 3.25, 4.25, 5.25)])
            m = occ & (dni_rad > 0) & ~np.isnan(dni_epw)
            report.append(dict(case=name, points=len(pts), grid=dict(spacing=eng['spacing'], bearings=eng['bearings']), radiance_reference=ref,
                sDA300_50=dict(engine=round(sda_e, 1), radiance=round(sda_r, 1), diff_points=round(sda_e - sda_r, 1), tolerance=TOL_SDA, passed=bool(p_sda)),
                ASE1000_250=dict(engine=round(ase_e, 1), radiance=round(ase_r, 1), diff_points=round(ase_e - ase_r, 1), tolerance=TOL_ASE, passed=bool(p_ase)),
                DA300_per_point=dict(mean_abs_diff_points=round(float(np.abs(dd).mean()), 1), mean_diff_points=round(float(dd.mean()), 1), max_abs_diff_points=round(float(np.abs(dd).max()), 1), max_at=[pts[ia][0], pts[ia][1]],
                                     engine_mean=round(100 * float(da_e.mean()), 1), radiance_mean=round(100 * float(da_r.mean()), 1),
                                     points_within_10_of_50=dict(engine=int((np.abs(da_e - 0.5) < 0.1).sum()), radiance=int((np.abs(da_r - 0.5) < 0.1).sum()))),
                ASE_hours_per_point=dict(mean_abs_diff=round(float(np.abs(ase_h_e - ase_h_r).mean()), 1), engine_mean=round(float(ase_h_e.mean()), 1), radiance_mean=round(float(ase_h_r.mean()), 1)),
                radiance_convergence=conv, product_fine_level=eng['product_fine'], by_depth=rows, hourly_diagnosis=hourly,
                diagnostics=dict(occupied_hours=n_occ, sun_dni_radiance_over_epw_occupied=round(float(np.nansum(dni_rad[m]) / np.nansum(dni_epw[m])), 3),
                                 sky_dhi_radiance_over_epw_occupied=round(float(np.nansum(dhi_rad[occ & ~np.isnan(dhi_epw)]) / np.nansum(dhi_epw[occ])), 3))))
    out = dict(method='Honeybee-Radiance annual-daylight recipe (two-phase DC + exact suns); IES LM-83-12 sDA300/50 % (no blinds) and ASE1000/250 (direct sun only)',
               epw=dict(file=epw.name, **loc), occupied=f'{OCC[0]:02d}:00-{OCC[1]:02d}:00 local standard time, {n_occ} h',
               radiance_params=dict(total=[f'rfluxmtx -ab {a} -ad {b} -lw {c:g}' for a, b, c in SETTINGS], reference='the last (most accurate) setting',
                                    direct=f'rfluxmtx -ab 1 -ad {SETTINGS[-1][1]} -lw {SETTINGS[-1][2]:g} (black room)', sun='rcontrib -V+ -ab 0 -dj 0 -ds 0 (exact suns, black room)',
                                    sky='gendaymtx -m 1 -g 0.15 -O0 (Tregenza 145 + ground)', sun_patches='gendaymtx -m 1 -d -g 0 -O0'),
               tolerances=dict(sDA=f'+-{TOL_SDA} points', ASE=f'+-{TOL_ASE} points'), cases=report, passed=bool(ok))
    json.dump(out, open(HERE / 'daylight_annual.result.json', 'w'), indent=1)
    print(json.dumps(out, indent=1)); sys.exit(0 if ok else 1)

if __name__ == '__main__':
    main()
