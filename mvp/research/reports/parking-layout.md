---
id: report-parking-layout
sim: parking-layout
published: 2026-11-21
publishedText: 21 November 2026
auditText: 28 November 2026
title: Generating parking layouts: stall and aisle modules, a seeded search over row directions and exact stall assignment
type: Method and data report
summary: How the Parking layout study fills a drawn area with double-loaded rows of stalls, chooses among row directions and offsets with a seeded search, assigns stall types exactly per row, and checks every stall. The report gives the stall and aisle dimensions and their relation to published practice and the ADA Standards, reports the hand-checked tests, and flags the dimensions as editable assumptions rather than a bylaw.
image: img/home/parking-layout.jpg
imageAlt: A parking area filled with rows of stalls and aisles, with accessible stalls near the entrance
code: mvp/js/parking.js, mvp/js/site-access-ui.js, mvp/js/cad-export.js, mvp/js/workspace-chrome.js
tests: tests/parking.cjs, tests/workspace-parking.cjs, tests/parking-ada.test.mjs, tests/parking-network.test.mjs, tests/parking-defaults.cjs
keywords:
- Parking design
- Layout generation
- Accessible parking
- Dynamic programming
- Site planning
highlights:
- Default stalls are 2.5 × 5.0 m with a 6.0 m aisle at 90°; compact 2.3 × 4.6 m and large 2.7 × 5.5 m are optional; angled stalls use 4.8 m (60°) or 4.0 m (45°) one-way aisles.
- Row directions come from the area's longest edges and the structural grid; offsets are searched with a fixed seed, so a layout repeats exactly.
- Stall types are assigned exactly per row by count, priority or dynamic programming to target shares; every stall is checked again at the end.
- The accessible access aisle is 1.525 m, the 60 in of the 2010 ADA Standards (it was 1.5 m at the time of the audit), and each option notes when it has fewer accessible or van-accessible stalls than ADA Table 208.2 asks for its total.
- Tests match hand counts exactly (86 stalls in a 60 × 40 m lot at 90°, 38 at 60°, 30 at 45°).
---
# Abstract

Surface and structured parking occupies a large share of many sites, and its layout determines both capacity and circulation [1, 2]. Parking design manuals give stall and aisle dimensions for each stall angle, and accessibility standards set the size, number and location of accessible stalls [1, 3]. SimuSite's Parking layout study generates layouts for a drawn area, surface or underground. It lays double-loaded modules of stall, aisle and stall across the area at candidate row directions and offsets, cuts aisles to the free floor and connects them with cross aisles, keeps only aisles reached from an entrance, assigns stall types along each row exactly, and checks every stall at the end. It reports the stall count by type, the area per stall and three distinct options, and exports to DXF. This report documents the method and its dimensions. The geometry is verified against hand counts. The default dimensions are consistent with European practice and somewhat smaller than common North American practice; the accessible access aisle is marginally narrower than the ADA minimum, and the number of accessible stalls is set by the user rather than by the ADA scoping table. The dimensions are editable assumptions, not a bylaw.

# Body

## 1. Introduction

A parking module is the width of one aisle with a row of stalls on each side; its width and the stall pitch along the aisle depend on the stall angle, stall size and aisle width [1, 2]. Layout design chooses the row direction and position in the site to maximise usable stalls subject to circulation. The problem is a form of rectangle packing with constraints, generally solved by designers with templates and by software with heuristics [2]. Accessible stalls in the United States must follow the 2010 ADA Standards: an 8 ft (2,440 mm) wide car stall with a 60 in (1,525 mm) access aisle, or a van stall with a wider stall or aisle, in numbers set by Table 208.2, on the shortest accessible route to the entrance [3].

## 2. Method

### 2.1. Modules and candidates

For a stall of width w and length l at angle α to the aisle, the stall is drawn as a parallelogram w / sin α wide along the aisle and l sin α + w cos α deep. Aisles are 6.0 m for 90° stalls and for two-way traffic, 4.8 m one-way at 60° and 4.0 m one-way at 45°. Candidate row directions are those of the area's longest edges, the structural column grid when underground, and one the user sets; each is tried at several offsets across the module (and at offsets that put column lines between modules). The search uses a seeded random generator (mulberry32), so the same input gives the same layouts.

### 2.2. Aisles, connections and reach

