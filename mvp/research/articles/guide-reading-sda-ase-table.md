---
id: guide-reading-sda-ase-table
sim: daylight
published: 2026-12-05
publishedText: 5 December 2026
auditText: 5 December 2026
title: How to read the sDA and ASE screening table in a SimuSite report
type: Guide
summary: A row-by-row guide to the daylight screening table that SimuSite puts in every Daylight chapter of a report, with the hospital example's results as the worked example. What sDA300/50% and ASE1000,250h measure, why sDA is given with and without blinds, what "Below it", "Within it" and "Not assessed" mean, what the per-space table adds, and what the table cannot tell you.
image: research/cases/hospital-daylight-views/01-figure-1-1-daylight-autonomy-300-lux.svg
imageAlt: Daylight autonomy at 300 lux on the entrance floor of the hospital example
code: mvp/js/space-table.js, mvp/js/export-list.js, mvp/js/workspace-chrome.js
tests: tests/space-table.test.mjs, tests/report-spaces.cjs
data: research/cases/hospital-daylight-views/01-table-1-1-daylight-against-the-cited-thresholds-screening.csv, research/cases/hospital-daylight-views/01-table-1-2-daylight-space-by-space-screening.csv, research/cases/hospital-daylight-views/report.json
keywords:
- Spatial daylight autonomy
- Annual sunlight exposure
- IES LM-83
- LEED v4.1 Daylight
- Reading simulation reports
highlights:
- sDA300/50% is the share of the floor with at least 300 lux for at least half the occupied hours; ASE1000,250h is the share with direct sun of 1,000 lux or more for more than 250 hours.
- The table gives sDA with blinds (a lower bound) and without (an upper bound); a value computed as LM-83 does lies between them.
- "Below it" and "Within it" compare the model with the value the method cites; "Not assessed" means no threshold is applied. Every status is a screening, not a LEED result.
- The per-space table shows which rooms carry the result, and the Counted column shows which spaces were included; the selection of regularly occupied spaces is left to you.
- Worked example: the hospital example's entrance floor, sDA 12% (22% without blinds), ASE 7%, exported on 5 December 2026.
---
# Abstract

Every Daylight chapter of a SimuSite report contains a short table that compares the model with the thresholds the method cites, followed by the same metrics for each space. This guide explains the table row by row, using the hospital example's entrance floor as the worked example [6]. It covers the two annual metrics of IES LM-83-12, spatial daylight autonomy (sDA300/50%) and annual sunlight exposure (ASE1000,250h) [1, 2]; why the table reports sDA as a range from "with blinds" to "without"; what each column and status means; the point-in-time illuminance row that LEED v4.1 uses as an alternative option [3]; and the per-space table. It ends with the questions the table cannot answer, and with how to check a result before relying on it.

# Body

## 1. The two metrics

**Spatial daylight autonomy, sDA300/50%,** is the share of the floor where the work plane receives at least 300 lux from daylight for at least half of the occupied hours of the year [1, 2]. The study computes illuminance on a grid of points at 0.80 m for every daylit hour of the project's weather file between 8:00 and 18:00, counts the hours at or above 300 lux at each point, and reports the share of points that reach 50% of the hours.

**Annual sunlight exposure, ASE1000,250h,** is the share of the floor that receives direct sunlight of at least 1,000 lux for more than 250 occupied hours a year [1]. It counts only the direct sun, without reflections and with the blinds open, because it measures the sun that would cause glare or overheating.

The two work against each other. More or larger glazing raises sDA and usually ASE with it. A good daylight design raises the first without the second, typically with orientation, depth and shading.

## 2. The table, row by row

Table 1 is the table from the hospital example's report [6].

| Criterion | Value cited | Cited from | This model | Status |
|---|---|---|---|---|
| sDA300/50%, occupied floor | ≥ 55% (nominally accepted) | IES LM-83-12; LEED v4.1 BD+C EQ Daylight, Option 1 (as cited) | 12% | Below it (screening) |
| sDA300/50%, occupied floor | ≥ 75% (preferred) | IES LM-83-12; LEED v4.1 BD+C EQ Daylight, Option 1 (as cited) | 12% | Below it (screening) |
| ASE1000,250h, occupied floor | ≤ 10% | IES LM-83-12; LEED v4.1 BD+C EQ Daylight, Option 1 (as cited) | 7% | Within it (screening) |
| Spaces at sDA300/50% ≥ 55% | none applied | reported for review | 0 of 22 counted spaces | Not assessed |
| 300–3,000 lux at 9:00 and 15:00 | none applied | LEED v4.1 BD+C EQ Daylight, Option 2 (as cited) | 19% of the floor | Not assessed |

Table 1. The daylight screening table of the hospital example's entrance floor (screening).

**Columns.** *Value cited* is the threshold, as the method report cites it. *Cited from* names the documents. The words "as cited" mean that the value comes from the method's citation of the standard, and that you should check it against the edition your project uses. *This model* is the computed result. *Status* compares the two.

**Rows 1 and 2, sDA.** LM-83-12 describes 55% as nominally accepted and 75% as preferred [1]. Here, 12% is below both. The 12% is the value with blinds (see section 3).

**Row 3, ASE.** The cited limit is 10% of the floor. Here, 7% is within it. A low ASE is not good news on its own: a floor with little glass has a low ASE and a low sDA, as here.

