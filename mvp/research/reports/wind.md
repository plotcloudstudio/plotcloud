---
id: report-wind
sim: wind
published: 2026-11-20
publishedText: 20 November 2026
auditText: 20 November 2026
title: Pedestrian wind screening with a two-dimensional lattice-Boltzmann model and the Lawson comfort criteria
type: Method and data report
summary: How the Wind flow study estimates speed-up and shelter at pedestrian height with a 2D D2Q9 lattice-Boltzmann solver, and rates comfort with the City of London Lawson criteria from hourly EPW wind. The report gives the sources of the wind profile, pressure and comfort constants, compares the flow model with the AIJ Case A wind-tunnel benchmark, and explains why it remains a qualitative screening.
image: img/home/wind.webp
imageAlt: Wind speed ratio at pedestrian height around buildings, red where the wind speeds up
code: mvp/js/wind-lbm.js, emb/lib/climate.js, mvp/js/workspace-chrome.js
tests: tests/climate-studies.cjs, tests/validation/wind_aij.mjs
keywords:
- Pedestrian wind comfort
- Lattice Boltzmann method
- Lawson criteria
- Atmospheric boundary layer
- Urban microclimate
highlights:
- A 2D D2Q9 BGK lattice-Boltzmann flow at about 1.5 m gives speed ratios for each of 8 wind directions.
- EPW wind at 10 m is brought to 1.5 m with ASHRAE power-law profiles (α = 0.14, 0.22, 0.33).
- Comfort classes follow the City of London Lawson criteria (2019): 5 % exceedance thresholds 2.5, 4, 6, 8 m/s and 15 m/s safety.
- The lattice viscosity makes the simulated flow laminar at a Reynolds number of order 10–100, far below real flows.
- Against the AIJ Case A wind tunnel (a 1:1:2 building), the pattern correlates well (r = 0.91–0.95) but speeds are about 13 % low on average and the corner peak sits 1–1.5 widths too far out; at the product's resolution it fails the error tolerance set in advance, so results show patterns, not values to report.
---
# Abstract

Wind at pedestrian level is a frequent cause of discomfort and occasionally of danger around tall or closely spaced buildings, and many cities require wind microclimate assessments [1, 2]. The standard methods are boundary-layer wind tunnel tests and validated computational fluid dynamics (CFD) [3, 4]. SimuSite's Wind flow study offers a fast screening in the browser: a two-dimensional lattice-Boltzmann (LBM) flow on a horizontal slice at about 1.5 m, with buildings as solid cells, gives the ratio of local to free-stream speed for each of eight wind directions [5, 6]. Combined with the hourly wind of the project's EPW file, transformed from 10 m at the station to 1.5 m at the site with ASHRAE power-law profiles [7], it estimates each location's 95th-percentile speed and rates it with the City of London Lawson criteria [2]. This report documents the solver and its parameters and states its limits plainly: the model is two-dimensional (air cannot pass over roofs), its lattice viscosity corresponds to a Reynolds number of order 10–100 rather than 10⁶–10⁷, and, compared with the AIJ Case A wind tunnel of an isolated 1:1:2 building, it reproduces the pattern (correlation 0.92) but under-predicts speeds by about 13 % and fails the error tolerance set in advance. The comfort thresholds and the wind profile are correctly sourced; the flow field is a qualitative, relative indicator of channelling and shelter.

# Body

## 1. Introduction

Pedestrian-level wind comfort is assessed by combining the statistical distribution of wind at a reference height with the speed-up factors that the buildings produce at each location, then comparing exceedance probabilities with comfort criteria [1, 3]. Lawson's criteria, in the form adopted by the City of London in 2019, assign each location an activity class by the speed exceeded 5 % of the time [2]. Speed-up factors normally come from wind-tunnel tests or steady RANS or LES CFD following best-practice guidelines such as COST Action 732 and AIJ [3, 4]. Both are beyond early design. A coarse, fast model can still show where channelling and shelter are likely, if its limits are understood.

## 2. Method

### 2.1. Flow model

