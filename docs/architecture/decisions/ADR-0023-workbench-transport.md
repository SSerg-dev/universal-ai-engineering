# ADR-0023 — Separate task analysis and approved workbench execution

- Status: Proposed
- Phase: 13-02

## Decision

`uaos analyze "<task>"` and `POST /api/v1/task-blueprints` use the same offline analyzer from [ADR-0022](ADR-0022-draft-task-analyzer.md). HTTP accepts a strict JSON object with a single `task` field. Each successful response contains the existing blueprint including its draft status, proposed domain identity, revision and compatibility assessment. The CLI writes that same envelope to stdout. Failures expose stable error codes. HTTP responses are non-cacheable.

`uaos serve-analyzer` starts a local Fastify listener without creating an execution runtime. Servers started with the existing runtime can expose analysis alongside their existing routes. A blueprint request has no approval or activation inputs.

`GET /api/v1/active-domain` exposes display metadata only from a successfully composed approved runtime. Its definition and manifest revisions, compatibility report and terminology come from that verified composition. Approved execution continues through `POST /api/v1/agent-runs`. The workbench sends an `If-Match` value binding the displayed definition and manifest to the selected runtime. A mismatched runtime fails before invoking the use case. The workbench renders all output as text and leaves the legacy streaming inspector available.