**Row 4, spaces.** The number of spaces whose own sDA is at least 55%. No threshold is applied ("none applied"); the row is there so that you can see whether the floor's figure hides a few well-lit rooms or a uniformly dim floor. Here no space reaches it.

**Row 5, the point-in-time check.** LEED v4.1 offers an alternative to the annual simulation, Option 2, which checks illuminance between 300 and 3,000 lux at 9:00 and 15:00 [3]. The study reports the share of the floor in that band, 19% here. It does not apply the option's pass rules, so the status is "Not assessed".

**Statuses.** "Below it" and "Within it" mean only that the computed value is below or within the cited value. "Not assessed" means the study applies no threshold. Each status carries "(screening)": the study computes the metrics but not a LEED submission. LEED points, the choice of regularly occupied spaces, space-type exclusions and the submission documents are not assessed, and the report says so under the table.

## 3. Why sDA comes as a range

LM-83-12 computes sDA with operable blinds: in any hour in which more than 2% of the analysis points receive at least 1,000 lux of direct sun, the blinds close [1, 4]. The study applies that trigger hour by hour. In the hospital example the blinds closed in 1,072 of the 3,378 occupied daylit hours. With the blinds closed, the study lets through only a share of the sky's light (20% for white louvres by default) and omits the sunlight the blinds diffuse into the room. That makes the value with blinds a lower bound. The value without blinds, which the report also gives (22% here), is an upper bound. An sDA computed exactly as LM-83 does lies between the two [5]. If the two values are far apart, as in a sunny room, the result is sensitive to how the blinds are modelled. That is a reason to confirm it with an annual ray-traced simulation before relying on it.

## 4. The per-space table

Under the screening table the report lists each space with its area, sDA, ASE, the share in the 300–3,000 lux band, the mean daylight factor and whether it was counted. Table 2 shows five rows of the hospital example's table and its total.

| Space | Area m² | sDA300/50% | ASE1000,250h | 300–3,000 lux at 9:00 and 15:00 | Mean DF | Counted |
|---|---|---|---|---|---|---|
| Café | 86.8 | 5% | 0% | 12% | 0.92% | Yes |
| Clinic reception | 34.3 | 40% | 27% | 56% | 2.25% | Yes |
| Exam 4 | 23.8 | 49% | 37% | 59% | 2.88% | Yes |
| Health records | 23.3 | 0% | 0% | 0% | 0.00% | Yes |
| Mechanical | 23.5 | 0% | 0% | 0% | 0.00% | Yes |
| Counted spaces together | 642 | 12% | 7% | 19% | 0.93% | |

Table 2. Five of the 22 rows of the per-space table, and the total (screening). The full table is published with the case study [6].

Read it in three passes.

1. **Which rooms carry the result.** In the example, the examination rooms and the clinic reception have most of the daylight, and 14 of 22 spaces have none.
2. **Where sun is a problem.** Several of the best-lit rooms have an ASE of 27% to 37%. The floor's 7% looks safe only because the dark rooms dilute it.
3. **What was counted.** The study counts every space it finds in the plan and names it from the plan's labels. LEED leaves the selection of regularly occupied spaces to the project [3]. Stairs, plant rooms and storage would normally be left out, and leaving them out changes both floor figures. In the case study, a recount without them moves ASE from 7% to about 13% [6].

## 5. What the table cannot tell you

The table does not say whether the project earns LEED points, or whether it meets a code. It does not judge glare from a particular view position, or the quality of the light. It is tied to the model version, the weather file and the settings stated in the chapter. If any of them change, the result has to be computed again; the report states the model, the settings and the time of the run for this reason.

Before relying on a number, check four things:

1. **The weather file.** It should be one for the site, not the synthetic year the study falls back to when none is set.
2. **The settings.** These are the resolution, the glass transmittance and the reflectances. Draft is the fastest resolution, and a finer grid can move sDA by a few points.
3. **The counted spaces.** Decide which are regularly occupied.
4. **Bounds that are far apart.** Where the sDA with and without blinds differ a lot, confirm the result with an annual Radiance simulation.

The method report describes how the study compares with Radiance and where it does not [5].

# References

1. Illuminating Engineering Society, IES LM-83-12, Approved Method: IES Spatial Daylight Autonomy (sDA) and Annual Sunlight Exposure (ASE), IES, New York, 2012.
2. C.F. Reinhart, J. Mardaljevic, Z. Rogers, Dynamic daylight performance metrics for sustainable building design, LEUKOS 3 (2006) 7–31. [doi:10.1582/LEUKOS.2006.03.01.001](https://doi.org/10.1582/LEUKOS.2006.03.01.001)
3. U.S. Green Building Council, LEED v4.1 Building Design and Construction, EQ credit: Daylight, USGBC, Washington, DC, 2019.
4. A. Aman, LM-83 simulation challenges, presentation at the 16th International Radiance Workshop, Portland, OR, 2017. [radiance-online.org](https://www.radiance-online.org/community/workshops/2017-portland-or/presentations/08_AMAN_LM83SimulationChallenges.pdf)
5. SimuSite Studio, Climate-based daylight screening in the browser: sDA, ASE and daylight factor from a 145-patch sky, checked against Radiance, SimuSite Research Notes, 2026. [simusites.com](https://simusites.com/mvp/#/blog/report-daylight)
6. SimuSite Studio, Daylight and quality views on the hospital example's entrance floor: a screening case study, SimuSite Research Notes, 2026. [simusites.com](https://simusites.com/mvp/#/blog/case-hospital-daylight-views)
