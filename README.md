# Universal Agentic OS Engine

A TypeScript engine for preparing domain definitions, checking capability compatibility and executing an explicitly approved domain. Internal docs and QA are local conformance profiles. The original ten-iteration course remains available as implementation history.

The assistant evolves through a stable walkthrough:

`question → document search → tools → answer → state → quality evaluation`

## Historical foundation

The first iteration is intentionally small:

- one agent;
- one tool;
- a typed agent loop;
- Node CLI and Fastify API adapters;
- a structured JSONL execution journal;
- deterministic automated tests;
- no RAG, durable memory, MCP, UI, or multi-agent coordination.

Later iterations add typed tools, MCP, RAG, memory, evaluations, observability, streaming with Angular/Tailwind, guardrails, and routing.

## Technology

- TypeScript and Node.js 26 (`26.x`; verified on 26.11.1)
- Zod
- Fastify
- Vitest
- PostgreSQL and pgvector when retrieval is introduced
- Angular and Tailwind when the UI is introduced

React and Next.js are not part of the selected architecture.

## Source layout and learning laboratory

- `server/src/` — provider-neutral domain and application core, ports, adapters and runtime composition.
- `ui/src/` — Angular/Tailwind workbench and inspector.
- `tests/`, `scripts/`, `fixtures/` — shared verification, examples and local run tooling.
- `docs/`, `.planning/` — guidance and historical implementation/evidence.

The root npm package stays in place; server compilation emits `dist/server/src/`. Use the existing v2.0 implementation as a learning laboratory, starting with a single loop (model → tool → observation → answer), then explicit analyst/executor/reviewer and orchestration experiments as separate small exercises. Add mechanisms only to answer a specific learning question; multi-agent orchestration is not claimed by the existing single-agent loop.

## Task Analyzer workbench

With Node.js 26 and the root and UI dependencies installed, run the API in the first terminal:

```powershell
npm run build
npm run serve:analyzer
```

Run Angular in a second terminal and open <http://127.0.0.1:4200/workbench>.

```powershell
npm --prefix ui start
```

Try `обобщи результаты тестирования` or `найди ответ во внутренней документации`. The same analyzer is available in the CLI:

```powershell
npm run uaos -- analyze "summarize qa results"
```

This mode uses the deterministic reference profiles and requires no database or model credentials. Other tasks return a draft with explicit gaps when no exact reference matches. Stop the API and Angular with `Ctrl+C` in their respective terminals. See the [workbench transport decision](docs/architecture/decisions/ADR-0023-workbench-transport.md).

## Documentation

- [Как устроен движок v2.0 и как запустить его без базы](docs/architecture/engine-guide-v2.ru.md)
- [Маршрут изучения проекта на примере QA-домена](docs/learning-roadmap-v2.ru.md)
- [v2.0 architecture review packet](docs/reviews/V2-ARCHITECTURE-REVIEW-PACKET.md)
- [Approved-domain runbook](docs/how-to/run-approved-domain.md)
- [Запуск и остановка с постоянной локальной базой](docs/how-to/run-persistent-local-database.ru.md)
- [Local Markdown/TXT upload, preview and searchable document library](docs/how-to/local-document-library.md)
- [Iteration 9 guardrails and explicit resumable approval](docs/iterations/09-guardrails-approval.md)
- [Iteration 9 evidence](docs/reviews/ITERATION-09-evidence.md)
- [Iteration 8 streaming Angular inspector](docs/iterations/08-streaming-angular-ui.md)
- [Iteration 8 evidence and desktop/mobile previews](docs/reviews/ITERATION-08-evidence.md)
- [Iteration 7 observability and failure diagnosis](docs/iterations/07-observability.md)
- [Iteration 7 evidence](docs/reviews/ITERATION-07-evidence.md)
- [Iteration 6 evaluation gates](docs/iterations/06-evaluation-system.md)
- [Iteration 6 evidence](docs/reviews/ITERATION-06-evidence.md)
- [Iteration 5 durable state and memory](docs/iterations/05-durable-state-memory.md)
- [Iteration 5 evidence](docs/reviews/ITERATION-05-evidence.md)
- [Iteration 4 grounded retrieval](docs/iterations/04-grounded-retrieval.md)
- [Iteration 4 evidence](docs/reviews/ITERATION-04-evidence.md)
- [Iteration 3 MCP boundary](docs/iterations/03-mcp-boundary.md)
- [Iteration 3 evidence](docs/reviews/ITERATION-03-evidence.md)
- [Iteration 2 typed tools](docs/iterations/02-typed-tool-system.md)
- [Iteration 2 evidence](docs/reviews/ITERATION-02-evidence.md)
- [Iteration 1 walkthrough](docs/iterations/01-typed-agent-loop.md)
- [Iteration 1 evidence](docs/reviews/ITERATION-01-evidence.md)
- [Project brief](docs/PROJECT-BRIEF.md)
- [Greenfield restart decision](docs/architecture/decisions/ADR-0002-greenfield-restart.md)
- [Legacy baseline index](docs/archive/LEGACY-BASELINE.md)
- [Reset evidence](docs/reviews/RESET-0001-evidence.md)
- [GSD project context](.planning/PROJECT.md)
- [Requirements](.planning/milestones/v2.0-REQUIREMENTS.md)
- [Roadmap](.planning/ROADMAP.md)
- [Current state](.planning/STATE.md)

## Status

Phase 1 implementation is complete with offline CLI, Fastify HTTP, JSONL evidence, and deterministic tests. Its original Node.js 24 verification remains historical evidence; the active workspace baseline is Node.js 26 per ADR-0017. Phase 1 was explicitly approved on 2026-11-09. Phase 2 adds a typed registry and a second tool. Phase 3 adds a consented local stdio MCP capability. Phase 4 adds PostgreSQL/pgvector ingestion, extractive grounding, and immutable passage citations. Phase 5 adds explicit durable conversation commands, idempotent replay, fenced recovery, and scoped TTL memory. Phase 6 adds a sealed dataset, independent quality gates, immutable safe reports, and uaos eval. Phase 7 adds safe optional telemetry, measured operation spans, state/quality links, and database-independent uaos inspect. Phase 8 adds bounded typed streaming/reconnect/cancellation and a Russian Angular/Tailwind answer/citation inspector with an isolated compatible build. Phase 9 adds host-owned audited guardrails and explicit resumable fixed-root export approval through CLI/API. Select iterations explicitly through composition; iteration 1 remains the default. Phase 2–9 review and approval are pending. Stability remains a separate decision.