For each candidate, the aisle strips are cut to the free floor (inside the area by the setback, clear of holes, obstacles and columns), and pieces shorter than two stalls are dropped. Cross aisles join neighbouring aisle lines at the ends of their overlap. Aisles within reach of an entrance, directly or by a connector across the rows, are kept; only rows along reached aisles receive stalls.

### 2.3. Stall assignment

Along each row, the free runs are found. Stall types are assigned per run exactly for the run lengths in one of three modes: (A) the maximum count; (B) the user's first type (for example large) first, then the rest; (C) a mix closest to target shares, by dynamic programming across runs over the counts of the tracked types. Accessible stalls with their access aisles are placed first, in the runs nearest an entrance. At the end every stall is checked again for being inside the area, clear of obstacles, aisles and other stalls, and on a reached aisle; a stall that fails is marked invalid and not counted. The best distinct candidates are shown as options A, B and C.

### 2.4. A working lot: circulation, islands, accessible spaces and numbers (added 28 November 2026)

The layout is now checked as a lot that drivers use, as parking design tools such as Transoft ParkCAD and TestFit treat it [5, 6]:

- **Dead ends.** An aisle that runs on past its last junction (a cross aisle, a connector or an entrance), with stalls along it, is a dead end. By default it ends in a turnaround: one aisle width at its end, across both stall rows. No stall is placed on the turnaround. Dead ends can be allowed instead, and are then counted and reported. Among layouts with the same number of stalls, fewer dead ends rank first.
- **One-way aisles.**
  - Neighbouring aisle lines run in opposite directions.
  - The cross aisles at both ends of their overlap carry the traffic from one to the next, so each pair forms a loop. A pair joined at one end only is reported.
  - Angled stalls lean the way the traffic in their aisle goes, so a driver enters them forwards.
  - The arrows on the plan follow these directions. Before, they alternated by drawing order and could point against the stalls.
- **Islands.** By default there is an island 1.8 m long at each end of each row. Optionally, a landscape island is placed every 10, 15 or 20 standard stalls. No stall sits on an island.
- **Accessible spaces.**
  - **Count:** by default it is raised to the 2010 ADA Standards' Table 208.2 for the lot found, with one in six van accessible (208.2.4) [3]. The count is estimated from the rows' capacity before the stalls are placed, so it can be one above the table for the final total.
  - **Shared aisles:** two accessible spaces of a type share one access aisle (502.3.4) [3].
  - **Placement:** they go at the end of the row nearest the building's doors (else the vehicle entrances).
  - The accessible route, slopes and signage are not checked.
- **Numbers and schedule.** Each row (each side of each aisle line, in order across the lot) gets a letter, and its stalls are numbered along it (A1, A2, …). The stall schedule (CSV) lists every stall counted with its type, size, row and position.

### 2.5. Editing the layout by hand, and the lot in 3D (added 30 November 2026)

A generated layout is a starting point. As in ParkCAD and TestFit, where rows, row ends and access points stay editable and the count updates [5, 6], the chosen layout can be changed by hand in the 2D plan:

- **Aisle lines.** Drag an aisle line across, or click it and press the arrow keys (0.1 m; 1 m with Shift). The stall rows on both sides follow it. Every line beyond it on that side moves with it, so neighbouring stall bands never overlap; a band left too thin holds no stalls.
- **Row ends.** Drag the dot at either end of an aisle line along it. This shortens or lengthens the line and its rows, never to less than 6 m. Rows are still cut to the free floor, as before.
- **Entrances.** Drag an entrance along the area's edge; it snaps to the nearest edge.
- **Direction.** Turn the rows in 5° steps or type an angle. The offset is then searched again at that direction, and the edits to aisle lines and row ends are reset.

Each change runs the same generator again on that one direction and offset, with the lines moved and trimmed. All the checks above still apply: reach from an entrance, dead ends, islands, accessible spaces and numbering. A change that breaks one is reported, not silently corrected. A change that leaves no aisle reached from an entrance says so, and Undo (Ctrl+Z) returns to the layout before it. Changes can be undone and redone. A layout can be kept with its count (Layout 1, 2, …) and recalled later, so edited versions can be compared. The stall schedule (CSV), DXF and SVG follow the layout shown.

**In 3D,** islands are raised 0.15 m with a kerb, and parked cars are shown in the stalls. The cars are an illustration of a full lot, not a parking demand study:

