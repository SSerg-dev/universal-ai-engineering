---
phase: UAOS-11-engine-capability-and-domain-contracts
plan: "01"
subsystem: engine-contracts
tags: [architecture, zod, revision, tests]
key-files:
  created:
    - docs/architecture/decisions/ADR-0019-domain-capability-contracts.md
    - docs/architecture/universal-engine-boundaries.md
    - src/domain/capability-contracts.ts
    - src/domain/domain-definition-contracts.ts
    - src/application/prepare-domain.ts
    - tests/contracts/universal-engine-contracts.test.ts
  modified:
    - tests/contracts/dependency-boundaries.test.ts
---

# 11-01 — Engine contracts and immutable domain preparation

The proposed ADR defines strict domain and capability metadata, canonical content identity and separate approval evidence. The preparation entry validates unknown input before calling the identity port and returns a detached, deeply frozen definition or a sanitized error. The active iteration selector still serves the existing runtime. The catalog and compatibility reports are the scope of Plan 11-02.

## Commits

| Task | Commit | Result |
|---|---|---|
| 1 | `6a4e309` | ADR-0019, dependency diagram and boundary checks |
| 2 | `0c05cc7` | Strict Zod contracts, preparation entry and deterministic contract tests |

## Verification

- The initial focused tracer failed before implementation because the new module was absent.
- Boundary and evidence checks passed, 25 tests across two files.
- Final `npm run validate` passed outside the Windows sandbox on Node.js 26.x. This included both TypeScript checks, all 507 tests in 59 files and the build.
- Package manifests, lockfile and runtime composition were outside the change set.

## Deviations

Execution was limited to Plan 11-01. The plan ran inline and sequentially, with an atomic commit for each task.

## Self-Check: PASSED

The contract, public exports, regression tests and task commits are present. Architectural review, human approval and stability remain pending.
