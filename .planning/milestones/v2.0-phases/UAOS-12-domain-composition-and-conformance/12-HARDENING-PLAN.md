---
phase: UAOS-12-domain-composition-and-conformance
status: complete
scope: post-implementation hardening before Phase 13
---

# Phase 12 — Hardening

User authorized this wave on 2026-12-26 after the [architecture review](12-ARCHITECTURE-REVIEW.md).

1. Fail closed on duplicate/ambiguous QA JSON. Preserve valid supplied-result semantics; add targeted tests.
2. Implement an effect-free host manifest and exact revision, with a signed v2 approval binding the reviewed domain and host manifest. All approval and factory preflight checks occur before runtime construction.
3. Provide a separate trusted local operator workflow; no private key in engine/model/API, no default approval, no activation on review. Expose manifest revision and update the runbook. Test wrong/stale/missing/cross-domain approvals and CLI/HTTP parity.
4. Run focused tests and full validate without retries. Record evidence and preserve governance states. Phase 13 is not started.

Verification: [12-HARDENING-SUMMARY.md](12-HARDENING-SUMMARY.md).
