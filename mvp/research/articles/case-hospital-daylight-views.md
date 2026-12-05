---
id: case-hospital-daylight-views
sim: daylight
published: 2026-12-05
publishedText: 5 December 2026
auditText: 5 December 2026
title: Daylight and quality views on the hospital example's entrance floor: a screening case study
type: Case study
summary: The Daylight and Quality views studies run on the entrance and clinics floor of SimuSite's hospital example, exported as a report and quoted here number for number. sDA300/50% is 12% with blinds and 22% without, ASE 7%, line of sight 58% and quality views 11%. The article shows what the screening tables say, which spaces drive the result, how the choice of regularly occupied spaces changes it, and what the screening cannot tell you.
image: research/cases/hospital-daylight-views/01-figure-1-1-daylight-autonomy-300-lux.svg
imageAlt: Daylight autonomy at 300 lux on the entrance and clinics floor of the hospital example
code: tools/case-hospital-daylight.cjs, mvp/js/space-table.js, mvp/js/export-list.js
tests: tests/report-spaces.cjs, tests/first-report-path.cjs, tests/space-table.test.mjs
data: research/cases/hospital-daylight-views/report.json, research/cases/hospital-daylight-views/01-table-1-1-daylight-against-the-cited-thresholds-screening.csv, research/cases/hospital-daylight-views/01-table-1-2-daylight-space-by-space-screening.csv, research/cases/hospital-daylight-views/02-table-2-1-quality-views-against-the-cited-thresholds-screening.csv, research/cases/hospital-daylight-views/02-table-2-2-quality-views-space-by-space-screening.csv, research/cases/hospital-daylight-views/provenance.json
keywords:
- Spatial daylight autonomy
- Annual sunlight exposure
- Quality views
- Healthcare
- Design-stage screening
highlights:
- One run of the Daylight and Quality views studies on the hospital example's entrance floor (22 spaces, 644 m²), exported from the Workspace on 5 December 2026; every number below is in the exported files.
- sDA300/50% is 12% with LM-83 blinds and 22% without; ASE is 7%; line of sight out 58%, quality views 11%. All are below the thresholds the method cites, except ASE, which is within 10%.
- 14 of the 22 spaces (319 m²) get no daylight in the model: the plan is deep, and the core rooms have no windows.
- Leaving out stairs, plant and storage rooms (a recount from the rounded per-space table, not a run) lifts sDA to about 19% but pushes ASE to about 13%, over the 10% line. Which spaces count changes the reading.
- This is a screening of the metrics, not a LEED submission: points, the choice of regularly occupied spaces and space-type exclusions are not assessed.
---
# Abstract

Hospitals are a building type where daylight and views are argued for on health grounds [5, 6], and where deep plans make them hard to provide. This case study runs SimuSite's Daylight and Quality views studies on the entrance and clinics floor of the hospital example that ships with the product, adds both results to the Export list and exports the report. The figures, tables and numbers below are taken from that export, which is published with this article together with the script that produced it. On 22 spaces and 644 m² of floor, spatial daylight autonomy (sDA300/50%) is 12% with blinds operated as IES LM-83-12 describes and 22% without them [1, 3]; annual sunlight exposure (ASE1000,250h) is 7%; the mean daylight factor is 0.93%. A line of sight to the outdoors reaches 58% of the floor and a quality view, as LEED v4.1 defines it, 11% [4]. Against the thresholds the method cites (sDA at least 55%, ASE at most 10%, both view shares at least 75%) [1, 2, 4], the floor is below on daylight and views and within on sunlight. Fourteen spaces have no daylight at all. The result also depends on which spaces are counted: a recount without stairs, plant and storage rooms gives an sDA of about 19% and an ASE of about 13%. The study is a design-stage screening; it is not a LEED submission and does not assess points, the selection of regularly occupied spaces or space-type exclusions.

# Body

## 1. The model and the run

The hospital example is a three-storey inpatient building with 52 single rooms on the upper floors. This case uses Level 1, the entrance and clinics floor: a café, a clinic with waiting, reception, registration and two examination rooms along the façades, and a core of service rooms (records, IT, electrical, mechanical, linen, mail, housekeeping, a staff washroom and lockers, imaging control) and two exit stairs. The example sits on a generic site at 49.2448° N, 123.0071° W, and the run used the weather file the project conditions name, Richmond.Operation.Centre. The example's site is a stand-in, not a real project.

The run was made with the script `tools/case-hospital-daylight.cjs`, which opens the example in the Workspace in a headless browser, runs Daylight and then Quality views on Level 1 in the 2D plan, adds each to the Export list and exports the ZIP. Its provenance file records the time (5 December 2026, 20:55 UTC), the commit of the site it ran on and the browser. Table 1 lists the settings the report states for both studies.

| Setting | Value (as the report states it) |
|---|---|
| Simulation resolution | Draft: the automatic grids; sky view on 145 sky patches |
| Analysis grid | 0.50 m |
| Daylight settings | Glass light transmittance 0.6; work plane 0.80 m; window head 2.40 m; floor, wall and ceiling reflectance 0.2, 0.5 and 0.8 |
| Views settings | Seated eye height 1.07 m |
| Weather | Richmond.Operation.Centre |
| Location | Example hospital site (generic location), 49.2448° N, 123.0071° W |
| Model | Unsaved draft of the example; project conditions revision 2 |
| Computed | 5 December 2026, 20:55 UTC |

