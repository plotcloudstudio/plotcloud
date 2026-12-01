---
id: report-daylight
sim: daylight
published: 2026-11-20
publishedText: 20 November 2026
auditText: 1 December 2026
title: Climate-based daylight screening in the browser: sDA, ASE and daylight factor from a 145-patch sky, checked against Radiance
type: Method and data report
summary: How the Daylight study computes spatial daylight autonomy, annual sun exposure and daylight factor; where its sky models, glass model, reflectances and thresholds come from; its agreement with Radiance for the daylight factor and for annual sDA and ASE; and the limits of its room radiosity for inside reflections and its fallback weather.
image: img/home/daylight.webp
imageAlt: Daylight autonomy over a floor plan, brighter near windows
code: mvp/js/interior/daylight.js, mvp/js/workspace-chrome.js
tests: tests/workspace-deepen-1.cjs, tests/validation/daylight_df.py, tests/validation/daylight_engine.cjs, tests/validation/daylight_annual.py, tests/validation/daylight_annual_engine.cjs, tests/daylight-blinds.test.mjs, tests/shared-conditions.cjs
keywords:
- Daylight
- Spatial daylight autonomy
- Annual sunlight exposure
- Daylight factor
- Radiance
- Split-flux method
- Radiosity
- Perez sky
highlights:
- Since 1 December 2026, sky light is computed from 145 Tregenza patches with the Perez all-weather luminance distribution, and the hour's illuminance comes from the weather file's irradiance through the Perez luminous efficacy, as Radiance's gendaymtx does.
- Since 1 December 2026, light reflected inside each room comes from a coarse radiosity of its floor, ceiling and walls, so it falls off away from the window; the daylight factor keeps the BRE split-flux formula.
- After adding angle-dependent glass transmission, the daylight factor agrees with Radiance within max(0.5 points, 25 %) at every test point.
- sDA (300 lux, 50 % of occupied hours) and ASE (1,000 lux, 250 h) follow IES LM-83; since 23 November 2026 blinds close as LM-83-12 describes, and sDA is reported with and without them.
- Against an annual Radiance simulation (two-phase daylight coefficients with exact suns, Toronto weather) in four test rooms, the daylight autonomy at single points is now 1.0 to 1.4 points off on average (6.4 to 14.6 before) and ASE within 2 points; sDA is within 2 points in three rooms and 6.7 points low in the open south room, outside the ±5-point tolerance, because many of its points sit near the 50 % line.
- Without a weather file the study falls back to a synthetic year with random cloud, which should be labelled as such.
---
# Abstract

Daylight metrics have moved from the static daylight factor to climate-based metrics computed over a year of weather [1, 2]. SimuSite's Daylight study computes, on a grid over the work plane of each level, spatial daylight autonomy (sDA300/50 %), annual sunlight exposure (ASE1000/250 h) as defined in IES LM-83 [3], the daylight factor under a CIE overcast sky [4], and the LEED v4.1 option 2 illuminance check [5]. Sky light is computed by tracing horizontal bearings through the plan to find the visible sky in each of 145 Tregenza patches [6], weighting each patch by a luminance distribution that blends the CIE clear sky [4] and the Moon–Spencer overcast sky [7] according to the hour's Perez sky clearness [8], and passing it through clear glass with Fresnel angular transmission. Inter-reflected light is added by the BRE split-flux formula [9, 10]. This report documents each step, the provenance of all parameters, and the validation of the daylight factor against Radiance [11]: after the glass model was corrected, the engine agrees within max(0.5 percentage points, 25 %) at every point of two test rooms, with a remaining positive bias at the back of rooms caused by the uniform split-flux term. An annual comparison with Radiance (two-phase daylight coefficients with exact suns, Toronto weather) puts ASE within 1 point in both rooms and sDA without blinds within 1 point in the obstructed room, but 8 points low in the open room, outside the ±5-point tolerance set in advance; the split-flux term, which follows horizontal rather than window illuminance, is the main cause. Two issues are flagged: blinds are not modelled, which makes sDA and ASE optimistic relative to LM-83's procedure, and when no weather file is available the study uses a synthetic year with random cloud cover.

# Body

## 1. Introduction

