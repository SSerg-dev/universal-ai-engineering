---
phase: UAOS-13-task-analyzer-and-universal-workbench
plan: "01"
subsystem: task-analysis
status: complete
human_review: pending
implementation_commit: 29f7a868028caaab557cfe9c003f4837efb8648f
---

# 13-01 — Draft-only Task Analyzer

The analyzer accepts task text, parses one bounded provider proposal and returns an immutable `task-blueprint-1.0` draft. It compares the proposed definition's exact revision with trusted review profiles for `qa-report` and `internal-docs`. Unmatched or unsupported needs remain explicit. The provider only receives task text and reference definition bodies.

| Commit | Change |
|---|---|
| `53fe937` | ADR-0022, 13-01 plan and deferred `server/src/` assessment |
| `29f7a86` | Analyzer contracts, offline provider, trusted review composition and tests |

| Requirement | Evidence |
|---|---|
| BLUE-01 | [Analyzer integration tests](../../../../tests/integration/task-analyzer.test.ts) verify strict drafts with goals, inputs, capabilities, adapter bindings, policies, evaluation ideas and open decisions. |
| BLUE-02 | Tests cover unknown and mixed tasks, altered revisions, explicit gaps and confidence limits. |
| BLUE-03 | Duplicate keys, privileged fields and malformed drafts fail closed. The existing signed approval path rejects a draft submitted as an approval. |
| BLUE-04 | Tests run the offline adapter against real read-only review snapshots and substitute an independent provider. |

Threats T-13-01, T-13-02 and T-13-03 are exercised by the hostile provider, altered revision, unsupported task and confidence tests. The shared JSON parser preserves existing QA duplicate-key behavior.

## Verification

- Initial targeted run was red before the analyzer module existed.
- Focused analyzer, QA JSON and core boundary suites passed 19 tests.
- `npm run validate` on Node.js 26.11.1 passed both TypeScript checks, all 543 tests across 66 files, and build without retries.
- PostgreSQL stayed stopped with `universal-ai-engineering_retrieval-data` attached. Database and browser suites were outside this offline verification.

## Self-Check: PASSED

[ADR-0022](../../../../docs/architecture/decisions/ADR-0022-draft-task-analyzer.md) remains Proposed. Plan 13-02 owns CLI, HTTP and Angular presentation. Architectural review, human approval and stability remain pending.
