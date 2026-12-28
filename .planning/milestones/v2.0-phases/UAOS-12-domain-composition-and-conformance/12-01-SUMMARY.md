---
phase: UAOS-12-domain-composition-and-conformance
plan: "01"
subsystem: approved-domain-composition
status: complete
human_review: pending
implementation_commit: 878e7b58a25e07f7d26b5af4e760b091dda3ab0c
---

# 12-01 — Approved domain composition

An operator selects the optional offline `internal-docs` example by its ID and supplies an independent local startup approval for its exact revision. Composition verifies compatibility and preflights the complete factory allowlist before constructing tools. CLI and HTTP share the registered-agent use case and expose the same domain identity and revision. Each run ID resolves to a journal inside that revision's directory.

## Atomic commits

| Commit | Change |
|---|---|
| `d4827fd` | Plan and proposed ADR-0020 |
| `878e7b5` | Approved composition, documentation profile, ports, tests and runbook |

## Evidence

- Phase 11 preflight: 12 tests passed in three targeted suites on the published base.
- Phase 12 focused test: four tests passed for exact approval, authorization before effects, factory selection and CLI/HTTP parity with journals.
- `npm run validate` on Node.js 26.11.1 passed project and core TypeScript checks, 520 tests in 62 files, and build.
- Docker inspection before and after the changes returned `exited` and the original `universal-ai-engineering_retrieval-data` mount. The persistent database was never started.

## Traceability and remaining scope

| Requirement | Evidence and scope |
|---|---|
| COMP-01 | Shared composition through actual CLI startup and Fastify server startup verified. |
| COMP-02 | Exact approved revision and allowlisted factories verified with rejection and no-construction assertions. |
| COMP-03 | The controlled Markdown example runs as an opt-in domain. Historical database-backed paths remain available through legacy selection. |

Plan 12-02 owns the QA domain and cross-domain conformance. ADR-0020 remains Proposed. Test approval records are synthetic, and a real run requires approval from the local operator.

## Self-Check: PASSED

The published Phase 11 base was isolated from local UI commits on a separate branch. Implementation, automated validation, architectural review and human approval remain separate.