- **Occupancy** (85 % by default; 50 % or 100 % can be chosen) only decides how many stalls show a car.
- **Which stalls** are empty is fixed by each stall's number, so the same layout always looks the same.
- **Car size:** each car is drawn 0.4 m shorter and 0.5 m narrower than its stall.

Turning the cars off, changing the occupancy, editing and keeping layouts do not count as changed settings.

## 3. Parameters and their sources

Table 1. Dimensions of the Parking layout study (all editable).

| Parameter | Value | Reference practice | Audit status |
|---|---|---|---|
| Standard stall (European preset) | 2.5 × 5.0 m | European guidance commonly uses about 2.5 × 5.0 m [4]; US guidance often 2.6–2.75 × 5.5 m [1] | Assumption, consistent with European practice |
| Compact stall | 2.3 × 4.6 m | Compact stalls in US practice about 2.3–2.4 × 4.6–4.9 m [1] | Assumption |
| Large / SUV | 2.7 × 5.5 m | US standard stall sizes [1] | Assumption |
| Aisle at 90°, two-way (European preset) | 6.0 m | European guidance about 6.0–6.5 m [4]; US about 7.0–7.3 m [1] | Assumption, at the narrow end |
| One-way aisle at 60° / 45° (European preset) | 4.8 m / 4.0 m | Of the order given in design manuals [1, 4] | Assumption |
| Accessible stall and aisle | 2.5 m + 1.525 m | ADA 2010: 2,440 mm stall + 1,525 mm aisle [3] | Meets ADA dimensions (aisle corrected from 1.5 m on 21 November 2026) |
| Van-accessible stall and aisle | 2.5 m + 2.5 m | ADA 2010: 2,440 mm stall + 2,440 mm aisle (or 3,350 + 1,525) [3] | Meets ADA dimensions |
| Accessible count | Raised to ADA Table 208.2 and 208.2.4 for the lot found (since 28 November 2026; can be turned off, then 2 by default and a note shows any shortfall) | ADA Table 208.2 scales with total [3] | User-set; a note shows any shortfall against Table 208.2 |
| Search | Seeded, several offsets per direction | Engine choice | "The best found, not a proven optimum" |
| North American preset (default since 28 November 2026) | Space 2.6 × 5.6 m; parallel 2.6 × 6.7 m; drive aisle 6.0 m for spaces at 70–90°, 5.5 m at 50–70°, 4.0 m under 50° | City of Toronto Zoning By-law 569-2013, Chapter 200: 200.5.1.10(2)(A) and (C), 200.5.1(3) [7] | From the by-law as consolidated on 31 July 2024; the 4.0 and 5.5 m widths read here as one-way |
| Two-way aisle beside angled spaces (North American preset) | 6.0 m | The by-law gives one width per angle [7] | Engine assumption |
| Access aisle (North American preset) | 1.525 m | Toronto 1.5 m (200.15.1(3)) [7]; ADA 60 in (502.3.1) [3] | The larger, so both are met |
| Turnaround at a dead end | One aisle width long, across both stall rows | Engine choice | Assumption: room for a three-point turn by a car |
| Islands | 1.8 m long at row ends; optionally every 10/15/20 stalls | Engine choice | Assumption; to be set by the project's landscape requirements |

## 4. Verification and validation status

`tests/parking.cjs` compares the generator with hand layouts. In our run on 21 November 2026 all checks passed:

- A 60 × 40 m area at 90°: 86 stalls by hand and by the generator (rows of 24, 19, 19 and 24); the free search also finds 86 in 30 positions, with 45 % of the area in stalls.
- At 60°, a pitch of 2.887 m and a depth of 5.580 m give 38 stalls, equal to the hand count; at 45°, 3.536 m and 5.303 m give 30, equal to the hand count. These pitches and depths are w / sin α and l sin α + w cos α exactly.
- An L-shaped area with a hole gives options of 62, 59 and 51 stalls, every stall inside, clear and reached, with the 2 accessible stalls 9 m and 6 m from the entrance.
- Mode B fills the rows with large stalls first (64); mode C reaches 21 compact stalls of 72 (29.2 % for a 30 % target) and rescales target shares that add up to 160 %.
- Underground, 60 stalls avoid all 24 columns and the core.

