---
phase: UAOS-14-consolidation-removal-and-evidence
plan: "01"
status: complete
human_review: pending
---

# 14-01 — Dependency inventory and cleanup

## Source and dependency evidence

Scanned tracked TypeScript and JavaScript with the locally installed TypeScript parser. The graph starts at the CLI, HTTP composition, ingestion, Angular application and operator scripts. It follows repository-relative string-literal paths, including type imports, dynamic imports and worker or subprocess URLs, and maps emitted paths back to their sources. This is conservative reachability evidence. Each candidate was cross-checked with package metadata, tests and documentation.

- 126 of 131 backend modules are reachable from those roots. The remaining five have test consumers: the deterministic test adapters and the routing use case, port, contracts and journal. Keep [routing](../../../../docs/architecture/decisions/ADR-0014-typed-local-routing.md) as a verified component awaiting host wiring.
- The [iteration selector](../../../../server/src/composition/create-iteration-runtime.ts) still exposes iterations 1–9. The [MCP host](../../../../server/src/composition/create-mcp-runtime.ts) starts its document server by emitted URL and the [document extractor](../../../../server/src/adapters/outbound/bounded-document-extractor.ts) launches its PDF/DOCX worker by emitted URL. The [approved-domain conformance tests](../../../../tests/integration/cross-domain-conformance.test.ts) cover both current domain profiles and the [workbench transport tests](../../../../tests/integration/task-workbench.test.ts) cover the offline analyzer.
- `npm ls --depth=0` and `npm --prefix ui ls --depth=0` resolved both direct dependency sets. Backend packages support MCP client/server, Fastify, Zod, PostgreSQL and PDF/DOCX extraction. The dev toolchain uses TypeScript, Node/pg types, Vitest and its Vite peer. Angular uses its CLI/build/compiler packages, RxJS peers, tslib helpers, Tailwind/PostCSS and the Vitest/jsdom environment. The dependency manifests and lockfiles required no change. See the [backend package](../../../../package.json) and [Angular package](../../../../ui/package.json).
- Commit `419c27f` removed the unused `UploadFile` and `ConversationTurn` imports and nine unused inferred type aliases. A tracked-file search matched those aliases only at their declarations. The runtime schemas remain in use. Transpiling all nine touched TypeScript files before and after the cleanup produced byte-identical JavaScript. Reproduction for the import check: `npm run typecheck -- --noUnusedLocals --noUnusedParameters`.

## Move assessment

Schedule a dedicated `src/` → `server/src/` move with the root npm package and `ui/src/` staying in place. Keeping the root TypeScript `rootDir` means a move changes emitted paths from `dist/src/` to `dist/server/src/`. Audit each of these consumers before moving:

| Area | Changes to verify |
|---|---|
| Source and build | Move the backend tree as a unit. Update root and core TypeScript globs, the core boundary tests, test imports and Angular's browser-safe protocol imports and allowlist. |
| Emitted paths | Update npm's `bin.uaos`, analyzer and ingest scripts, preview and browser tooling, the operator approval script and active launch instructions. Keep worker and MCP subprocess files adjacent to their expected relative paths. |
| Fixtures and evidence | Preserve repository-relative fixtures, SQL migrations and journals. Keep historical documentation recoverable at its original revision and check links from current evidence to relocated sources. |
| Acceptance | Build from empty output directories, smoke-test compiled CLI and API, run backend/UI validation and the database/browser suites when authorized to start PostgreSQL. |

The move spans compilation, package commands and compatibility evidence, so it was deferred from this cleanup. No architecture contract or runtime behavior changed.

## Verification

- Node.js 26.11.1, `npm run validate:all`: 546 backend tests across 67 files, 32 Angular tests across 4 files, both TypeScript checks and both production builds.
- The compiled CLI and a listening Fastify server returned the identical QA draft. The temporary listener was closed after the check.
- Docker inspection before and after verification reported the PostgreSQL container stopped, with volume `universal-ai-engineering_retrieval-data` attached. Database and database-backed browser suites are deferred.
- See [the plan](14-01-PLAN.md) and [requirement traceability](../../v2.0-REQUIREMENTS.md). Architectural review, human approval and stability are pending.
