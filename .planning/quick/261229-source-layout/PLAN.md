# Maintenance plan — separate server and UI source trees

Baseline: `c793e7b55a818ac36ad7916c821e7b41217198ea` (accepted v2.0 foundation plus Workbench recovery regression).

## Scope

- Relocate the entire root `src/` to `server/src/`. Keep `ui/src/`, the root package, tests, fixtures, scripts, and configuration in place.
- Update TypeScript roots, test and UI imports, the CLI binary/lock entry, compiled output consumers, local runbooks and live Markdown source links. Do not rewrite historical evidence or change runtime contracts, dependencies, approvals or database storage.
- Preserve the baseline as a learning laboratory: trace one agent loop, then small multi-agent/orchestrator exercises only when needed.

## Verification and rollback

Build with empty generated output directories; run `npm run validate:all`, the database-free `node scripts/check-workbench-browser.mjs`, compiled CLI and loopback analyzer smoke. Verify package bin and lock match, links to relocated source resolve, and dependency boundaries hold. Keep permanent PostgreSQL stopped and its volume intact. Defer live database suites unless separately authorized. The previous Git commit is the rollback point; preserve generated outputs separately before the clean build.