The site is rasterised on a grid of about 1.5 m at pedestrian height; cells inside buildings (the design and the surrounding buildings) are solid. The lattice-Boltzmann method with the D2Q9 velocity set and the BGK single-relaxation collision operator [5, 6] evolves particle distribution functions; walls use simple bounce-back. The free stream is imposed at the upwind edges as the equilibrium distribution at velocity u₀ = 0.08 (lattice units) in the wind direction; downwind edges are pressure outlets that take the neighbouring cell's velocity at the reference density. The relaxation time τ = 0.7 gives a lattice kinematic viscosity ν = (τ − ½)/3 ≈ 0.067. The solver runs for 3.5 × max(n_x, n_y) steps, i.e. long enough for the free stream to cross the domain about three and a half times. The output at each open cell is the speed ratio |u|/u₀ and a pressure coefficient relative to cells in undisturbed flow.

### 2.2. From weather to local wind

Each hour's EPW wind speed U₁₀ (10 m, open terrain at the station) is transformed to the site at height h = 1.5 m with the power-law profile of ASHRAE Fundamentals [7]: U_h = U₁₀ (δ_met/10)^α_met (h/δ)^α, with station terrain α_met = 0.14, δ_met = 270 m, and site terrain α = 0.14, 0.22 or 0.33 with boundary-layer depths δ = 270, 370 or 460 m for open, suburban and city terrain. The hourly speed at a location is U_h times the speed ratio of the nearest of the eight simulated directions.

### 2.3. Comfort and safety

At each location the hourly local speeds are sorted and the 95th percentile (exceeded 5 % of the time) is compared with the City of London Lawson thresholds [2]: ≤ 2.5 m/s frequent sitting, ≤ 4 occasional sitting, ≤ 6 standing, ≤ 8 walking, above 8 uncomfortable. A location is unsafe for all users if 15 m/s is exceeded more than 0.022 % of the time (about 2 hours a year) [2].

## 3. Parameters and their sources

Table 1. Inputs and constants of the Wind flow study.

| Parameter | Value | Source | Audit status |
|---|---|---|---|
| Lattice model | D2Q9, BGK, bounce-back | Qian et al.; Chen & Doolen [5, 6] | Sourced method |
| Relaxation time τ | 0.7 | Engine choice (stability) | Flagged: sets ν and hence a very low Reynolds number |
| Inlet speed u₀ | 0.08 lattice units | Engine choice (Mach ≈ 0.14) | Numerical setting |
| Steps | 3.5 × max(n_x, n_y) | Engine choice | Flagged: convergence not checked |
| Grid | ≈ 1.5 m | Engine choice | Numerical setting; narrow gaps under 2–3 cells are poorly resolved |
| Wind profile | Power law, α 0.14 / 0.22 / 0.33, δ 270 / 370 / 460 m | ASHRAE Fundamentals 2021 ch. 24 [7] | Sourced |
| Reference wind | EPW hourly speed and direction | EPW data dictionary [8] | Measured / typical-year data |
| Comfort classes | 2.5 / 4 / 6 / 8 m/s at 5 % exceedance | City of London Lawson criteria [2] | Sourced |
| Safety | 15 m/s for > 0.022 % of hours | City of London [2] | Sourced |
| Directions | 8 | Engine choice | Numerical setting |

## 4. Verification and validation status

The unit tests in `tests/climate-studies.cjs` check the Lawson classification (thresholds, 5 % rule, safety rule) and the wind profile. In the end-to-end audit of 20 November 2026 on a two-storey block with a Chicago TMY3 file, the study completed (eight directions, 1.5 m grid) and reported a largest speed-up of 1.57 in the windiest 1 % of the ground.

