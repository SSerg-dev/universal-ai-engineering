# Maintenance summary — server source layout

Date: 2026-12-29. Scope: source relocation and learning-lab documentation only. Baseline: `c793e7b55a818ac36ad7916c821e7b41217198ea`.

- Moved all 133 backend TypeScript files from `src/` to `server/src/`; 131 file blobs are identical and two fixture-import paths were adjusted. Angular remains under `ui/src/`. Root dependencies, configuration package and fixture/data locations remain unchanged; updated the bin path and matching lock metadata, test imports, UI protocol allowlist, emitted-path consumers and runbooks.
- All 51 Markdown links to relocated source resolve. Historical v2.0 evidence remains available at its original commit.
- First validation found one remaining old directory in the dependency-boundary test (ENOENT); corrected its source roots without weakening the boundary. The complete clean rerun passed: 552 server tests in 68 files, 35 Angular tests in 4 files, both TypeScript checks and builds.
- Real Chromium Workbench smoke passed (draft and approved QA, 412 refresh, 404/500 fail-closed, reload recovery: 0 automatic POSTs, 1 manual POST and engine run, 0 JavaScript exceptions). Compiled CLI analyzer and read-only domain review succeeded with the same QA definition and manifest revisions as the baseline.
- Permanent PostgreSQL stayed stopped throughout and `universal-ai-engineering_retrieval-data` remained present. Database-dependent suites were intentionally not rerun; no live database, production deployment, operator signature, or new human acceptance was created.

Outcome: verified local layout maintenance. Keep the accepted v2.0 engine as a learning laboratory. No new engine mechanisms or milestone were introduced. See [the learning roadmap](../../../docs/learning-roadmap-v2.ru.md) and [the plan](PLAN.md).
