# Universal Agentic OS v2.0 — Architecture review packet

This packet covers the implementation through Phase 14. See the [review verdict](../../.planning/milestones/v2.0-phases/UAOS-14-consolidation-removal-and-evidence/14-ARCHITECTURE-REVIEW.md), [project scope](../../.planning/PROJECT.md), [roadmap](../../.planning/ROADMAP.md) and [offline verification](../../.planning/milestones/v2.0-phases/UAOS-14-consolidation-removal-and-evidence/14-02-SUMMARY.md).

## Design to review

| Boundary | Implementation and decision |
|---|---|
| Pure engine | The application prepares a strict domain definition and computes compatibility against host metadata before any runtime composition. Unknown capabilities, ports, permissions and budget excess are explicit gaps. [Engine contracts](../architecture/decisions/ADR-0019-domain-capability-contracts.md) |
| Approved composition | The host selects one registered domain and verifies a trusted operator approval for the exact definition and host manifest. Exact factory tuples are preflighted before construction and only admitted tools reach the shared engine. [Approved composition](../architecture/decisions/ADR-0020-approved-domain-composition.md), [manifest approval](../architecture/decisions/ADR-0021-domain-host-manifest-approval.md) |
| Draft analysis | The provider-neutral analyzer returns a strict, immutable draft. The offline provider matches whole supported reference requests. Unmatched tasks report gaps and drafts carry no authority. [Draft analyzer](../architecture/decisions/ADR-0022-draft-task-analyzer.md) |
| Interfaces | CLI, HTTP and Angular expose the draft identity and compatibility. The workbench reads labels from verified active metadata and submits the displayed revisions as an execution precondition. Analyzer-only startup has no execution route. [Workbench transport](../architecture/decisions/ADR-0023-workbench-transport.md) |
| Approved-domain evaluation | A declared host suite is bound by digest to the approved manifest. The QA profile evaluates through the shared runtime and publishes reports under both approved revisions. [Evaluation evidence contract](../architecture/decisions/ADR-0024-approved-domain-evaluation.md) |
| Compatibility surface | The two migrated offline domains share the same typed loop. Historical iterations remain callable through the compatibility selector, and their artifacts remain available without deciding admissibility in the approved-domain path. [Dependency inventory](../../.planning/milestones/v2.0-phases/UAOS-14-consolidation-removal-and-evidence/14-01-SUMMARY.md), [archived foundation](../../.planning/MILESTONES.md) |

## Requirement evidence