**AIJ Case A (30 November 2026).** `tests/validation/wind_aij.mjs` compares the flow solver with the first AIJ pedestrian-wind benchmark [4, 11]: an isolated building of 1:1:2 proportions (b = 0.08 m wide and deep, H = 0.16 m high) in a boundary-layer wind tunnel, measured with split-fibre hot wires by Meng and Hibi [10], and used by the AIJ cooperative project to compare CFD models [12]. The data are the AIJ UWE Benchmark Dataset, Case A [11], published by the AIJ benchmark editors on Zenodo under CC BY 4.0; it is the same data as the AIJ CFD guidebook site, which answers scripted downloads with a browser challenge. The test uses the 60 distinct points of the horizontal plane at z = 0.01 m (z/b = 0.125, the plane nearest the ground), the horizontal mean speed √(U² + V²) divided by the approach-flow speed at the same height (2.935 m/s). The engine runs as the Workspace runs it (`speedRatio` with u₀ = 0.08, τ = 0.7 and 3.5 × the longer grid side in steps) on the building's footprint, with the wind along +x and a domain from 6b upstream to 16b downstream and 6b to each side; its field is read at the measured points by bilinear interpolation, mirrored about the centre line. The primary run has b = 10 cells, about the product's resolution (a 15 m building on its 1.5 m grid); b = 20 cells and four times as many steps were also run. The criteria were fixed before running: (1) the highest speed ratio among the measured points within ±20 % of the experiment's, (2) located beside the building (|y| ≥ b/2, |x| ≤ b/2), as the experiment's is, and (3) a mean absolute error of the speed ratio of at most 0.15.

Table 2. Speed ratio at z/b = 0.125, engine against the AIJ Case A experiment (`tests/validation/wind_aij.result.json`).

| Run | Highest ratio (where, x, y in m) | Mean abs. error | Bias | Correlation | Wake length from the leeward face | Result |
|---|---|---|---|---|---|---|
| Experiment | 1.37 (−0.04, −0.05), at the upwind side corner | | | | 1.32 b | |
| b = 10 cells, default steps (primary) | 1.21 (0.00, −0.12), −11 % | 0.156 | −0.133 | 0.92 | 0.79 b | fails (error) |
| b = 20 cells, default steps | 1.26 (−0.02, −0.09), −8 % | 0.120 | −0.069 | 0.95 | 1.66 b | passes |
| b = 10 cells, 4 × steps | 1.19 (0.04, −0.16), −13 % | 0.193 | −0.177 | 0.91 | 0.76 b | fails (error) |
| b = 20 cells, 4 × steps | 1.21 (−0.02, −0.09), −11 % | 0.159 | −0.128 | 0.93 | 1.72 b | fails (error) |

At the product's resolution the primary run fails the error criterion (0.156 against 0.15) and passes the other two. The pattern is right: shelter in front of and behind the building, acceleration beside it, recovery downstream (correlation 0.92). The values are not: speeds are low almost everywhere (bias −0.13, about 13 % of the approach speed), the highest speed-up is 11 % low, and it lies 1–1.5 b out from the side face rather than at the upwind corner, 0.125 b from the face, where the experiment's corner acceleration is. The wake on the centre line is too short at 10 cells and too long at 20 cells. The b = 20 run with default steps passes, but it has not settled: with four times as many steps the error grows to 0.159 and it fails too, so that pass should not be counted. The causes are those of Section 5: the lattice Reynolds number is 12 (b = 10) or 24 (b = 20) against about 24,000 in the tunnel, so separation at the corners is weak and viscous; and the 2D slice has no flow over the roof or down the windward face, which in the experiment feeds the corner streams at ground level.

## 5. Discussion

The method captures one real mechanism, the horizontal deflection of wind around and between buildings, and will show where a gap channels the flow and where a courtyard is sheltered. It misses others that often dominate pedestrian wind around taller buildings: the downwash of wind from upper floors down a windward facade, flow over roofs, and three-dimensional corner vortices [1, 3]. Because air cannot go over the buildings, speed-up in narrow gaps is overstated, and shelter in the lee of low buildings is overstated too.

The Reynolds number of the simulated flow deserves emphasis. With ν ≈ 0.067 lattice units and u₀ = 0.08, a building 20 cells (30 m) wide gives Re = u₀ L / ν ≈ 24. Real flows around buildings have Re of order 10⁶–10⁷ and are turbulent; wind-tunnel practice requires Re high enough for flow separation at sharp edges to be Reynolds-independent [3]. At Re ≈ 24 the flow is laminar, wakes are long and steady, and separation is not that of a turbulent flow. The speed ratios are therefore qualitatively plausible but not quantitatively transferable. A Smagorinsky subgrid model, a finer grid and a higher Reynolds number, or a three-dimensional solver, would be needed for quantitative use, followed by validation [3, 4].

Applying station wind with a power-law profile is standard practice for screening [7], but local terrain roughness and upwind obstacles are represented only by the chosen terrain class.

