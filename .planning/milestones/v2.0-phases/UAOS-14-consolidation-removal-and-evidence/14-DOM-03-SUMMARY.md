# DOM-03 — Approved-domain evaluation evidence

Implementation commit `65ca7b8` follows [ADR-0024](../../../../docs/architecture/decisions/ADR-0024-approved-domain-evaluation.md) and the [follow-up plan](14-DOM-03-PLAN.md).

The QA profile declares a bounded offline suite. The host manifest binds the suite digest and evaluator version before startup approval is accepted. The CLI runs the suite through the same approved agent, compares the results against the host-owned cases and writes a no-overwrite report in the approved definition and manifest directory. Reports and journals share the revision pair and case run IDs.

| Verification | Evidence |
|---|---|
| Missing, mismatched and undeclared suites are rejected. A changed fixture changes the manifest and invalidates the old signed approval before runtime effects. | [Composition tests](../../../../tests/integration/approved-domain-composition.test.ts) |
| The normal QA CLI command produces a passing report. The saved report agrees with stdout and references the real execution journals. Report revision and suite mismatches fail closed, cancellation prevents publication and existing files remain protected. | [Approved evaluation tests](../../../../tests/integration/approved-domain-evaluation.test.ts) |
| The earlier iteration command and report writer still support the existing evaluation format. | [Legacy CLI tests](../../../../tests/integration/evaluation-cli.test.ts), [filesystem report tests](../../../../tests/unit/filesystem-evaluation-report.test.ts) |

The [operator runbook](../../../../docs/how-to/run-approved-domain.md) includes the review and execution steps. Only the QA profile declares a suite. Its new definition and manifest require a fresh approval. The live database/browser checks, architectural review, human approval and stability remain pending.

`npm run validate:all` passed on Node.js 26.11.1 with 549 backend tests, 32 Angular tests and both builds. The compiled CLI was exercised separately with a synthetic approval and produced the same report on stdout and disk. Markdown link validation passed, and all 24 requirement IDs appear in the review packet. Docker showed PostgreSQL stopped with `universal-ai-engineering_retrieval-data` attached.