The daylight factor (DF), the ratio of indoor to outdoor horizontal illuminance under an overcast sky, has been used for decades because it is independent of orientation and climate [1]. Its independence is also its weakness: it says nothing about sunlight, glare or the actual amount of daylight over a year. Climate-based daylight modelling (CBDM) addresses this by computing illuminance for every daylit hour of a weather year [1, 2]. IES LM-83 standardised two such metrics: sDA300/50 %, the share of floor area that receives at least 300 lux for at least half of the occupied hours, and ASE1000/250, the share receiving more than 1,000 lux of direct sunlight for more than 250 occupied hours [3]. LEED v4.1 credits daylight with these metrics or with a simpler point-in-time illuminance check [5]. Reference CBDM tools such as Radiance with the daylight-coefficient or three-phase methods [11] are too slow for interactive browser use; SimuSite therefore uses a simplified but physically structured method and validates it where possible.

## 2. Method

### 2.1. Geometry

The level's walls, windows (sill and head heights), furniture and the outdoors are rasterised. From each sensor point on the work plane (0.8 m by default), horizontal rays are cast on equally spaced compass bearings. Walls 2 m or taller stop a ray; glazing lets it pass between sill and head; past the outermost pane, buildings outside cut the bottom of the visible sky. For each bearing, the range of altitudes at which sky is visible is kept, and daylight coefficients (horizontal illuminance per unit luminance of each patch, ∫∫ sin a cos a da dφ over the visible part) are summed per patch.

### 2.2. Sky and sun

The sky is divided into Tregenza's 145 patches [6]. For each hour, patch luminances are set so that the sky produces the hour's diffuse horizontal illuminance, with the relative distribution of the Perez all-weather sky [8]: its five parameters come from the hour's sky clearness ε and brightness Δ through the coefficients of [8] (table 1, equations 1 and 6–8), as in Radiance's gendaymtx [18]. Direct sun is added at its own angle of incidence on the glass if the sun's bearing and altitude fall in the visible range. With an EPW file, direct normal and diffuse horizontal illuminance come from the file's irradiance through the Perez luminous efficacy model [19] (table 4, equations 7 and 8, precipitable water from a dew point of 11 °C as gendaymtx assumes), again as gendaymtx does; the file's own illuminance columns are used only when its irradiance is missing [12]. Until 1 December 2026 the sky blended the CIE clear sky and the Moon–Spencer overcast distribution [4, 7] by ε, and the illuminance was read from the file's illuminance columns; under a bright overcast sky that gave a point near the window 63 % of Radiance's illuminance, and the file's columns put that hour at 88 lm/W against 112 lm/W from the model. The daylight factor uses the CIE overcast sky with no sun.

### 2.3. Glass

Clear glass transmission depends on the angle of incidence. The engine models a single pane of refractive index 1.52 with Fresnel reflection at both faces, multiple internal reflections and absorption along the oblique path, as Radiance's `glass` material does [11], scaled so that transmission at normal incidence equals the user's value (0.6 by default).

### 2.4. Inter-reflections

Light reflected inside the room is estimated with the BRE split-flux formula [9, 10]: IRC = τ W / (A (1 − R)) × (C R_fw + 5 R_cw), with W the glazed area, A the total internal surface area, R its area-weighted mean reflectance, R_fw and R_cw the mean reflectances of the lower and upper parts of the room, and C a coefficient that falls with the angle of external obstruction (39 at 0°, 35 at 10°, 31 at 20°, 25 at 30°, 20 at 40°, 14 at 50°, 10 at 60°, 7 at 70°, 5 at 80°) [9, 10]. This is still how the daylight factor is computed (it is defined under the CIE overcast sky, for which the coefficients were made).

