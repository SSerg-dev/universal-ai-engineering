# ADR-0018 — Universal Engine product pivot

Date: 2026-12-03. Selected for implementation; architectural review, human approval and stability pending.

## Decision

The product is a Universal Agentic OS Engine, not an internal-documentation assistant and not a ten-application course. The existing documentation assistant becomes an optional conformance example. The ten-iteration sequence becomes historical architecture/evidence explaining how the engine was built.

The active architecture separates three runtime concerns:

1. **Engine** — provider- and domain-neutral execution, routing and contracts.
2. **Capabilities** — optional tools, MCP, retrieval, state, evaluations, observability, streaming and guardrails.
3. **Domain definitions** — purpose, inputs, capability selection, tool bindings, policies, evaluations and UI terminology for a specific task.

A Task Analyzer may translate a natural-language task into a draft domain blueprint and compatibility report. It must not silently install adapters, grant permissions, publish effects or activate generated configuration. Runtime activation requires strict schema validation and explicit human approval.

## Migration policy

This is an incremental consolidation, not a greenfield rewrite. Existing tested behavior remains available while contracts are extracted. A capability moves only with reproducible compatibility tests. Historical ADRs, reviews, threat models and phase evidence are retained without retroactive rewriting.

Document ingestion, retrieval and citations remain useful optional capabilities. Markdown/TXT/PDF/DOCX behavior is no longer the product center; it may be retained under an internal-docs example or capability adapter. Course-specific runtime selection and UI wording are retired only after replacement paths and tests exist.

## Consequences

- Phase 10's unfinished course-packaging goal is superseded by milestone v2.0 Universal Engine Consolidation.
- New core contracts use domain-neutral names and cannot import Angular, Fastify, PostgreSQL, MCP transports or provider SDKs.
- “Any task” means any task expressible through admitted capabilities and adapters. Unsupported needs must appear as explicit compatibility gaps, never fabricated support.
- Implementation, architectural review, human approval and stability remain separate states.

