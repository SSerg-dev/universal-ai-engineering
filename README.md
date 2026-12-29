# Universal Agentic OS Engine

A TypeScript learning laboratory for understanding how agents work: preparing a task, selecting a tool, observing its result, and completing a typed agent loop. QA Report is the primary deterministic example. Document search and the original ten-iteration course remain optional conformance and historical exercises.

`task → model → tool → observation → answer → journal`

## Technology

TypeScript/Node.js 26, Zod, Fastify, Vitest, Angular/Tailwind. PostgreSQL/pgvector are optional for retrieval and durable-state lessons.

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

Run Angular in a second terminal and open <http://127.0.0.1:4200/> (the existing /workbench URL also works).

```powershell
npm --prefix ui start
```

Try `обобщи результаты тестирования`. The same analyzer is available in the CLI:

```powershell
npm run uaos -- analyze "summarize qa results"
```

This mode uses the deterministic reference profiles and requires no database or model credentials. Other tasks return a draft with explicit gaps when no exact reference matches. Stop the API and Angular with `Ctrl+C` in their respective terminals. See the [workbench transport decision](docs/architecture/decisions/ADR-0023-workbench-transport.md).

## Optional document search

The legacy Document Assistant is available at <http://127.0.0.1:4200/legacy/docs> when the corresponding legacy server is configured. It is not the default screen and does not require starting PostgreSQL for the primary QA lesson. Keep it for a future RAG/MCP exercise; see the [document runbook](docs/how-to/local-document-library.md). The registered internal-docs profile remains available for explicit domain review.

## Documentation

- [Как устроен движок v2.0 и как запустить его без базы](docs/architecture/engine-guide-v2.ru.md)
- [Маршрут изучения проекта на примере QA-домена](docs/learning-roadmap-v2.ru.md)
- [v2.0 architecture review packet](docs/reviews/V2-ARCHITECTURE-REVIEW-PACKET.md)
- [Approved-domain runbook](docs/how-to/run-approved-domain.md)

<details>
<summary>Optional legacy exercises and historical evidence</summary>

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

</details>

## Status and verification

v2.0 was accepted and archived on 2026-12-27. The current baseline is the learning laboratory; no new milestone is required. Historical phase details remain in the linked guides and [changelog](CHANGELOG.md). Stability and future production deployment are separate decisions.

```powershell
npm run validate:all
node scripts/check-workbench-browser.mjs
```

Both checks run without PostgreSQL. Database-backed legacy tests remain separate.