For the hours of the year (sDA, ASE's companion illuminance, the 300–3,000 lux check and the section), since 1 December 2026 each room is solved as a coarse radiosity [20]: about 60 floor and 60 ceiling cells and the walls in four bands (below the work plane and three above it), with the reflectances of the study. The first light on each element is found per basis (each of the 145 sky patches, the ground and the obstruction): on the floor, what a point at floor level in each cell sees through the panes; on the walls, the remainder of what comes in through the panes, followed from points on each pane in the patch's directions across the plan to the wall it meets and the height it has come down to; on the ceiling, the ground's light, spread as each cell sees the panes. The inter-reflections are then solved once per basis, B = (I − ρF)⁻¹ ρE₀, with point-to-area view factors between the elements (no shading inside the room, each row closed to 1). A sensor point takes Σ F·B from the ceiling and walls above it, with elements near it cut into pieces. The sun is put into the sky patch that contains it for its reflected light, as Radiance's two-phase method does [17]. To keep the year fast, each room's point coefficients are reduced to their 16 leading directions (the results change by less than 0.3 points). A building opposite is given the luminance of its face towards the window (lit by the sky in front of it, the ground and the sun only when the sun is on that side, reflectance 0.15) rather than that of sunlit open ground. The cost is about 1.5 to 3 times the earlier run time.

### 2.5. Metrics

Over occupied hours (8:00–18:00 by default, as in LM-83 [3]) the study counts, per point, hours at or above 300 lux (sDA) and hours with direct sun at or above 1,000 lux (ASE), and reports the share of regularly occupied floor meeting sDA300/50 % and exceeding ASE1000/250. LEED option 2 checks 300–3,000 lux at 9:00 and 15:00 on the equinox [5].

**Blinds (added 23 November 2026).** LM-83-12 computes sDA with operable blinds: in any analysis hour in which more than 2 % of the analysis points receive direct sunlight of 1,000 lux or more, the blinds close [3, 15]. When BSDF data are not available, LM-83-12 section 2.2.7 models closed white louvre blinds (reflectance above 80 %) as a 20 % diffuse transmittance for both sunlight and skylight, and a shade of unknown transmittance as 5 % diffuse with no specular transmission [3, 16]. The study implements the trigger exactly: for every occupied hour it counts the points whose direct-sun illuminance (the same quantity ASE uses) reaches 1,000 lux, and closes the blinds of the level in that hour if the count exceeds 2 % of the points. With the blinds closed, the illuminance at a point is taken as the blind transmittance times the hour's illuminance without the sun patch. This omits the sunlight the blind diffuses into the room, so the reported value is a lower bound; the sDA without blinds, which the study also reports, is an upper bound, and an LM-83 sDA lies between them. ASE is counted with the blinds open, because it measures the direct sun that triggers them. The blinds are operated as one group per level; LM-83 users often group them by facade or zone [15], which would shut fewer hours.

## 3. Parameters and their sources

Table 1. Inputs and constants of the Daylight study.

| Parameter | Value | Source | Audit status |
|---|---|---|---|
| Sky subdivision | 145 patches | Tregenza [6] | Sourced |
| Clear-sky luminance distribution | CIE clear sky gradation and indicatrix | CIE S 011 [4] | Sourced |
| Overcast distribution | (1 + 2 sin θ)/3 | Moon & Spencer [7]; CIE overcast [4] | Sourced |
| Clear/overcast blend | By Perez clearness ε, weight (ε − 1)/5.2 clamped to 0–1 | Perez ε [8]; the linear weighting is the engine's | Flagged: a pragmatic blend, not a published sky model (Perez all-weather would be the reference) |
| Synthetic clear-sky illuminance (no EPW) | E_b = 127,500 exp(−0.21 m); E_d = 800 + 15,500 √sin a; overcast 300 + 21,000 sin a | IES Lighting Handbook daylight availability formulae [13]; air mass after Kasten & Young [14] | Sourced |
| Synthetic weather year (no EPW) | Seeded random cloud cover | Engine design | Flagged: not weather data; results must be labelled "no weather file" |
| Glass | n = 1.52, Fresnel, τ_n = 0.6 default | Radiance `glass` [11] | Sourced, validated |
| Reflectances | Floor 0.2, walls 0.5, ceiling 0.8 | Typical design values for light interiors | Assumption, editable; real finishes should be entered |
| Split-flux coefficient C | 39 … 5 by obstruction angle | Hopkinson, Longmore & Petherbridge; BRE [9, 10] | Sourced |
| Work plane | 0.8 m | Common practice for desk height | Sourced default |
| Occupied hours | 8:00–18:00 | IES LM-83 [3] | Sourced |
| sDA / ASE thresholds | 300 lux, 50 %; 1,000 lux, 250 h | IES LM-83 [3]; LEED v4.1 [5] | Sourced |
| Blinds | Close when > 2 % of points get ≥ 1,000 lux direct sun; closed: 20 % (white louvres, default), 5 % (unknown shade) or none | IES LM-83-12, trigger and section 2.2.7 [3, 15, 16] | Sourced trigger and transmittances; closed-blind light omits diffused sunlight, so sDA with blinds is a lower bound (added 23 November 2026) |

## 4. Verification

The daylight factor was validated against Radiance 5 (gensky −c CIE overcast sky, oconv, rtrace with up to 200,000 ambient samples) through pyradiance, and against an independent numerical integral of the overcast sky through the opening (`tests/validation/daylight_df.py`). Test room 5 × 6 × 2.7 m, window 3 m wide from 0.9 to 2.1 m, glass 0.6, reflectances floor 0.2, walls 0.5, ceiling 0.8, ground 0.15; sensors on the centre line 0.5–5.5 m from the window; one open case and one with a building 8 m high 10 m away. Tolerances fixed in advance: sky component within max(0.2 points, 10 %), DF within max(0.5 points, 25 %).

Table 2. Daylight factor, engine against Radiance, open view (from `mvp/VALIDATION.md`).

| Depth | Sky through glass, engine / Radiance | DF engine / Radiance | Difference |
|---|---|---|---|
| 0.5 m | 14.73 / 14.82 | 15.36 / 15.31 | +0.05 pts |
| 1.5 m | 4.46 / 4.46 | 5.08 / 5.05 | +0.03 pts |
| 2.5 m | 1.42 / 1.41 | 2.05 / 1.98 | +0.07 pts |
| 3.5 m | 0.57 / 0.56 | 1.20 / 1.07 | +0.13 pts |
| 4.5 m | 0.27 / 0.27 | 0.90 / 0.66 | +0.25 pts |
| 5.5 m | 0.15 / 0.15 | 0.78 / 0.53 | +0.24 pts |

The two references agree with each other within 0.04 points. Before the angle-dependent glass was introduced, the engine over-predicted DF near the window by 20 % (open) and 26 % (obstructed), outside tolerance; it now passes at every point. With the obstruction, the sky component vanishes beyond 2.5 m in both engine and Radiance, and the remaining error is the inter-reflected component, which the engine spreads evenly (0.47–0.74 points) while Radiance falls to 0.18 points at the back. The climate-based metrics (sDA, ASE) are compared with an annual Radiance simulation below. In the end-to-end audit of 20 November 2026 with a Chicago TMY3 file, the study completed on a two-storey test block (sDA 36 %, ASE 7 %, mean DF 1.68 %).

**Blinds.** `tests/daylight-blinds.test.mjs` runs the engine on a 6 × 8 m room with one 4 m window wall in Toronto's generic year, turned to four compass directions. It checks that without blinds no hour is shut and sDA equals the open-window value; that with blinds no point gains daylit hours, ASE is unchanged, and a 5 % shade lowers sDA at least as much as 20 % louvres; and that a window turned to the sun shuts the blinds in many hours while one turned away from it shuts them in far fewer. In that room the blinds closed in 2,874 of 3,532 occupied daylit hours with the window facing the equator, and in 73 hours facing the pole (low summer sun); sDA fell from 46.9 % without blinds to 9.4 % with louvres facing the equator, and was unchanged facing the pole. The large drop facing the equator shows how much the omitted diffused sunlight matters in a sunny room, and why both bounds are reported. On the hospital example's ground floor in the Workspace (`tests/workspace-deepen-1.cjs`), sDA was 19 % without blinds and 6 % with louvres.

**Annual sDA and ASE against Radiance (30 November, revised 1 December 2026).** `tests/validation/daylight_annual.py` runs the engine (blinds off, so its sDA is the no-blinds value `sdaOpen`) and an annual Radiance simulation on the same room as Table 2 (window facing south; from 1 December also facing west, and facing north with walls of 0.3 and a 4 m window from 0.8 to 2.3 m), with a year of Toronto weather (Billy Bishop City Airport, TMYx 2007–2021 from climate.onebuilding.org, 43.63° N, 79.40° W, UTC−5; the file is not stored in the repository). Both sides use the same 120 sensor points (a 0.5 m grid on the 0.8 m work plane, read back from the engine, 720 bearings), the same location given explicitly to the engine (it does not read the EPW header), and the same occupied hours: EPW hours whose midpoint is between 08:00 and 18:00 local standard time, 3,650 a year, with no daylight saving. The reference follows the Honeybee-Radiance annual-daylight recipe [17]: two-phase daylight coefficients from `rfluxmtx` (145 Tregenza patches and a ground hemisphere) multiplied by a `gendaymtx` Perez sky matrix with ground reflectance 0.15; the sun spread over the patches is removed with a black-room coefficient matrix (−ab 1) and replaced by the exact hourly suns of `gendaymtx −D` traced with `rcontrib −ab 0`. ASE uses those direct suns alone, without reflections or blinds, as LM-83 requires [3]. The room's coefficients were computed at three accuracies (−ab 6 −ad 20,000 −lw 4e−6; −ab 8 −ad 60,000 −lw 1e−6; −ab 12 −ad 150,000 −lw 1e−7); the last is the reference. The tolerances were fixed before running: room sDA and room ASE each within ±5 points of Radiance. Per-point DA300 differences are reported but are not pass criteria.

Table 3. Annual metrics, engine before → after the changes of 1 December 2026 / Radiance (`tests/validation/daylight_annual.result.json`).

| Case | sDA300/50 % (no blinds) | ASE1000/250, engine / Radiance | Mean absolute ΔDA300 per point, before → after (max after) | Result |
|---|---|---|---|---|
| Open view, window south | 78.3 % → 80.0 % / 86.7 % (-6.7 pts) | 35.0 % / 36.7 % (-1.7 pts) | 6.4 → 1.4 pts (9.2) | sDA fails, ASE passes |
| Building 10 m opposite, 8 m high | 31.7 % → 30.0 % / 30.8 % (-0.8 pts) | 17.5 % / 16.7 % (+0.8 pts) | 10.9 → 1.0 pts (5.8) | passes |
| Window west, open view | 78.3 % → 65.8 % / 64.2 % (+1.7 pts) | 30.0 % / 30.0 % (+0.0 pts) | 7.2 → 1.4 pts (9.5) | passes |
| Window north, walls 0.3, 4 m window | 83.3 % → 65.0 % / 64.2 % (+0.8 pts) | 0.0 % / 0.0 % (+0.0 pts) | 14.6 → 1.0 pts (11.0) | passes |

Table 4. Mean DA300 by depth from the window, engine before → after / Radiance (%).

| Case | 0.25 m | 1.25 m | 2.25 m | 3.25 m | 4.25 m | 5.25 m |
|---|---|---|---|---|---|---|
| Open view, window south | 84.7 → 87.9 / 87.8 | 86.8 → 90.2 / 90.1 | 76.1 → 85.1 / 84.7 | 62.4 → 76.1 / 75.2 | 52.6 → 60.5 / 60.9 | 46.7 → 43.3 / 47.1 |
| Building 10 m opposite, 8 m high | 80.8 → 80.5 / 81.7 | 78.8 → 79.4 / 80.2 | 43.2 → 32.6 / 32.7 | 30.8 → 19.1 / 18.2 | 23.8 → 6.0 / 4.5 | 19.9 → 1.0 / 0.6 |
| Window west, open view | 84.3 → 84.2 / 83.1 | 86.5 → 89.2 / 89.1 | 77.5 → 82.4 / 81.7 | 64.7 → 69.7 / 67.2 | 53.9 → 43.6 / 42.1 | 47.0 → 28.3 / 29.8 |
| Window north, walls 0.3, 4 m window | 92.8 → 92.8 / 93.2 | 89.4 → 90.6 / 90.8 | 79.0 → 84.0 / 83.8 | 65.9 → 70.2 / 69.2 | 55.6 → 37.8 / 34.6 | 48.9 → 1.8 / 3.3 |

**What changed and why (1 December 2026).** The first comparison (30 November) found sDA 8 points low in the open room and per-point DA up to 20 points off, and three single hours pointed to three causes: no sunlight in the inside reflections, a sky without the Perez horizon brightening, and an obstruction lit like sunlit ground. Four changes followed, each a published method rather than a fitted constant: the Perez all-weather sky [8, 18]; the hour's illuminance from the file's irradiance through the Perez luminous efficacy [19], as gendaymtx does (at the bright overcast hour, a point 0.75 m from the window went from 63 % of Radiance's illuminance to 100 %); a radiosity of each room for the inside reflections [20]; and the obstruction lit as its face towards the window is. Two cases were added: a west window (the ASE agreeing, 30.0 % against 30.0 %, shows the engine and Radiance turned the room the same way) and a north window with darker walls and a wider window, set as a hold-out. Its first run, after the first three changes, gave sDA 5.8 points high with the back of the room too bright; that run also showed the engine's answer moving with its own grid (up to 7 points of DA at the same point between a 0.5 m and a 0.1 m grid). The radiosity was then changed for that reason: the floor's first light from points at floor level in each cell (not the study's points on the work plane, which depended on the grid and put the light too near the window), the light that passes over the floor followed to the wall and height it reaches, walls in four bands instead of two, and the view factors cut up near a point. After them the same point gives the same daylight autonomy on a 0.5, 0.25 or 0.1 m grid within 1 point. Since the fourth room was seen before these last changes it is no longer a clean hold-out; the four rooms are all simple boxes.

ASE comes from the direct sun only and was already close; it is within 2 points in all four rooms (hours of direct sun per point within 7 on average). sDA in the open south room is now the one failure: its points are 0.7 points low on average, but 28 of the engine's 120 points and 33 of Radiance's lie within 10 points of the 50 % line, so a small shift moves the room total by several points. The reference itself moved from 80.8 % to 86.7 % between Radiance's coarsest and finest settings. The product's own Fine level (0.1 m grid) gives 81.2 % for that room.

## 5. Discussion

For the daylight factor, which keeps the split-flux method, the engine is accurate where daylight is strong and biased high where it is weak, because that method distributes reflected light uniformly. At points whose sky component is below about 1 %, DF can be over-predicted by a factor of two in absolute terms of a few tenths of a point; claims that "the back of the room reaches 2 % DF" should be checked with a ray tracer. For the annual metrics the engine now uses the same sky model and the same weather conversion as Radiance's gendaymtx and a room radiosity for the reflections; in the four test rooms the daylight autonomy per point is 1.0 to 1.4 points off on average. The remaining approximations are the coarse elements (about 60 floor cells per room), no shading inside the room (an L-shaped room or tall furniture is treated as open), a single obstruction reflectance, and the work-plane sensors' horizontal sky rays. sDA is a count of points over a line, so a room whose points sit near 50 % can move several points for a small change in daylight autonomy: the open south room is 6.7 points low with its points 0.7 points low on average. The test rooms are simple boxes; deeper, L-shaped or heavily furnished rooms have not been compared. LM-83 computes sDA with blinds closed in hours when more than 2 % of sensors receive more than 1,000 lux of direct sun [3]. The engine now applies that rule, but without the sunlight the blinds diffuse, so it reports a range (with blinds, a lower bound; without, an upper bound) rather than an LM-83 value, and neither should be used for credit claims. Finally, the fallback synthetic year produces climate-like but fictitious results; the interface should state "no weather file" prominently whenever it is used.

## 6. Conclusion

Daylight in SimuSite combines standard sky models, a validated glass model and the BRE split-flux method. Its daylight factor agrees with Radiance within the stated tolerance; its sDA (reported with LM-83 blinds as a lower bound and without blinds as an upper bound) and ASE are screening estimates and should be confirmed with an annual Radiance simulation for certification. Against such a simulation, since the changes of 1 December 2026 the daylight autonomy at single points agrees within 1.0 to 1.4 points on average in four test rooms and ASE within 2 points; sDA without blinds agrees within 2 points in three rooms and is 6.7 points low in the fourth, which fails the ±5-point tolerance set for this check.

# References

1. C.F. Reinhart, J. Mardaljevic, Z. Rogers, Dynamic daylight performance metrics for sustainable building design, LEUKOS 3 (2006) 7–31. [doi:10.1582/LEUKOS.2006.03.01.001](https://doi.org/10.1582/LEUKOS.2006.03.01.001)
2. J. Mardaljevic, L. Heschong, E. Lee, Daylight metrics and energy savings, Light. Res. Technol. 41 (2009) 261–283. [doi:10.1177/1477153509339703](https://doi.org/10.1177/1477153509339703)
3. Illuminating Engineering Society, IES LM-83-12, Approved Method: IES Spatial Daylight Autonomy (sDA) and Annual Sunlight Exposure (ASE), IES, New York, 2012.
4. CIE S 011/E:2003 (ISO 15469:2004), Spatial distribution of daylight – CIE standard general sky, Commission Internationale de l'Éclairage, Vienna, 2003.
5. U.S. Green Building Council, LEED v4.1 Building Design and Construction, EQ credit: Daylight, USGBC, Washington, DC, 2019.
6. P.R. Tregenza, Subdivision of the sky hemisphere for luminance measurements, Light. Res. Technol. 19 (1987) 13–14.
7. P. Moon, D.E. Spencer, Illumination from a non-uniform sky, Illum. Eng. 37 (1942) 707–726.
8. R. Perez, R. Seals, J. Michalsky, All-weather model for sky luminance distribution—preliminary configuration and validation, Sol. Energy 50 (1993) 235–245. [doi:10.1016/0038-092X(93)90017-I](https://doi.org/10.1016/0038-092X(93)90017-I)
9. R.G. Hopkinson, J. Longmore, P. Petherbridge, An empirical formula for the computation of the indirect component of daylight factor, Trans. Illum. Eng. Soc. 19 (1954) 201–219.
10. P.R. Tregenza, Modification of the split-flux formulae for mean daylight factor and internal reflected component with large external obstructions, Light. Res. Technol. 21 (1989) 125–128.
11. G.J. Ward, The RADIANCE lighting simulation and rendering system, in: Proc. SIGGRAPH '94, ACM, 1994, pp. 459–472. [doi:10.1145/192161.192286](https://doi.org/10.1145/192161.192286)
12. U.S. Department of Energy, EnergyPlus Auxiliary Programs: EnergyPlus Weather File (EPW) Data Dictionary, EnergyPlus documentation, 2023.
13. Illuminating Engineering Society, The Lighting Handbook, 10th ed., chapter on daylighting, IES, New York, 2011.
14. F. Kasten, A.T. Young, Revised optical air mass tables and approximation formula, Appl. Opt. 28 (1989) 4735–4738. [doi:10.1364/AO.28.004735](https://doi.org/10.1364/AO.28.004735)
15. A. Aman, LM-83 simulation challenges, presentation at the 16th International Radiance Workshop, Portland, OR, 2017. [radiance-online.org](https://www.radiance-online.org/community/workshops/2017-portland-or/presentations/08_AMAN_LM83SimulationChallenges.pdf) (states the trigger: blinds engage if more than 2 % of the analysis area receives direct sunlight of 1,000 lux).
16. M. Sadeghipour Roudsari and others, Blinds/shades operation in sDA calculation, Ladybug Tools forum, 2017–2018. [discourse.ladybug.tools](https://discourse.ladybug.tools/t/blinds-shades-operation-in-sda-calculation/2546) (quotes LM-83-12 section 2.2.7 on blind transmittances; a transcription, to be checked against the standard, whose 2023 revision may differ).
17. Ladybug Tools, Honeybee-Radiance primer: Annual Daylight recipe, documentation. [docs.ladybug.tools](https://docs.ladybug.tools/hb-radiance-primer/components/3_recipes/annual_daylight) (two-phase daylight coefficients with the direct sun computed separately from exact sun positions).
18. G. Ward, I. Ashdown, gendaymtx.c, Radiance 5 source (Perez sky model coefficients and luminous efficacy, as implemented), LBNL. [github.com/LBNL-ETA/Radiance](https://github.com/LBNL-ETA/Radiance/blob/master/src/gen/gendaymtx.c)
19. R. Perez, P. Ineichen, R. Seals, J. Michalsky, R. Stewart, Modeling daylight availability and irradiance components from direct and global irradiance, Sol. Energy 44 (1990) 271–289. [doi:10.1016/0038-092X(90)90055-H](https://doi.org/10.1016/0038-092X(90)90055-H)
20. M.F. Cohen, J.R. Wallace, Radiosity and Realistic Image Synthesis, Academic Press, Boston, 1993.