Table 1. Inputs of the run. The Draft resolution is the fastest setting; a finer grid can move the results by a few points (see the Daylight method report [7]).

## 2. Daylight

![Fig. 1. Daylight autonomy at 300 lux on Level 1 of the hospital example: the share of occupied hours each point of the work plane has at least 300 lux. Exported from the Workspace as vector graphics; a screening estimate.](research/cases/hospital-daylight-views/01-figure-1-1-daylight-autonomy-300-lux.svg)

Fig. 1 shows where the daylight is: a strip along the windows of the clinic and the café, and nothing in the core. Table 2 is the screening table of the report, unchanged.

| Criterion | Value cited | Cited from | This model | Status |
|---|---|---|---|---|
| sDA300/50%, occupied floor | ≥ 55% (nominally accepted) | IES LM-83-12; LEED v4.1 BD+C EQ Daylight, Option 1 (as cited) | 12% | Below it (screening) |
| sDA300/50%, occupied floor | ≥ 75% (preferred) | IES LM-83-12; LEED v4.1 BD+C EQ Daylight, Option 1 (as cited) | 12% | Below it (screening) |
| ASE1000,250h, occupied floor | ≤ 10% | IES LM-83-12; LEED v4.1 BD+C EQ Daylight, Option 1 (as cited) | 7% | Within it (screening) |
| Spaces at sDA300/50% ≥ 55% | none applied | reported for review | 0 of 22 counted spaces | Not assessed |
| 300–3,000 lux at 9:00 and 15:00 | none applied | LEED v4.1 BD+C EQ Daylight, Option 2 (as cited) | 19% of the floor | Not assessed |

Table 2. Daylight against the cited thresholds (screening), from the exported report.

The sDA of 12% is the value with blinds: in 1,072 of the 3,378 occupied daylit hours more than 2% of the points received direct sun of 1,000 lux or more, and the study closed the blinds of the floor, as LM-83-12 prescribes [1]. Because it leaves out the sunlight the blinds diffuse into the room, 12% is a lower bound; the value without blinds, 22%, is an upper bound, and an sDA computed as LM-83 does lies between them [7]. The mean daylight factor is 0.93%.

Table 3 shows the spaces that receive any daylight, from the per-space table of the report. The other 14 spaces, 319 m² together, have an sDA, ASE and mean daylight factor of 0% in this model: the stairs, the volunteer office, records, IT, electrical, mechanical, linen, mail, housekeeping, imaging control, the staff washroom and one unnamed space.

| Space | Area m² | sDA300/50% | ASE1000,250h | 300–3,000 lux at 9:00 and 15:00 | Mean DF |
|---|---|---|---|---|---|
| Café | 86.8 | 5% | 0% | 12% | 0.92% |
| Clinic waiting | 41.3 | 28% | 23% | 50% | 1.91% |
| Outpatient pharmacy | 41.3 | 10% | 0% | 31% | 1.80% |
| Staff lockers | 41.3 | 10% | 0% | 32% | 1.80% |
| Clinic reception | 34.3 | 40% | 27% | 56% | 2.25% |
| Registration | 30.8 | 42% | 31% | 58% | 2.46% |
| Exam 3 | 23.8 | 48% | 36% | 60% | 2.89% |
| Exam 4 | 23.8 | 49% | 37% | 59% | 2.88% |
| All 22 counted spaces | 642 | 12% | 7% | 19% | 0.93% |

Table 3. Spaces with daylight, from the per-space table of the report (screening). The full table, with all 22 spaces, is in the CSV published with this article.

Two things stand out. No space reaches the 55% the method cites, and the two examination rooms, the best lit, stop just short of 50%. And the rooms with the most daylight are also the rooms with the most sun: clinic waiting, reception, registration and both examination rooms each have an ASE of 23% to 37%. The floor's ASE is within 10% only because the large unlit core dilutes it.

## 3. Which spaces count

LEED computes sDA and ASE over the regularly occupied spaces, and leaves the choice of those spaces to the project team, with exclusions by space type [2]. The study does not make that choice: it counts every space it finds in the plan ("22 of 22 counted") and says so in the report. To show how much the choice matters, we recounted Table 3's figures without the stairs, electrical, mechanical, IT, linen, mail, housekeeping, staff washroom, staff lockers and the unnamed space. That leaves 10 spaces and 361 m². Weighting each space's percentage by its area gives an sDA of about 19%, an ASE of about 13% and 30% of the floor between 300 and 3,000 lux. The same arithmetic over all 22 spaces gives 11.5% against the report's 12%, so the recount is good to about a point.

The recount is our arithmetic on rounded values, not a run of the study, and the excluded list is an example, not a LEED determination. Its point is the direction: with the service rooms left out, sDA improves, and ASE moves from within 10% to over it. A design team reading the screening has to make this selection before the numbers mean anything for a credit.

## 4. Quality views

