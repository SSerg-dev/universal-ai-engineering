---
phase: UAOS-14-consolidation-removal-and-evidence
reviewed_commit: 4d25e83dc18965c0bccb444b2936b05a3c8c155c
status: reviewed-with-findings
acceptance: pending
---

# Phase 14 — Architecture review and v2.0 acceptance verdict

**Current verdict: accepted by the operator on 2026-12-27.** The offline composition and revision binding are verified for the two registered domains and the approved QA suite. The failed-journal finding was resolved in a follow-up, and all release checks passed on the candidate. See [final release verification](14-ACCEPTANCE-VERIFICATION.md). Stability remains pending.

## Verified boundaries

| Boundary | Reviewed behavior |
|---|---|
| Domain preparation and composition | The pure core validates and checks compatibility. The host verifies operator approval, resolves the exact capability and factory bindings, then checks the signed manifest before constructing tools. QA and internal-docs use one engine. [Composer](../../../../server/src/composition/create-approved-domain-runtime.ts), [cross-domain tests](../../../../tests/integration/cross-domain-conformance.test.ts) |
| DOM-03 approval and suite identity | The declared evaluation binding selects a host-supplied, validated suite. Its content revision and evaluator version are included in the approval manifest. Changing a fixture invalidates a previously signed manifest while leaving the definition revision unchanged. The non-evaluated internal-docs profile keeps its manifest shape. [ADR-0024](../../../../docs/architecture/decisions/ADR-0024-approved-domain-evaluation.md), [composition tests](../../../../tests/integration/approved-domain-composition.test.ts) |
| DOM-03 report publication | On the successful QA path, stored reports match CLI output and reference real case journals under the same domain and manifest revisions. Both mismatched revisions and a mismatched suite are rejected, concurrent publication uses an exclusive destination, and cancellation before publication leaves no report. [Report publisher](../../../../server/src/adapters/outbound/filesystem-evaluation-report.ts), [integration tests](../../../../tests/integration/approved-domain-evaluation.test.ts) |
| Draft and Workbench isolation | Drafts are data-only. The analyzer-only API has no execution route. The Workbench takes labels from verified active metadata, and its revision precondition is checked before execution. [Workbench contract](../../../../docs/architecture/decisions/ADR-0023-workbench-transport.md), [transport tests](../../../../tests/integration/task-workbench.test.ts) |
| Compatibility and cleanup | The Phase 14 cleanup removed TypeScript-only declarations. The offline baseline and historical evidence remain reachable. The source tree relocation is tracked separately. [14-01 inventory](14-01-SUMMARY.md) |

## Finding R14-01 — Failed evaluation can cite a journal that was never written

**Severity: medium. Acceptance condition: resolve evidence semantics.** A journal write failure at `run.started` returns a `runId` and `JOURNAL_FAILURE` from the [agent loop](../../../../server/src/application/agent-loop.ts). The [evaluation runner](../../../../server/src/application/run-approved-domain-evaluation.ts) folds this into the generic `execution-failed` verdict and publishes the run ID. The saved report cannot tell the operator whether a journal exists or is complete. The gate correctly fails and the revision pair stays bound.

Independent reproduction on the compiled code used the registered agent with a journal adapter that threw on its first append and an in-memory evaluation publisher. Observed one append attempt, zero persisted events, one published report, and an `execution-failed` case with `gate.passed: false`. No database or real operator credentials were involved.

Either prevent publication when mandatory journal evidence cannot be written, or represent the unavailable evidence explicitly in the versioned report and runbook. Cover both a first-append failure and a failure to persist terminal evidence, with neither case eligible to pass.

**Resolution:** The report schema now requires a per-case evidence status. `JOURNAL_FAILURE` marks evidence as unavailable, preserves the correlation ID and forces a failed case and gate. Integration tests use the registered agent with failures at the start, success terminal and failure terminal events. Each scenario saves the same failed report that the CLI prints with exit code `2`. See [ADR-0025](../../../../docs/architecture/decisions/ADR-0025-evaluation-journal-evidence.md) and the [regression suite](../../../../tests/integration/approved-domain-evaluation.test.ts).

## Final acceptance checklist

| Check | State |
|---|---|
| Offline build and tests | The review reran 36 focused tests in nine files. After R14-01, `npm run validate:all` passed both builds, 552 backend and 32 Angular tests. See [DOM-03 verification](14-DOM-03-SUMMARY.md) for the prior baseline. |
| Report evidence on journal failure | Resolved in the R14-01 follow-up. Start and terminal failures are explicitly unavailable and cannot pass the gate. |
| Database and dependent browser suites | Passed 51 database tests and 8 real-browser scenarios against separate disposable PostgreSQL containers. Both were removed. The permanent container remained stopped with the same volume. [Release verification](14-ACCEPTANCE-VERIFICATION.md) |
| Workbench browser coverage | Passed in real Chrome on the release candidate. Draft rendering and approved QA execution were verified through the production Angular bundle and a loopback API. See the [browser evidence](14-WORKBENCH-BROWSER.md). |
| Operator acceptance | Recorded in the [v2.0 acceptance record](../../v2.0-APPROVAL.md). Runtime approvals still require a separate signature for the intended environment. Stability remains pending. |

The trusted local host owns startup configuration, keys, suite definitions and the report directory. Report binding records evaluation provenance inside that boundary. Remote identity, report attestation against a compromised filesystem, and lifecycle support for future effectful factories remain outside the current local profiles. The [review packet](../../../../docs/reviews/V2-ARCHITECTURE-REVIEW-PACKET.md) retains requirement traceability.
