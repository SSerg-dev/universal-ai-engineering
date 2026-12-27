# Requirements: Universal Agentic OS Engine — v2.0

**Defined:** 2026-12-03  
**Core Value:** A new task can become a validated, human-approved Agentic OS configuration without rewriting the engine.

## Existing Foundation

The v1.0 implementation already provides typed execution, tools, MCP, retrieval, state, evaluations, observability, streaming, guardrails and routing contracts. Only Phase 1 is human-approved; later capability implementations remain review pending. Their original requirements and evidence remain in Git and under `.planning/milestones/v1.0-phases/`.

## v2.0 Requirements

### Engine Boundaries

- [x] **ENG-01**: Developer can compile and test the stable engine without importing any domain definition, provider SDK, Fastify, Angular, PostgreSQL client or MCP transport.
- [x] **ENG-02**: Developer can validate and prepare a domain through one typed engine entry point without selecting a historical course iteration or causing runtime effects.
- [x] **ENG-03**: Existing tool, retrieval, state, evaluation, streaming and guard behavior is represented by explicit optional capability descriptors without promoting historical review states.

### Capability Catalog

- [x] **CAP-01**: Developer can register a capability with a stable ID, version, required ports, provided contracts, configuration schema and risk metadata.
- [x] **CAP-02**: Operator receives a deterministic compatibility report listing admitted, missing, conflicting and unnecessary capabilities before composition.
- [x] **CAP-03**: Unsupported adapter or permission needs fail closed as explicit gaps rather than fabricated support.

### Domain Definitions

- [x] **DOM-01**: Developer can define a task domain through a strict versioned DomainDefinition containing purpose, inputs, capabilities, tool bindings, policies, evaluations and UI terminology.
- [x] **DOM-02**: Invalid, unknown-version, over-budget or internally inconsistent domain definitions are rejected before runtime effects.
- [ ] **DOM-03**: Approved domain definitions have a content identity and immutable revision that bind composition, execution evidence and evaluations.

### Composition

- [x] **COMP-01**: Operator can select an approved domain definition through CLI or HTTP and invoke the same composed application use case.
- [x] **COMP-02**: Composition activates only capabilities and adapters declared by the approved domain revision.
- [x] **COMP-03**: Existing internal-docs behavior runs as an optional conformance example rather than a hard-coded engine default.
- [x] **COMP-04**: A second QA-oriented example runs through the same engine without modifying stable engine modules.

### Task Blueprint

- [x] **BLUE-01**: Operator can submit a natural-language task description and receive a draft domain blueprint with goals, inputs, capabilities, adapters, policies, evaluations and open decisions.
- [x] **BLUE-02**: The blueprint reports confidence, assumptions and unsupported gaps without claiming that every arbitrary task is executable.
- [x] **BLUE-03**: A draft blueprint cannot execute tools, install adapters, grant permissions or become active until schema validation and explicit human approval bind its revision.
- [x] **BLUE-04**: Maintainer can substitute the task-analysis provider while deterministic fixtures verify the same public blueprint contract offline.

### Universal Interfaces

- [x] **UX-01**: Operator can inspect the selected domain, compatibility result, approval state, execution progress and evidence using domain-neutral terminology.
- [x] **UX-02**: Angular workbench copy comes from the approved domain definition where terminology is domain-specific.
- [x] **UX-03**: CLI, HTTP and workbench expose the same domain identity, revision and compatibility outcome.

### Governance and Migration

- [x] **GOV-01**: Historical course plans, ADRs, reviews, threat models and approval states remain discoverable without controlling the active runtime.
- [x] **GOV-02**: Every migrated capability has compatibility tests proving no unreviewed behavior or permission expansion.
- [x] **GOV-03**: Maintainer can identify and remove course-only or document-product-only runtime code only after replacement paths and dependency evidence exist.
- [x] **GOV-04**: Milestone evidence distinguishes implementation, architectural review, human approval and stability.

## Future Requirements

### Ecosystem

- **ECO-01**: Developer can package and distribute third-party capability and domain bundles.
- **ECO-02**: Operator can discover signed bundles from a registry.
- **ECO-03**: Administrator can manage multiple tenants and isolated domain catalogs.
- **ECO-04**: Maintainer can operate the engine against production availability and recovery objectives.

### Advanced Adaptation

- **ADV-01**: Task Analyzer can propose code for a missing adapter in an isolated review workflow.
- **ADV-02**: Multiple agents can coordinate through an explicitly governed domain definition.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Internal-documentation assistant as the product | It remains only an optional conformance example. |
| Ten runnable course applications | Historical iteration artifacts explain evolution; they do not define the active product. |
| Automatic activation of generated blueprints | Validation and explicit human approval are mandatory. |
| Claiming support for every arbitrary task | Capability and adapter gaps must remain explicit. |
| Automatic dependency installation or arbitrary code execution | Supply-chain and effect boundaries require a separate future workflow. |
| React or Next.js | Angular remains the optional workbench adapter. |
| Multi-tenancy and production SLOs | Deferred until the consolidated single-operator engine is verified. |

## Traceability

Complete means that the assigned phase implementation and automated verification are finished, not that human approval or stability is granted. Phase 11 confirms revision identity and compatibility; actual approved composition, execution and evaluation evidence binding is verified in subsequent phases.

| Requirement | Phase | Status |
|-------------|-------|--------|
| ENG-01 | Phase 11 | Complete |
| ENG-02 | Phase 11 | Complete |
| ENG-03 | Phase 11 | Complete |
| CAP-01 | Phase 11 | Complete |
| CAP-02 | Phase 11 | Complete |
| CAP-03 | Phase 11 | Complete |
| DOM-01 | Phase 11 | Complete |
| DOM-02 | Phase 11 | Complete |
| DOM-03 | Phase 11 | Partial. Definition identity, approved composition and execution evidence are verified; approved-domain evaluation binding remains open. |
| COMP-01 | Phase 12 | Implemented and automatically verified in 12-01; review pending |
| COMP-02 | Phase 12 | Implemented and automatically verified in 12-01; review pending |
| COMP-03 | Phase 12 | Offline example verified in 12-01; review pending |
| COMP-04 | Phase 12 | Implemented and automatically verified in 12-02; review pending |
| BLUE-01 | Phase 13 | Analyzer verified in 13-01 and interfaces verified in 13-02 |
| BLUE-02 | Phase 13 | Implemented and automatically verified in 13-01; review pending |
| BLUE-03 | Phase 13 | Implemented and automatically verified in 13-01; review pending |
| BLUE-04 | Phase 13 | Implemented and automatically verified in 13-01; review pending |
| UX-01 | Phase 13 | Implemented and automatically verified in 13-02; review pending |
| UX-02 | Phase 13 | Implemented and automatically verified in 13-02; review pending |
| UX-03 | Phase 13 | Implemented and automatically verified in 13-02; review pending |
| GOV-01 | Phase 14 | Historical records linked and runtime selection checked in 14-02; review pending |
| GOV-02 | Phase 14 | Both migrated offline domains verified in 14-02; review pending |
| GOV-03 | Phase 14 | Dependency and removal evidence verified in 14-01; review pending |
| GOV-04 | Phase 14 | Review states and offline verification recorded in 14-02; review pending |

**Coverage:**
- v2.0 requirements: 24 total
- Mapped to phases: 24
- Unmapped: 0
- Verified within current scope: 23
- Partial: 1 (DOM-03)

[Requirement evidence and limitations](../docs/reviews/V2-ARCHITECTURE-REVIEW-PACKET.md#requirement-evidence)

---
*Requirements defined: 2026-12-03 for milestone v2.0 Universal Engine Consolidation*