## 6. Conclusion

The comfort statistics, thresholds and wind profiles of the Wind flow study are correctly sourced and implemented. The two-dimensional, low-Reynolds-number flow model reproduces the pattern of the AIJ Case A wind tunnel (correlation 0.92 at the product's resolution) but not its values: speeds about 13 % low, the corner peak 11 % low and in the wrong place, and a mean error of 0.156 that fails the 0.15 tolerance set in advance. This comparison was the test for showing absolute areas again (square metres sheltered, windier than the free stream, or in a Lawson class); it does not support them, so the study stays a 2D qualitative, relative view: which areas are more sheltered or windier than others, and how options compare. Results indicate where to look and how options compare qualitatively; they should not be presented as a wind microclimate assessment.

# References

1. B. Blocken, J. Carmeliet, Pedestrian wind environment around buildings: literature review and practical examples, J. Therm. Envelope Build. Sci. 28 (2004) 107–159. [doi:10.1177/1097196304044396](https://doi.org/10.1177/1097196304044396)
2. City of London Corporation, Wind Microclimate Guidelines for Developments in the City of London, City of London, August 2019.
3. J. Franke, A. Hellsten, H. Schlünzen, B. Carissimo (Eds.), Best practice guideline for the CFD simulation of flows in the urban environment, COST Action 732, COST Office, Brussels, 2007.
4. Y. Tominaga, A. Mochida, R. Yoshie, H. Kataoka, T. Nozu, M. Yoshikawa, T. Shirasawa, AIJ guidelines for practical applications of CFD to pedestrian wind environment around buildings, J. Wind Eng. Ind. Aerodyn. 96 (2008) 1749–1761. [doi:10.1016/j.jweia.2008.02.058](https://doi.org/10.1016/j.jweia.2008.02.058)
5. Y.H. Qian, D. d'Humières, P. Lallemand, Lattice BGK models for Navier–Stokes equation, Europhys. Lett. 17 (1992) 479–484. [doi:10.1209/0295-5075/17/6/001](https://doi.org/10.1209/0295-5075/17/6/001)
6. S. Chen, G.D. Doolen, Lattice Boltzmann method for fluid flows, Annu. Rev. Fluid Mech. 30 (1998) 329–364. [doi:10.1146/annurev.fluid.30.1.329](https://doi.org/10.1146/annurev.fluid.30.1.329)
7. ASHRAE, ASHRAE Handbook—Fundamentals, chapter 24, Airflow around buildings, ASHRAE, Atlanta, 2021.
8. U.S. Department of Energy, EnergyPlus Auxiliary Programs: EnergyPlus Weather File (EPW) Data Dictionary, EnergyPlus documentation, 2023.
9. I.P. Castro, A.G. Robins, The flow around a surface-mounted cube in uniform and turbulent streams, J. Fluid Mech. 79 (1977) 307–335. [doi:10.1017/S0022112077000172](https://doi.org/10.1017/S0022112077000172)
10. Y. Meng, K. Hibi, Turbulent measurements of the flow field around a high-rise building, J. Wind Eng. (JAWE) 76 (1998) 55–64. [doi:10.5359/jawe.1998.76_55](https://doi.org/10.5359/jawe.1998.76_55)
11. T. Ishihara, K. Hibi (data); Y. Tominaga, H. Kikumoto, T. Okaze (editors), AIJ UWE Benchmark Dataset – Case A (112): Wind tunnel experiment for flow around a 1:1:2 shape building model, Zenodo, 2025, CC BY 4.0. [doi:10.5281/zenodo.15050147](https://doi.org/10.5281/zenodo.15050147) (also via the AIJ Guidebook for CFD Predictions of Urban Wind Environment, [aij.or.jp](https://www.aij.or.jp/jpn/publish/cfdguide/index_e.htm))
12. A. Mochida, Y. Tominaga, S. Murakami, R. Yoshie, T. Ishihara, R. Ooka, Comparison of various k-ε models and DSM applied to flow around a high-rise building – report on AIJ cooperative project for CFD prediction of wind environment, Wind Struct. 5 (2002) 227–244. [doi:10.12989/was.2002.5.2_3_4.227](https://doi.org/10.12989/was.2002.5.2_3_4.227)
