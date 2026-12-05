# Retired browser tests (2026-12-05)

These browser tests were taken out of CI (`.github/workflows/browser-smoke.yml`) on 2026-12-05, during launch-month item 1 (CI on `main` green). Each one drives a page that people can no longer open:

- the standalone engine pages (`#eng`, `mvp/js/sim-engine.js`), retired when studies moved into the Workspace;
- the old `#grid` simulation catalogue;
- the classic homepage (`#/home-classic`), which redirects to `#/` since 2026-11-15.

None was skipped to make CI green. Each was checked to fail only because its page is gone. The files stay in `tests/` so the checks can be ported if a page returns.

CI now runs the maintained regression list (`tests/regression-list.txt`, the list run before every merge) in `.github/workflows/regression.yml`, split over 8 jobs.

| Retired test | What it checked | Why it can't run | Current coverage (in `tests/regression-list.txt` unless marked) |
|---|---|---|---|
| `home-hero.cjs` | Interactive sun hero on the classic homepage | `#/home-classic` redirects to `#/`; the hero is only in `mvp/home-preview.html`, which nothing links | Homepage: `home-features`; hero engine: `hero/toronto.test.cjs` (browser-smoke) |
| `sun-period.cjs` | Sun hours date range, export with range provenance (standalone page) | Opens `#eng` | `simulation-workflow`, `workspace-motion5` (period); `study-evidence` (provenance) |
| `climate-studies.cjs` | Radiation, UTCI, wind comfort from the project EPW (standalone pages) | Opens `#eng` | `results-batch-workspace-only`, `workspace-surfaces`, `pro-batch1`, `project-climate`, `shared-conditions` |
| `selected-layouts.cjs` | Layout of selected studies incl. level-wide room acoustics (standalone pages) | Opens `#eng` | `workspace-vent-acoustics`, `mvp-results-compare`, `laptop-layout` (laptop-layout.yml) |
| `simulation-header.cjs` | Settings header of a standalone study page | Waits for `#eng[data-pc-settings-ready]` | `study-unified-ui` (study-unified.yml), `unified-simulation-audit` |
| `simulation-startup.cjs` | Startup of the ventilation study page | Waits for `#eng` | `workspace-vent-acoustics` |
| `unified-results.cjs` | Results panel of the standalone pages | Opens `#eng` | `results-batch-workspace-only`, `first-study-report` |
| `workflow.cjs` | Plan Studio to study handoff through the standalone page | Waits for `#eng[data-pc-settings-ready]` | `handoff-ui` and `workbench-editing` (handoff-review.yml), `first-study-report` |
| `simulation-fit.cjs`, `short-simulation-window.cjs` (and their shared helper `simulation-panel-scroll.cjs`) | Scrolling of the old catalogue panel at short window heights | Wait for the old `#grid` | `laptop-layout` (five window sizes, no sideways scroll, study card inside the window) |

`imported-model-all-studies.cjs` was in neither CI nor the regression list, and it also waits for the old `#grid`. Imported models running every study are covered by `workspace-mesh-store`, `workspace-import-levels` and `workspace-large-import`.

Tests updated rather than retired on the same day:

- `mvp-dashboard.cjs` now covers the account side as it is today. The old Dashboard and Activity pages were removed on 2026-11-16, and `#/activity` redirects to the project list. The test checks the project list signed out, Log in, the avatar menu, Account tabs, backup and restore, profile, notifications and log out.
- `acoustics.cjs`: the old `#/tool/acoustics` address now opens the Workspace with Acoustics selected.
- `ui-unification.cjs`: waits for the Workspace to build its panels before checking it has content.
- `tests/validation/sun_shadow_engine.cjs`: chooses Custom settings and answers the engine's scale and size notes, as a person would. The test wall in `sun_shadow.py` is now 80 m long; see `mvp/VALIDATION.md` §2.

## CI on slow runners

GitHub's runners have 2 cores and no GPU, so the Workspace's WebGL runs in software, several times slower than on a desktop. In the first CI runs of the full list, a different handful of tests ran out of time in each run (Playwright's 30 s default, or a fixed pause written for a desktop). None failed a check of what the product does. `.github/workflows/regression.yml` therefore:

- preloads `tests/ci-slow-runner.cjs`, which raises Playwright's default limits to 120 s and makes fixed pauses 3 times longer (timing only; no check is changed);
- runs a failed test once more (`RETRY=1` in `tests/run-regression.sh`). A test that fails twice fails the job. Tests that needed the second run are listed at the end of the job log and in `retried.txt` in the job's logs, so a test that keeps needing it can be looked at.

Leaving the Workspace after heavy runs pauses the page for 18–48 s on the software renderer (freeing WebGL contexts waits on queued GPU work). Whether people notice a pause on real GPUs is a question for launch-month item 16.
