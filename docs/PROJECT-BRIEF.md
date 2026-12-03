# Universal Agentic OS Course — Project Brief

## Purpose

Build a configurable Universal Agentic OS Engine that can analyze a task, produce a reviewable domain blueprint, assemble admitted capabilities and execute through one typed, auditable core.

The engine preserves one stable execution shape while task-specific prompts, tools, data, policies, evaluations and UI terminology remain replaceable.

## Primary User

Sergei is the initial operator and reviewer. The project optimizes for understandable configuration, explicit capability boundaries and reproducible engineering evidence rather than automatic unsupported generality.

## Core Value

A new task can become a validated, human-approved Agentic OS configuration without rewriting the engine.

## Existing Capability Foundation

- Typed agent loop, CLI/API, execution journal and deterministic tests.
- Typed tools and MCP trust boundaries.
- Optional retrieval, citations, durable state and controlled memory.
- Versioned evaluations, observability and typed streaming.
- Permissions, budgets, guardrails and human approval.
- Typed routing ready to become domain/capability composition.

## Technical Direction

- TypeScript and Node.js 26 (`26.x`; verified on 26.11.1).
- Zod at runtime boundaries.
- Pure domain/application core with explicit ports.
- Fastify and Node CLI as adapters to the same use case.
- Vitest with deterministic fake model and fake tools.
- JSONL execution journal first; PostgreSQL only when persistence and retrieval justify it.
- Angular with Tailwind only when UI is introduced in Iteration 8.
- No React or Next.js.

## v2.0 Boundary

Milestone v2.0 separates engine, capabilities and domain definitions; introduces a validated DomainDefinition and human-approved Task Analyzer blueprint; demotes internal-docs to a conformance example; and removes course-specific assumptions from the active product surface. Multi-tenant administration, autonomous code installation and production SLOs remain outside this milestone.

## Working Method

- Use official Open GSD Core as the operational planning workflow.
- Define architecture contracts before implementation.
- Work sequentially, one logical task at a time.
- Keep planning, implementation, architectural review, and approval as distinct states.
- Produce reviewable evidence before advancing.

## Success

The milestone succeeds when at least two domain definitions run through the same engine, unsupported needs appear as explicit compatibility gaps, active configuration requires approval, and the original internal-docs scenario continues to pass as optional conformance evidence.
