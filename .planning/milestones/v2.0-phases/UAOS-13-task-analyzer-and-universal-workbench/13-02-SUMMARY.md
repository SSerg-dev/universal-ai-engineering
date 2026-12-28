---
phase: UAOS-13-task-analyzer-and-universal-workbench
plan: "02"
status: complete
human_review: pending
---

# 13-02 — Universal Workbench

The workbench presents review-only drafts from the same offline analyzer used by CLI and HTTP. The offline server has no execution runtime. In approved-runtime mode, execution labels come from the verified definition. The browser sends the displayed definition and manifest as a precondition before invoking the existing engine.

| Requirement | Evidence |
|---|---|
| BLUE-01, UX-03 | [Transport tests](../../../../tests/integration/task-workbench.test.ts) compare the full CLI and HTTP drafts for QA, internal docs and unmatched tasks. [Angular tests](../../../../ui/src/app/workbench/workbench.spec.ts) check that the workbench renders the server identity and compatibility and discards inconsistent data. |
| BLUE-03 | Transport tests reject caller-supplied approval and verify analysis-only mode has no execution route. A stale execution precondition stops before the engine is invoked. |
| UX-01 | The Angular tests verify draft/approved state and execution evidence. The view reports analysis and execution progress, compatibility and gaps. |
| UX-02 | [Signed domain conformance tests](../../../../tests/integration/cross-domain-conformance.test.ts) verify that both approved runtimes expose the exact definition labels and revisions. The Angular tests verify those labels and the execution precondition. |

## Verification

- Node.js 26.11.1, `npm run validate`: 546 tests across 67 files, both TypeScript checks and build.
- `npm --prefix ui run validate`: 32 tests across four files and Angular production build.
- Live smoke test through Angular's dev proxy served `/workbench`, returned the same QA draft as the compiled CLI and confirmed no active domain in analyzer-only mode.
- PostgreSQL remained stopped with `universal-ai-engineering_retrieval-data` attached. Database and database-backed browser suites were outside this run.

CLI/HTTP landed in `13e2e07`, Angular in `98ee2fb` and the browser contract allowlist in `53dc4fb`. See the [plan](13-02-PLAN.md), [startup commands](../../../../README.md) and [ADR-0023](../../../../docs/architecture/decisions/ADR-0023-workbench-transport.md). ADR-0023 remains Proposed. Architectural review, human approval and stability are pending.