![Fig. 2. Quality views on Level 1 of the hospital example: points with a line of sight out and with a view meeting two of the four LEED v4.1 criteria, at a seated eye height of 1.07 m. Exported from the Workspace; a screening estimate.](research/cases/hospital-daylight-views/02-figure-2-1-quality-views.svg)

| Criterion | Value cited | Cited from | This model | Status |
|---|---|---|---|---|
| Line of sight to the outdoors, occupied floor | ≥ 75% | LEED v4.1 BD+C EQ Quality Views (as cited) | 58% | Below it (screening) |
| Quality view (2 of the 4 criteria), occupied floor | ≥ 75% | LEED v4.1 BD+C EQ Quality Views (as cited) | 11% | Below it (screening) |
| Spaces with quality views on ≥ 75% of their floor | none applied | reported for review | 0 of 22 counted spaces | Not assessed |

Table 4. Quality views against the cited thresholds (screening), from the exported report.

A line of sight out reaches 58% of the floor, much more than daylight does: a point only needs to see a window, not to receive 300 lux for half the year. The café is the clearest case, with a view out from 99% of its floor and an sDA of 5%. A quality view, which needs two of the four criteria of LEED v4.1 [4], reaches 11%. The report breaks the four criteria down: views in directions 90° apart, 2%; two of nature or sky, movement and objects 7.5 m or more away, 1%; a window within three times the head height, 49%; a view factor of 3 or more, 10%. On this floor nearly all quality views come from the combination of the third and fourth criteria near the windows. Per space, the examination rooms reach 32% and 33% quality views, the café 14%, and 9 spaces have no view out at all.

## 5. What a designer could take from it

The screening points to the plan rather than to the windows. The spaces without daylight hold half the floor area, and five of the façade rooms are already over the sun threshold. More glass would raise sDA in the perimeter rooms but also their ASE, which LM-83 and LEED treat as a risk of glare and overheating [1, 2]. The changes that the numbers argue for are planning ones: moving the occupied rooms now in the core (the volunteer office, health records, imaging control) to the façade and keeping services in the core, shallower clinic rooms, external shading on the sunny façades so that ASE falls without losing sDA, and internal glazing where a view out matters, for example in waiting areas. Each option can be run as a version of the model and compared with this one under the same weather and settings.

## 6. Limits

The run is a design-stage screening. The Daylight study's agreement with an annual Radiance simulation is documented in its method report: daylight autonomy within 1.0 to 1.4 points per point on average in four test rooms, ASE within 2 points, and sDA within 2 points in three rooms and 6.7 points low in one [7]. Those rooms are simple boxes; a deep hospital floor with many small rooms has not been compared. The sDA with blinds is a lower bound and the value without blinds an upper bound. The run used the Draft resolution. The location is a generic site, not a real hospital. The Quality views study judges view content from the model and its surroundings, which in this example are sparse, so the nature and movement criterion may be underestimated [8]. LEED points, the selection of regularly occupied spaces, space-type exclusions and the documentation a submission needs are not assessed. None of the results is a LEED submission, a code-compliance result or an engineering sign-off.

## 7. Reproducing the run

Serve the repository at the commit in `provenance.json` and run `node tools/case-hospital-daylight.cjs` with `TEST_BASE` set to the local server. The script writes the figures, the four CSV tables, `report.json` and `provenance.json` into `mvp/research/cases/hospital-daylight-views/`. In the product, the same result comes from opening the hospital example, choosing Level 1, running Daylight and Quality views and pressing Add to Export list under each.

# References

1. Illuminating Engineering Society, IES LM-83-12, Approved Method: IES Spatial Daylight Autonomy (sDA) and Annual Sunlight Exposure (ASE), IES, New York, 2012.
2. U.S. Green Building Council, LEED v4.1 Building Design and Construction, EQ credit: Daylight, USGBC, Washington, DC, 2019.
3. C.F. Reinhart, J. Mardaljevic, Z. Rogers, Dynamic daylight performance metrics for sustainable building design, LEUKOS 3 (2006) 7–31. [doi:10.1582/LEUKOS.2006.03.01.001](https://doi.org/10.1582/LEUKOS.2006.03.01.001)
4. U.S. Green Building Council, LEED v4.1 Building Design and Construction, EQ credit: Quality Views, USGBC, Washington, DC, 2019.
5. R.S. Ulrich, View through a window may influence recovery from surgery, Science 224 (4647) (1984) 420–421. [doi:10.1126/science.6143402](https://doi.org/10.1126/science.6143402)
6. A. Joseph, The impact of light on outcomes in healthcare settings, Issue Paper 2, The Center for Health Design, Concord, CA, 2006.
7. SimuSite Studio, Climate-based daylight screening in the browser: sDA, ASE and daylight factor from a 145-patch sky, checked against Radiance, SimuSite Research Notes, 2026. [simusites.com](https://simusites.com/mvp/#/blog/report-daylight)
8. SimuSite Studio, Screening quality views to the outdoors against the LEED v4.1 criteria with horizontal sight lines, SimuSite Research Notes, 2026. [simusites.com](https://simusites.com/mvp/#/blog/report-views)