| ID | Phase | Evidence and scope |
|---|---:|---|
| ENG-01 | 11 | The core-only typecheck and [dependency boundary tests](../../tests/contracts/dependency-boundaries.test.ts) exclude infrastructure and concrete domain composition. |
| ENG-02 | 11 | The [preparation tests](../../tests/integration/domain-preparation.test.ts) exercise one effect-free typed entry point. |
| ENG-03 | 11 | The [capability inventory](../architecture/capability-inventory.md) describes optional capabilities and retains their review states. Inventory entries do not imply migrated runtime adapters. |
| CAP-01 | 11 | [Contract tests](../../tests/contracts/universal-engine-contracts.test.ts) verify strict descriptor metadata and [catalog tests](../../tests/unit/capability-catalog.test.ts) verify stable registration. |
| CAP-02 | 11 | [Catalog tests](../../tests/unit/capability-catalog.test.ts) cover admitted, missing, conflicting and unnecessary entries with deterministic ordering. |
| CAP-03 | 11 | [Catalog tests](../../tests/unit/capability-catalog.test.ts) verify missing ports, adapter kinds and permissions fail closed. |
| DOM-01 | 11 | [Contract tests](../../tests/contracts/universal-engine-contracts.test.ts) verify the strict versioned definition and canonical identity. |
| DOM-02 | 11 | [Contract tests](../../tests/contracts/universal-engine-contracts.test.ts) reject invalid input before digesting and [catalog tests](../../tests/unit/capability-catalog.test.ts) reject work over the host budget. |
| DOM-03 | 11 | [Contract tests](../../tests/contracts/universal-engine-contracts.test.ts) prove immutable definition identity. [Cross-domain tests](../../tests/integration/cross-domain-conformance.test.ts) cover approved execution and [approved evaluation tests](../../tests/integration/approved-domain-evaluation.test.ts) verify both revisions, persisted reports, journal references and mismatch rejection. |
| COMP-01 | 12 | [Cross-domain tests](../../tests/integration/cross-domain-conformance.test.ts) compare CLI and Fastify execution, domain/manifest revisions and journals. |
| COMP-02 | 12 | [Composition tests](../../tests/integration/approved-domain-composition.test.ts) verify signed approval, freshness, manifest and binding preflight, and configured tool isolation. |
| COMP-03 | 12 | [Cross-domain tests](../../tests/integration/cross-domain-conformance.test.ts) run internal-docs as a selectable host profile. The original fixture CLI remains a compatibility entry point. |
| COMP-04 | 12 | [Cross-domain tests](../../tests/integration/cross-domain-conformance.test.ts) run QA and internal-docs against the shared engine. [QA input tests](../../tests/integration/qa-report-json.test.ts) exercise validation and gate outcomes. |
| BLUE-01 | 13 | [Analyzer tests](../../tests/integration/task-analyzer.test.ts) verify structured drafts and [transport tests](../../tests/integration/task-workbench.test.ts) reproduce CLI/HTTP parity. |
| BLUE-02 | 13 | [Analyzer tests](../../tests/integration/task-analyzer.test.ts) verify unmatched needs, confidence limits and changed-definition behavior. |
| BLUE-03 | 13 | [Analyzer tests](../../tests/integration/task-analyzer.test.ts) reject privileged fields and draft-as-approval. [Transport tests](../../tests/integration/task-workbench.test.ts) reject activation inputs and stale execution preconditions. |
| BLUE-04 | 13 | [Analyzer tests](../../tests/integration/task-analyzer.test.ts) replace the offline provider through the same port and validate the same draft contract. |
| UX-01 | 13 | The [workbench template](../../ui/src/app/workbench/workbench.html) displays compatibility, approval state, progress and execution evidence. [UI tests](../../ui/src/app/workbench/workbench.spec.ts) verify draft and approved execution views. |
| UX-02 | 13 | [Cross-domain tests](../../tests/integration/cross-domain-conformance.test.ts) verify contract-sourced labels for each approved domain and [UI tests](../../ui/src/app/workbench/workbench.spec.ts) verify rendered labels. |
| UX-03 | 13 | [Transport tests](../../tests/integration/task-workbench.test.ts) compare complete CLI/HTTP drafts and [UI tests](../../ui/src/app/workbench/workbench.spec.ts) verify rendered identity and compatibility with runtime validation. |
| GOV-01 | 14 | [Archived foundation](../../.planning/MILESTONES.md), [historical threat model](../../.planning/milestones/v1.0-phases/UAOS-09-guardrails-approval/09-THREAT-MODEL.md), [Phase 1 approval](ITERATION-01-approval.json) and [current selectors](../../server/src/composition/select-approved-domain.ts) preserve history and keep runtime authority in the host. |
| GOV-02 | 14 | [Cross-domain conformance](../../tests/integration/cross-domain-conformance.test.ts) and [composition checks](../../tests/integration/approved-domain-composition.test.ts) verify only the migrated offline document lookup and QA tools are admitted. Legacy PostgreSQL, MCP and other optional capabilities retain their own evidence. |
| GOV-03 | 14 | The [removal inventory](../../.planning/milestones/v2.0-phases/UAOS-14-consolidation-removal-and-evidence/14-01-SUMMARY.md) checks live and test consumers and records declaration-only cleanup. The folder move remains a separate maintenance task. |
| GOV-04 | 14 | The [review states](#review-states) and [offline verification](../../.planning/milestones/v2.0-phases/UAOS-14-consolidation-removal-and-evidence/14-02-SUMMARY.md) distinguish implementation, verification and acceptance. |

## Acceptance and deployment considerations

1. The operator [accepted v2.0](../../.planning/milestones/v2.0-APPROVAL.md) after [final release verification](../../.planning/milestones/v2.0-phases/UAOS-14-consolidation-removal-and-evidence/14-ACCEPTANCE-VERIFICATION.md). R14-01 was resolved by making unavailable evidence explicit in [ADR-0025](../architecture/decisions/ADR-0025-evaluation-journal-evidence.md).
2. Keep the trusted local operator assumption and future factory lifecycle constraints visible. The [Phase 12 findings](../../.planning/milestones/v2.0-phases/UAOS-12-domain-composition-and-conformance/12-ARCHITECTURE-REVIEW.md) and [hardening follow-up](../../.planning/milestones/v2.0-phases/UAOS-12-domain-composition-and-conformance/12-HARDENING-SUMMARY.md) document the boundaries.

## Review states

| State | v2.0 status |
|---|---|
| Implementation | Current offline engine, composition, workbench and approved QA evaluation are implemented. |
| Automated verification | Offline backend, UI, transport and [DOM-03 follow-up](../../.planning/milestones/v2.0-phases/UAOS-14-consolidation-removal-and-evidence/14-DOM-03-SUMMARY.md) passed. The [final release verification](../../.planning/milestones/v2.0-phases/UAOS-14-consolidation-removal-and-evidence/14-ACCEPTANCE-VERIFICATION.md) records passing database and browser checks. |
| Architectural review | Reviewed. R14-01 is resolved. |
| Human approval | v2.0 milestone accepted on 2026-12-27. Runtime domain approvals remain separate. |
| Stability | Pending. |
