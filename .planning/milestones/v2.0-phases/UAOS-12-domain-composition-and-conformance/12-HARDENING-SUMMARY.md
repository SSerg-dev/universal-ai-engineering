---
phase: UAOS-12-domain-composition-and-conformance
status: complete
verified: 2026-12-26
implementation_commit: 7c4f5428dc19ced21a4b1b5a623baab190324e99
human_approval: pending
---

# Phase 12 — Hardening verification

User authorized this wave after the [Phase 12 architecture review](12-ARCHITECTURE-REVIEW.md). The implementation follows proposed [ADR-0021](../../../../docs/architecture/decisions/ADR-0021-domain-host-manifest-approval.md). Neither Phase 13 nor real operator approval was started.

## Implemented

| Change | Commit | Evidence |
|---|---|---|
| QA duplicate and escaped-equivalent object keys fail closed; valid cases still work | `53a7a3b` | [Nine QA scenarios](../../../../tests/integration/qa-report-json.test.ts) |
| Effect-free review of exact domain plus versioned selected host manifest; v2 approval signs both revisions and operator label | `7c4f542` | [Composer](../../../../server/src/composition/create-approved-domain-runtime.ts), [signature verifier](../../../../server/src/composition/domain-approval.ts), [approval tests](../../../../tests/integration/approved-domain-composition.test.ts) |
| Separate local operator review/keygen/sign utility; existing v1 approvals rejected; no implicit activation | `7c4f542` | [Operator smoke test](../../../../tests/smoke/domain-approval-cli.test.ts), [runbook](../../../../docs/how-to/run-approved-domain.md) |
| CLI and HTTP report exact domain and manifest revisions on success and failure; new journals scoped by both, historical journals unchanged | `7c4f542` | [Cross-domain conformance](../../../../tests/integration/cross-domain-conformance.test.ts) |

The exact existing domain-definition digests remain valid as identities, but a v1 approval is not valid authority in the new domain path. Re-review and operator-sign the pair using a trusted public key. The legacy iteration-selected runtime, dependencies, PostgreSQL and document UI are unchanged by this wave.

## Automated verification

- Nine focused QA scenarios passed before the approval refactor; they were adapted to synthetic Ed25519 signatures and passed again.
- Both TypeScript checks and 19 targeted approved composition, cross-domain and QA tests passed without retries.
- Separate operator CLI smoke test passed: temporary Ed25519 key generation, no overwrite, unapproved/mismatched sign rejection, valid signature and separate CLI execution with public key only. Keys are synthetic and owned by the test; no real operator keys or approval created.
- `npm run validate` passed without retries on Node.js 26.11.1: 536 tests in 65 files, both TypeScript checks and build (exit 0). Previous MCP mitigation remains in place. A single successful full run is not a guarantee against every host startup delay.

## Remaining governance

ADR-0021 is Proposed. The mechanism assumes a trusted local operator controls the signing key and trusted startup public key; no remote identity/authentication or protection against a compromised OS is claimed. Host-declared implementation versions must be bumped for behavioral changes; manifest identity is not a hash of compiled binaries or document content. Future effectful factories need resource lifecycle/disposal before admission.

The next phase can plan a Task Analyzer that produces only a non-executable draft, uses review data, and cannot access the signing key or trusted approval configuration. Actual deployment and human acceptance remain separate decisions.
