# DOM-03 — Approved-domain evaluation binding

1. Define the new report and suite contracts under [ADR-0024](../../../../docs/architecture/decisions/ADR-0024-approved-domain-evaluation.md).
2. Bind the trusted QA suite to the reviewed host manifest, run it through the approved agent and publish revision-scoped evidence through the existing CLI.
3. Test stale approvals and report revision mismatches, offline end-to-end publication and legacy evaluation compatibility. Update requirement traceability. Leave PostgreSQL stopped.
