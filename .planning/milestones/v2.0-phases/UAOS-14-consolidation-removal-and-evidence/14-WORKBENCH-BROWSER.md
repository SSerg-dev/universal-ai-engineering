# Phase 14 — Real-browser Workbench evidence

**Result:** Passed on 2026-12-27. Chrome 159.0.8154.113 ran the production Angular bundle built from `d0dd8be` with Node.js 26.11.1. A loopback Fastify server used the real analyzer and QA runtime with an ephemeral test operator approval. The browser profile and journal were temporary.

| Check | Observed result |
|---|---|
| Create draft | Submitting `обобщи результаты тестирования` generated a compatible `qa-report` draft. The UI said it was awaiting approval and did not send an agent-run request. |
| Run approved QA profile | The separate active-domain form used the approved labels. Its request sent `If-Match` for the displayed definition and manifest revisions, and the response returned both revisions. A report with a passed case and a blocked case produced the expected business result `QA gate: FAIL. Passed: 1. Failed: 0. Blocked: 1.` |
| Execution evidence | The displayed ID `run-2c51790f-2614-47a3-870c-95f755f430b1` matched all eight events under the same approved revisions. The journal recorded a successful `check_qa_report` tool call and terminal `run.succeeded`. There were zero JavaScript exceptions. |
| PostgreSQL | Container stopped and `universal-ai-engineering_retrieval-data` attached before and after the run. The database-backed suites remain deferred. |

The QA definition revision was `ce56069a4be681a39a1896198a89ff073b15ddf4acf1a9cb1924f0a8cd96f027`. The host manifest revision was `2a19ba4ed2227dbd68f981583273dda901137be10ad589691de68b45a68d2ed2`.

Reproduce with the installed dependencies and a Chromium browser. To select a browser explicitly, set `UAOS_BROWSER_BIN` to its executable.

```powershell
npm run build
npm run build:ui
node scripts/check-workbench-browser.mjs
```

The [browser smoke script](../../../../scripts/check-workbench-browser.mjs) prints evidence and closes its temporary browser and server. The [acceptance checklist](14-ARCHITECTURE-REVIEW.md) tracks the remaining gates.
