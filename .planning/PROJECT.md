# Universal Agentic OS Engine

## What This Is

A configurable Agentic OS Engine that turns a reviewed task definition into a typed composition of capabilities, adapters, policies and evaluations. The existing internal-documentation assistant is retained only as an optional conformance example; the former ten-iteration course is historical engineering context.

## Core Value

A new task can become a validated, human-approved Agentic OS configuration without rewriting the engine.

## Current State

v2.0 Universal Engine Consolidation was accepted and closed on 2026-12-27. The release covers the reviewed local engine, approved internal-docs and QA runtimes, draft-only Task Analyzer and revision-bound evaluation evidence. See the [operator decision](milestones/v2.0-APPROVAL.md) and [release verification](milestones/v2.0-phases/UAOS-14-consolidation-removal-and-evidence/14-ACCEPTANCE-VERIFICATION.md).

## Next Milestone Goals

The next milestone has yet to be defined. The operator selected the existing v2.0 implementation as a learning laboratory: first trace a single agent loop, then small multi-agent and orchestration experiments. Add a mechanism only when an experiment demonstrates its need. Deferred work is recorded in the [archived roadmap](milestones/v2.0-ROADMAP.md).

## Completed Milestone: v2.0 Universal Engine Consolidation

**Goal:** Separate engine, capabilities and domain definitions, then prove that a reviewed task can become a safe runnable configuration without rewriting the engine.

**Target features:**
- Stable engine/capability boundaries and strict DomainDefinition contracts.
- Task Analyzer compatibility report and human-approved blueprint activation.
- Internal-docs as an optional conformance example plus one second small domain.
- Universal CLI/API/workbench terminology without course-specific runtime assumptions.

## Requirements

### Validated

Phase 1 was explicitly approved on 2026-11-09 after the typed loop, CLI/HTTP adapters, JSONL, and 90-test validation were delivered.

### Delivered in v2.0

- [x] Separate the stable engine from optional capabilities and task-specific domain definitions.
- [x] Define a strict DomainDefinition and compatibility report that expose supported and missing capabilities.
- [x] Turn natural-language task analysis into a draft blueprint that requires explicit human approval before activation.
- [x] Preserve provider-neutral core contracts and existing capability behavior through compatibility tests.
- [x] Prove reuse with internal-docs as an optional conformance example and one second small domain.
- [x] Retain architecture decisions, threat models, tests and review evidence without course-specific product requirements.

### Out of Scope

- React and Next.js — Angular with Tailwind remains the selected optional workbench adapter.
- A documentation-assistant product — internal-docs is a conformance example, not the product center.
- A ten-application course UI — iteration artifacts remain history and evidence.
- Automatic installation or activation of generated adapters/configuration — blueprint activation requires validation and approval.
- Claims that every arbitrary task is supported — unsupported needs are explicit compatibility gaps.
- Multi-tenant administration and production SLOs — deferred beyond engine consolidation.
- Architecture driven by one provider, database, transport, domain or UI framework — those concerns remain adapters or domain packs.

## Context

