---
phase: UAOS-11-engine-capability-and-domain-contracts
plan: "02"
subsystem: engine-capability-compatibility
tags: [architecture, zod, compatibility, deterministic, tests]
requires:
  - phase: "11-01"
    provides: strict contracts and immutable domain revision
provides:
  - Immutable declarative capability catalog
  - Fail-closed compatibility report
  - Single effect-free preparation entry point
  - Governance-preserving capability inventory
affects: ["12"]
requirements-completed: [ENG-02, ENG-03, CAP-01, CAP-02, CAP-03, DOM-02, DOM-03]
key-files:
  created:
    - src/application/capability-catalog.ts
    - src/application/analyze-domain-compatibility.ts
    - src/domain/compatibility-contracts.ts
    - src/application/universal-engine.ts
    - tests/unit/capability-catalog.test.ts
    - tests/integration/domain-preparation.test.ts
    - docs/architecture/capability-inventory.md
completed: 2026-12-26
status: complete
---

# 11-02 - Capability compatibility and universal preparation

The immutable catalog holds declarative metadata and trusted host support, not live adapters. The compatibility analyzer emits sorted admitted, missing, conflicting and unnecessary entries. Unknown capabilities, missing or version-mismatched bindings, absent ports/contracts/adapter kinds, missing permissions, budget excess and conflicts fail closed. The universal engine exposes only prepare(rawDefinition); the returned definition and compatibility report have the same content revision. No domain is approved or executed.

## Commits

| Task | Commit | Result |
|---|---|---|
| 1 | `4c4d126` | Catalog, strict report contracts, analyzer and focused unit tests |
| 2 | `0b6b457` | Universal preparation entry, integration tests and capability inventory |

## Verification

- Codex ran the focused tracer RED before adding the entry point, then 39 targeted tests in 5 files passed.
- The Codex full validation gate passed 516 tests in 61 files, both TypeScript checks and build before its usage limit interrupted bookkeeping.
- Dot resumed on the same checkout, reviewed and committed the three staged Task 2 files, and independently repeated `npm run validate` on `0b6b457` (Node.js 26.11.1): 516 tests in 61 files, both TypeScript checks and build passed, exit 0.
- New architecture/inventory document links resolve; the phase changes no package/lockfile, existing runtime composition, CLI/HTTP adapters, database schema or Angular code. No persistent PostgreSQL operation or network-dependent test was needed.
- See [phase verification](11-VERIFICATION.md) for requirement and threat traceability.

## Deviations and continuity

Codex stopped after validation due to a usage limit. Dot recovered the staged changes and completed local bookkeeping without re-implementing existing code. No unrelated untracked file was staged. Phase 12 is the next planned work; it must bind approved domains and prove runtime and evidence parity, not assume compatibility is approval.

## Self-Check: PASSED

Implementation and automated validation are complete. ADR-0019 remains Proposed; architectural review, human approval and stability remain pending.
