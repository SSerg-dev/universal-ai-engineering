# Maintenance summary — simplified learning entry

Date: 2026-12-29. The baseline local merge 45447ae has no tree changes relative to published c96017c.

- Opening / now renders Workbench and the QA learning path; /workbench remains compatible. Document Assistant is available only at /legacy/docs. Removed the misleading Workbench link to the document inspector. The older preview and browser harness now explicitly use the optional route; the standalone legacy preview redirects its old root URL for compatibility.
- README and current guides emphasize the database-free QA example. Legacy runbooks, document functionality, tests, and historical evidence are preserved. No server source, dependencies, domain approval, database schema, or data changed.
- Verified npm run validate:all: 552 server tests (68 files), 35 Angular tests (4 files), both TypeScript checks and both builds, first pass.
- Real Chromium: root and /workbench showed the QA interface with no document controls; explicit /legacy/docs rendered the document shell with no API request or execution on entry. QA result and revision-bound recovery stayed unchanged: 404/500 fail closed, reload 0 automatic POSTs, one manual POST, no JavaScript exceptions. Both legacy runner scripts passed node --check. Database-dependent document search/upload flow was not rerun.
- Permanent PostgreSQL stayed exited; its named retrieval volume remained present. No new database, production deployment, or operator signature.

Outcome: verified local presentation-only simplification. The next lesson is the single agent loop; RAG/MCP are optional later exercises. [Plan](PLAN.md).
