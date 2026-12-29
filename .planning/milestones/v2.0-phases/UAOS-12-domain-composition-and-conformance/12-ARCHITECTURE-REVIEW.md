---
phase: UAOS-12-domain-composition-and-conformance
reviewed: 2026-12-26
reviewed_commit: 1a978b40419276da31505ad96e2746e4e9217f45
status: reviewed-with-follow-ups
human_approval: pending
---

# Phase 12 — Architecture review before Phase 13

## Verdict

The two existing deterministic local conformance profiles are sound within the trust boundary documented in [ADR-0020](../../../../docs/architecture/decisions/ADR-0020-approved-domain-composition.md). No critical architecture blocker was identified for those profiles. This is a read-only design/code review of Phase 12, not production readiness or human approval. Do not treat the current approval-record format as a remote authentication mechanism.

## Verified architecture

- [Approved composer](../../../../server/src/composition/create-approved-domain-runtime.ts): selected domain ID, strict approval ID and exact content revision, compatible host profile, runnable input profile and every exact factory tuple are checked before construction. The registry receives only selected tools and the approved budget.
- [Host selector](../../../../server/src/composition/select-approved-domain.ts): hardcoded host profiles; no runtime module or adapter installation from untrusted input.
- [Local domain core](../../../../server/src/composition/local-domain-core.ts): revision-scoped journal path.
- [Cross-domain tests](../../../../tests/integration/cross-domain-conformance.test.ts) and [approved composition tests](../../../../tests/integration/approved-domain-composition.test.ts): CLI/HTTP success parity, mismatched approvals, binding preflight and isolation are tested. Original v1 runtime is retained.
- UI recovery is separate: the two existing UI commits were restored on the Phase 12 branch. 30 Angular tests, the build and eight real Chrome scenarios passed, including native file selection, explicit confirm, refresh, source retrieval and search.

## Findings and required follow-ups

| Priority | Finding | Recommended acceptance condition |
|---|---|---|
| High — gate for Phase 13 | Approval is a trusted local process record, not authentication. A user or model must not be able to manufacture approval through the blueprint endpoint or UI request. See [composer](../../../../server/src/composition/create-approved-domain-runtime.ts) and [CLI startup](../../../../server/src/adapters/inbound/cli.ts). | Separate draft generation and trusted operator approval. Invalid, missing, forged, cross-domain or stale approval cannot activate a runtime. |
| Medium — gate before dynamic activation | [Content identity](../../../../server/src/application/prepare-domain.ts) hashes domain definition only, while [compatibility](../../../../server/src/application/analyze-domain-compatibility.ts) resolves current host metadata. An adapter/catalog implementation update may leave the domain digest unchanged. | Bind approval to an exact resolved host capability/adapter/config manifest revision, or explicitly invalidate and reapprove when the host profile changes. Do not silently reuse old approvals after changes. |
| Medium — QA correctness | [QA report input](../../../../server/src/composition/qa-report-domain.ts) uses JSON.parse before strict Zod validation. Duplicate keys are collapsed, e.g. a case declaring both failed and passed can end as passed. This is not proof of executed QA. A direct synthetic test on 2026-12-26 reproduced FAIL for an ordinary failed case and PASS for the same case with duplicate status keys (failed followed by passed). | Reject ambiguous JSON keys or accept one canonical structured report; test duplicate status/id keys, duplicates in the cases list, malformed and over-limit input. |
| Low — UX parity | [CLI](../../../../server/src/adapters/inbound/cli.ts) presents domain/revision on success whereas [HTTP](../../../../server/src/adapters/inbound/http.ts) includes headers on failed domain runs too. | Show the same domain/revision and safe failure state via CLI, HTTP and future workbench. |
| Low — future resource ownership | [Composer](../../../../server/src/composition/create-approved-domain-runtime.ts) preflights tuples, but currently has no disposal protocol if a later factory or descriptor check fails. Both current profiles are local/read-only. | Define lifecycle, rollback and disposal before introducing effectful/network/write adapter factories. |

## MCP stability

[Phase 12 verification](12-VERIFICATION.md) reports 523 tests passing with retries, not a clean first-pass gate. Legacy MCP code is outside the new composition path. A read-only review of the installed pinned SDK and local tests plus repeated no-retry runs established that the client launches a discovery probe and then a real stdio session. On Windows, baseline run 3 failed four tests (integration negotiation, shared loop, HTTP and CLI) after two clean targeted runs. A direct five-session measurement recorded one negotiation failure at 1042 ms and one successful tool-list operation at 985 ms. The 1000 ms cold startup sub-deadlines are too tight.

The startup-stage discovery/connect/list allowances were increased from 1000 ms to 2000 ms; an initial hardened combined run still had one CLI failure while the MCP integration suite passed. Five standalone CLI launches passed (1471–2520 ms). After adding safe CLI failure diagnostics, three consecutive targeted MCP/CLI runs passed 14 tests each without retries, then plain npm run validate passed 523 tests across 63 files, both TypeScript checks and build (exit 0). This is evidence of improvement, not a guarantee that intermittent host startup delays are eliminated. Preserve the existing protocol pin, zero retries, call timeout 1000 ms, 4000 ms tool budget, 5000 ms run budget, cancellation and fail-closed validation. A passing rerun alone is not proof of eliminating flakiness.

## Next wave

The MCP mitigation has first-pass validation and remains subject to intermittent host startup delays. Implement the QA duplicate-key hardening and design the separate approval/manifest binding contract. Then plan Phase 13 Task Analyzer with a non-executable draft and an independently trusted human approval gate. Do not mark ADR-0020 Accepted, project approval or stability complete without the operator's explicit decision.