- Primary operator and reviewer: Sergei.
- Product pivot selected on 2026-12-03 in ADR-0018: Universal Engine is the product; internal-docs and the ten-iteration course are demoted from product scope.
- The internal-docs scenario remains valuable as integration evidence for retrieval, state, quality and governance capabilities.
- The previous documentation-heavy Draft foundation was retired by ADR-0002 and remains recoverable from Git commit `e4a25e9`.
- Phase 1 now has a Node.js 24 package, a typed one-tool loop, deterministic local adapters, shared CLI/HTTP entry points, JSONL persistence, and offline verification. Phase 1 received explicit user approval on 2026-11-09. Phase 2 implements the typed registry, read_doc, bounded invocation, and explicit iteration 2 selection. Phase 2 review and approval are pending.
- Phase 3 implements a consented stdio MCP read_doc boundary with pinned modern negotiation, strict result validation, CLI/HTTP selection, and safe correlated journal evidence. Phase 3 review and approval are pending.
- Phase 4 implements controlled PostgreSQL/pgvector ingestion, immutable passage citations, exact extractive grounding, explicit CLI/HTTP selection, and read-only citation resolution. Its deterministic lexical embedding fixture proves mechanics; semantic provider selection remains open. Phase 4 review and approval are pending.
- Phase 5 implements explicit durable conversations with bounded retention input, idempotent request replay, private leases/fencing, explicit TTL memory, safe transactional audit, and CLI/HTTP commands. Turn-boundary resume is supported; mid-turn effect replay is not claimed. Phase 5 review and approval are pending.
- Phase 6 implements sealed internal-docs@1.0.0, six independent evaluation dimensions, observed-passage evidence, safe immutable report publication, and uaos eval with live PostgreSQL baseline/regression checks. EVAL-01 implementation is complete; architectural review, approval, and stability remain pending.
- Phase 7 implements bounded safe telemetry, measured operation spans, state/evaluation links, and database-independent uaos inspect. A live Windows synchronization finding led to bounded batch export under the original optional wait budget (ADR-0010). OBS-01 implementation is complete; architectural review, approval, and stability remain pending.
- Phase 8 implements strict content-bearing SSE, bounded replay/cancellation, a pure acceptance reducer, and a Russian Angular/Tailwind inspector. Official compatibility required an isolated UI TypeScript 6/AOT build while preserving root TypeScript 7/pins (ADR-0012). Real Chrome/database/mobile evidence and clean lock installation passed; STREAM-01/UI-01 implementation is complete, with architectural review/approval/stability pending.
- Phase 9 implements sealed policy checkpoints and durable human-approved fixed-root exports with transactional audit, version fencing and explicit uncertain-outcome reconciliation (ADR-0013). GUARD-01 is implemented; architectural review, approval and stability remain pending. Phase 10 has typed routing contracts and a tested routing core (ADR-0014); concrete runtime/CLI/HTTP wiring and course completion remain pending.
- Open GSD Core 1.15.0 provides the operational planning workflow and is installed locally under ignored `.codex/`.
- On 2026-11-19 the user authorized a two-release document upload extension. First release implements opt-in local Markdown/TXT preview/confirmation/search/source inspection (ADR-0015); PDF/DOCX remains next. User then requested finish this wave and pause. Temporary preview storage is disposable; persistent local PostgreSQL supports cross-session documents. Review and approval remain pending.
- On 2026-12-03 the verified PDF/DOCX extraction checkpoint was preserved before the v2.0 pivot; further document-product work is deferred until capability/domain placement is decided.

## Constraints

- **Runtime**: TypeScript on Node.js 26 (`26.x`; verified on 26.11.1) — one language across the core, CLI, API, and UI contracts. Earlier Node.js 24 phase records remain historical evidence.
- **Validation**: Zod at runtime boundaries — external and model-produced values are untrusted.
- **Architecture**: Functional domain/application core with explicit ports — frameworks and providers remain replaceable adapters.
- **Interfaces**: Node CLI and Fastify HTTP API call the same application use case — no duplicated orchestration.
- **Testing**: Vitest with deterministic fake model and fake tools — core tests require no network or paid provider.
- **Persistence**: JSONL evidence by default; PostgreSQL/pgvector only for admitted capabilities requiring retrieval or durable state.
- **UI**: Angular/Tailwind is an optional workbench adapter and cannot define engine contracts.
- **Process**: One logical task at a time with planning, implementation, review, and approval kept distinct.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Use one documentation-assistant scenario for all ten iterations | Stable behavior makes architectural changes easy to compare | — Pending |
| Use TypeScript/Node.js, Zod, Fastify, and Vitest | A compact typed stack supports both learning and production-grade boundaries | — Pending |
| Keep the core independent of infrastructure and UI frameworks | The course teaches stable contracts rather than framework coupling | — Pending |
| Introduce PostgreSQL/pgvector only with RAG | Avoid infrastructure before it provides user value | — Pending |
| Introduce Angular/Tailwind only with streaming in Iteration 8 | The UI should consume a proven event contract | — Pending |
| Exclude React and Next.js | A second frontend stack adds complexity without serving the learning goal | — Pending |
| Use GSD as an operational workflow | Planning discipline is useful, but architecture and approval remain human responsibilities | — Pending |
| Move the active runtime baseline from Node.js 24 to Node.js 26.x | The local toolchain is Node.js 26.11.1 and the full workspace is migrated through a new ADR without rewriting historical evidence | — Pending |
| Make Universal Agentic OS Engine the product; demote internal-docs and the course | Keep verified capabilities while removing domain/course coupling from the active product | — Pending |
| Require validated, human-approved domain blueprints | Natural-language task analysis may be incomplete or unsafe; unsupported gaps and permissions must remain explicit | — Pending |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition:**
1. Move only shipped and confirmed requirements to Validated.
2. Move invalidated requirements to Out of Scope with a reason.
3. Record new requirements and material decisions.
4. Recheck that the project description and Core Value remain accurate.

**After each milestone:**
1. Review every section.
2. Recheck the Core Value.
3. Audit Out of Scope decisions.
4. Update context with evidence and lessons.

---
*Last updated: 2026-12-27 at v2.0 milestone closeout*

Phase 9 implements a sealed host policy, required metadata audit, same guarded factory across execution paths, durable explicit approval/CAS/lease state and fixed-root Markdown publication with honest uncertain outcomes/reconciliation. GUARD-01 is implemented; review, human approval and stability remain pending. Phase 10 routing/course packaging is next.
