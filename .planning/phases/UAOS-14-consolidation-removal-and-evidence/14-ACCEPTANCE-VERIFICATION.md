---
phase: UAOS-14-consolidation-removal-and-evidence
tested_commit: 31db4be3e49840d05175bcd79226cb87345f3b8e
status: ready-for-operator-acceptance
human_approval: pending
---

# v2.0 — Final release verification

**Verdict:** ready to submit for final operator acceptance. The Phase 14 technical checks passed. Operator approval and stability remain pending.

## Results

| Check | Result |
|---|---|
| `npm run test:database` | Passed on Node.js 26.11.1. 51 tests across 8 files on disposable PostgreSQL 18 / pgvector 0.8.7. |
| `npm run build:ui` | Passed. The production bundle was rebuilt from the tested commit before the browser run. |
| `npm run test:browser` | Passed all 8 scenarios in Chrome 159.0.8154.113 on a fresh disposable database. Verified validation and focus, grounded citations, mobile controls and text wrapping, streaming reconnect, cancellation, document preview/upload/disable, and browser isolation. The harness observed zero external requests and zero JavaScript exceptions. |
| Standalone `/workbench` | Previously passed on the same runtime and bundle. Verified draft creation and a separate run of the approved QA profile. See [Workbench browser evidence](14-WORKBENCH-BROWSER.md). |
| Offline and review checks | [Phase 14 review](14-ARCHITECTURE-REVIEW.md) records 552 backend tests, 32 Angular tests and resolution of R14-01. [Requirement evidence](../../../docs/reviews/V2-ARCHITECTURE-REVIEW-PACKET.md) traces all 24 v2.0 requirements. |

The [test runner](../../../scripts/test-database.mjs) used the pinned [PostgreSQL image](../../../docs/reviews/INFRASTRUCTURE-04.json), separate loopback ports and temporary storage. Both uniquely labelled containers were removed. Docker reported the same persistent container ID, stopped, before and after both runs. Volume `universal-ai-engineering_retrieval-data` retained its original identity and creation timestamp.

The browser harness saved its machine-readable result and eight captures under the ignored local evidence directory `.uaos/ui-browser/0308da9f-bdec-4ee2-9b32-b768744e6fbb/`. Its result recorded source commit `31db4be3e49840d05175bcd79226cb87345f3b8e`.

## Acceptance boundary

The reviewed scope is the trusted-local v2.0 engine and its supported compatibility paths. The remaining governance action is explicit operator acceptance. Use the [approved-domain runbook](../../../docs/how-to/run-approved-domain.md) to review and sign the QA revision pair for the intended environment when deploying. The validation used test authority and left the permanent installation offline.