`tests/workspace-parking.cjs` passed its Workspace checks (43 stalls in 1,288 m² with 2 accessible, 30.0 m² per stall; three options; editing stall types; DXF layers; a delivery van driven down an aisle without hitting a stall; and 42 underground stalls clear of 66 columns). In the end-to-end audit on 20 November 2026, with no area drawn, the study asked the user to draw one, as intended.

`tests/parking-network.test.mjs`, run on 30 November 2026, checks the hand edits in the generator. Moving aisle line 0 by 1.5 m gives 76 stalls instead of 104, with no overlap and every stall inside. Trimming a row to half its length gives 69. The same inputs give the same layout.

`tests/parking-edit.cjs` (Workspace, hospital example, the 56 × 23 m lot) passed on 30 November 2026:

- **3D:** 4 raised islands and 25 parked cars in 33 stalls; no cars when they are turned off.
- **Aisle line:** dragged 2.5 m across. The count stayed 33 there; Undo restored the layout.
- **Row end:** dragged 12 m in, from 33 to 24 stalls.
- **Entrance:** dragged 4 m along the west edge.
- **Selected line:** moved 0.1 m by the arrow key.
- **Rows:** turned from 0° to 5°.
- **Kept layout:** recalled with its 24 stalls.
- **Stall schedule:** listed the 24 stalls of the edited layout.

**Kept with the project (30 November 2026).** The parking area, its edits and the layouts kept were stored in the browser only; they are now part of the project (and its cloud copy), so they open on another device (tests/site-access-persist.cjs). The comparison figure "Stall area" was the 0–1 share of the area labelled m²; it is now the stall area in m² with the share in % beside it.

## 5. Discussion

**Dimensions are local.** Stall and aisle sizes vary between countries, cities and operators; North American practice uses larger stalls and wider aisles than European practice [1, 4]. The defaults give more stalls than a typical US bylaw would allow and should be set to local requirements before counts are reported.

**Accessible parking.** At the time of the audit the access aisle was 1.5 m, 25 mm short of the 2010 ADA Standards; it is now 1.525 m. The number of accessible stalls stays a user setting, because local rules differ, but each option now compares it with ADA Table 208.2 for the option's total, and with 208.2.4, which asks for one in six of them, and at least one, to be van-accessible [3]; a shortfall is listed in the option's notes. A unit test, `tests/parking-ada.test.mjs`, checks the aisle and the table's steps (1 space up to 25, 2 up to 50, ..., 2 % from 501 to 1,000, 20 plus one per 100 above 1,000). The two parking test files above pass after the change. The study places accessible stalls nearest an entrance, which follows the location requirement in spirit; it does not check slopes or the accessible route.

**Optimality.** A seeded search over directions and offsets finds good layouts but not proven optima; exact assignment within each row means the remaining loss is in the choice of rows. The study says so in its results.

## 6. Conclusion

The Parking layout study's geometry and stall assignment are verified exactly against hand layouts. Its dimensions are editable assumptions consistent with European practice; for US projects, the stall and aisle values should be set to the bylaw, and the accessible count raised to what the option's notes ask for under ADA Table 208.2.

# References

1. Urban Land Institute, National Parking Association, The Dimensions of Parking, 5th ed., Urban Land Institute, Washington, DC, 2010.
2. A.P. Chrest, M.S. Smith, S. Bhuyan, M. Iqbal, D.R. Monahan, Parking Structures: Planning, Design, Construction, Maintenance and Repair, 3rd ed., Springer, Boston, 2001.
3. U.S. Department of Justice, 2010 ADA Standards for Accessible Design, sections 208 and 502, Washington, DC, 2010.
4. FGSV, Empfehlungen für Anlagen des ruhenden Verkehrs (EAR 05), Forschungsgesellschaft für Straßen- und Verkehrswesen, Cologne, 2005 (amended 2012).
5. Transoft Solutions, ParkCAD: parking lot design software, product page. [transoftsolutions.com](https://www.transoftsolutions.com/parking-lot-design/parkcad/)
6. TestFit, Parking Solver, product page. [testfit.io](https://www.testfit.io/product/parking-solver)
7. City of Toronto, Zoning By-law 569-2013, Chapter 200 Parking Space Regulations (consolidation of 31 July 2024). [toronto.ca](https://www.toronto.ca/zoning/bylaw_amendments/ZBL_NewProvision_Chapter200.htm)
