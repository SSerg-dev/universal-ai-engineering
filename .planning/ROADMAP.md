# Roadmap: Universal Agentic OS Engine — v2.0

## Overview

Milestone v2.0 consolidates the existing ten-iteration implementation into a domain-neutral engine. The historical course remains reviewable under `.planning/milestones/v1.0-phases/`, but it no longer controls active runtime composition. Work proceeds from contracts, through conformance examples, to a guarded Task Analyzer and final migration evidence.

## Phases

- [x] **Phase 11: Engine, Capability and Domain Contracts** — Define the stable engine boundary, capability catalog, strict domain definitions and deterministic compatibility analysis.
- [x] **Phase 12: Domain Composition and Conformance** — Compose approved domains through one runtime and prove reuse with documentation and QA examples.
- [x] **Phase 13: Task Analyzer and Universal Workbench** — Convert a task description into a non-executable draft blueprint and expose the same governed state through CLI, HTTP and Angular.
- [x] **Phase 14: Consolidation, Removal and Evidence** — Retire proven legacy runtime paths, preserve history and close the milestone with reproducible review evidence.

## Phase Details

### Phase 11: Engine, Capability and Domain Contracts

**Goal:** Establish the smallest stable vocabulary and dependency boundary for a universal engine before changing runtime behavior.
**Mode:** standard
**Depends on:** v1.0 foundation
**Requirements:** [ENG-01, ENG-02, ENG-03, CAP-01, CAP-02, CAP-03, DOM-01, DOM-02, DOM-03]

**Success Criteria:**
1. The stable domain/application core compiles without domain examples, provider SDKs, Fastify, Angular, PostgreSQL clients or MCP transports.
2. Strict versioned schemas define capability metadata, DomainDefinition, immutable revision identity and validation failures.
3. A deterministic compatibility analyzer reports admitted, missing, conflicting and unnecessary capabilities and fails closed on unsupported needs.
4. Existing capabilities are inventoried against the new contracts without silently expanding permissions or claiming approval.

**Plans:** 2/2 plans executed and automatically verified
**Wave 1**
- [x] 11-01 — Define dependency boundaries and verify strict capability and domain preparation contracts.

**Wave 2**
- [x] 11-02 — Implement and verify domain/capability schemas, catalog and compatibility core with deterministic tests.

### Phase 12: Domain Composition and Conformance

**Goal:** Replace iteration-selected product composition with approved domain/capability composition while preserving proven behavior.
**Mode:** standard
**Depends on:** Phase 11
**Requirements:** [COMP-01, COMP-02, COMP-03, COMP-04]

**Success Criteria:**
1. CLI and HTTP select the same approved domain revision and invoke one shared application use case.
2. Composition activates only capabilities and adapters declared by that revision.
3. Internal documentation runs as an optional conformance example rather than an engine default.
4. A QA-oriented example runs through the same stable engine without changes to engine modules.

**Plans:** 2 planned

- [x] 12-01 — Implement approved-domain composition and migrate the offline internal-documentation behavior into an optional example.
- [x] 12-02 — Add a QA example and prove cross-domain engine conformance, isolation and interface parity.

### Phase 13: Task Analyzer and Universal Workbench

**Goal:** Help an operator translate a new task into a reviewable blueprint without granting the draft execution authority.
**Mode:** standard
**UI hint:** yes
**AI hint:** yes
**Depends on:** Phase 12
**Requirements:** [BLUE-01, BLUE-02, BLUE-03, BLUE-04, UX-01, UX-02, UX-03]

**Success Criteria:**
1. Natural-language task input produces a strict draft blueprint containing goals, inputs, capabilities, adapters, policies, evaluations and open decisions.
2. The result exposes confidence, assumptions and unsupported gaps and is reproducible with an offline deterministic provider.
3. Drafts cannot execute, install, grant or activate anything before validation and explicit human approval bind an immutable revision.
4. CLI, HTTP and Angular show the same domain identity, compatibility result, approval state, progress and evidence using domain-neutral terminology.

**Plans:** 2 planned

- [x] 13-01 — Define and implement provider-neutral Task Analyzer contracts, deterministic fixtures and approval boundary tests.
- [x] 13-02 — Adapt CLI, HTTP and Angular into a universal workbench with domain-supplied terminology and parity evidence.

### Phase 14: Consolidation, Removal and Evidence

**Goal:** Finish the product pivot without erasing history or treating implemented work as automatically approved or stable.
**Mode:** standard
**Depends on:** Phase 13
**Requirements:** [GOV-01, GOV-02, GOV-03, GOV-04]

**Success Criteria:**
1. Course plans, ADRs, reviews, threat models and approval states remain discoverable outside active runtime control.
2. Each migrated capability has compatibility coverage proving preserved behavior and no unreviewed permission expansion.
3. Course-only and document-product-only runtime paths are removed only with replacement and dependency evidence.
4. Root, database and UI verification produces a reviewable milestone record that separates implementation, architecture review, human approval and stability.

**Plans:** 2 planned

- [x] [14-01](phases/UAOS-14-consolidation-removal-and-evidence/14-01-SUMMARY.md) — Inventory capability dependencies and remove only proven unused code.
- [x] [14-02](phases/UAOS-14-consolidation-removal-and-evidence/14-02-SUMMARY.md) — Verify traceability and prepare the review packet. The [release verification](phases/UAOS-14-consolidation-removal-and-evidence/14-ACCEPTANCE-VERIFICATION.md) records the completed offline, database and browser gates.

## Deferred structure work

- 14-01 assessed moving the backend from `src/` to `server/src/` with `ui/src/` in place. Track the move as a separate maintenance plan using the [consumer and verification inventory](phases/UAOS-14-consolidation-removal-and-evidence/14-01-SUMMARY.md#move-assessment).

## Requirement Coverage

| Phase | Requirement IDs | Count |
|-------|-----------------|------:|
| 11 | ENG-01, ENG-02, ENG-03, CAP-01, CAP-02, CAP-03, DOM-01, DOM-02, DOM-03 | 9 |
| 12 | COMP-01, COMP-02, COMP-03, COMP-04 | 4 |
| 13 | BLUE-01, BLUE-02, BLUE-03, BLUE-04, UX-01, UX-02, UX-03 | 7 |
| 14 | GOV-01, GOV-02, GOV-03, GOV-04 | 4 |
| **Total** | **All v2.0 requirements** | **24** |

## Progress

Complete records implementation and automated verification only; architectural review, human approval and stability are independent governance states.

Phases execute sequentially: 11 → 12 → 13 → 14. Historical v1.0 phase status is recorded in `.planning/MILESTONES.md` and `.planning/milestones/v1.0-phases/`.

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 11. Engine, Capability and Domain Contracts | 2/2 | Complete | 2026-12-26 |
| 12. Domain Composition and Conformance | 2/2 | Complete | 2026-12-26 |
| 13. Task Analyzer and Universal Workbench | 2/2 | Complete | 2026-12-27 |
| 14. Consolidation, Removal and Evidence | 2/2 | Technically complete; operator acceptance pending | 2026-12-27 |

The [review packet](../docs/reviews/V2-ARCHITECTURE-REVIEW-PACKET.md) records the completed DOM-03 evaluation binding and live database/browser verification. Review, approval and stability remain separate decisions.

---
*Roadmap created: 2026-12-03 for milestone v2.0 Universal Engine Consolidation*
