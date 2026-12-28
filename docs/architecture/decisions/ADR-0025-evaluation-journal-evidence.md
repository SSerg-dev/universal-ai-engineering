# ADR-0025 — Report unavailable execution journal evidence

- Status: Proposed
- Follow-up: R14-01, DOM-03

Approved-domain reports use `approved-domain-eval-report-1.1`. Each case records a journal evidence status. A successful execution is `recorded`. A runtime `JOURNAL_FAILURE` is `unavailable` with reason `JOURNAL_FAILURE`. Other failed executions are `unverified` by the evaluator. An unavailable journal can be absent or incomplete. The run ID remains a correlation identifier.

Unavailable or unverified evidence requires an `execution-failed` case and a failed gate. The runner preserves the existing CLI exit code `2` for a valid report with a failed gate. Publication uses the same approved-domain and manifest binding. Existing on-disk reports retain their original version. The suite, scoring rule and approval revisions stay the same.

Verify the report and failed CLI status when the registered agent cannot write the start event, a success terminal event, or a failure terminal event. See the [architecture review](../../../.planning/milestones/v2.0-phases/UAOS-14-consolidation-removal-and-evidence/14-ARCHITECTURE-REVIEW.md).
