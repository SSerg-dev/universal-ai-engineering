---
phase: "11"
slug: "engine-capability-and-domain-contracts"
status: validated
nyquist_compliant: false
wave_0_complete: true
created: "2026-12-03"
---

# Phase 11 — Validation Strategy

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 5 |
| **Config file** | `vitest.config.ts` |
| **Quick run command** | `npm test -- tests/contracts/universal-engine-contracts.test.ts tests/unit/capability-catalog.test.ts tests/integration/domain-preparation.test.ts` |
| **Full suite command** | `npm run validate` |
| **Estimated runtime** | ~60 seconds |

## Sampling Rate

- After each task: run its focused non-watch Vitest target plus `npm run typecheck:core` when core code changes.
- After each plan: run `npm run typecheck && npm run typecheck:core` and focused Phase 11 tests.
- Before verification: run `npm run validate`.
- Maximum targeted feedback latency: 30 seconds.

## Per-Task Verification Map

| Task | Plan | Wave | Requirements | Threats | Test |
|------|------|------|--------------|---------|------|
| 11-01-01 | 01 | 1 | ENG-01, DOM-01..03 | T-11-01, T-11-02 | architecture + contract |
| 11-01-02 | 01 | 1 | CAP-01, CAP-03, DOM-01..03 | T-11-01, T-11-02 | contract + integration |
| 11-02-01 | 02 | 2 | CAP-01..03 | T-11-03, T-11-04 | unit |
| 11-02-02 | 02 | 2 | ENG-02..03, CAP-02..03 | T-11-03, T-11-04 | integration + full suite |

## Wave 0 Requirements

Existing TypeScript, Vitest and boundary-test infrastructure covers all phase requirements; no dependency or fixture installation is needed.

## Manual-Only Verifications

None. Human approval of the architecture remains a separate post-implementation governance state, not a substitute for automated behavior checks.

## Validation Sign-Off

- [x] Focused commands have non-zero/zero-test failure directions.
- [x] All nine Phase 11 requirements are covered.
- [x] Full suite is green on Node.js 26.x.
- [x] Architecture review and human approval remain pending until explicitly recorded.

Final evidence: 39 focused tests in 5 files and full validation with 516 tests in 61 files passed on Node.js 26.11.1; see [11-VERIFICATION.md](11-VERIFICATION.md). Nyquist compliance has not been separately audited. The implementation verification is not human approval.
