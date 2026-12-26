# Capability inventory

This inventory maps the existing implementation to candidate descriptor metadata for Phase 12. Each row uses `schemaVersion: capability-descriptor-1.0`, `version: 1.0.0`, and a symbolic `configSchemaRef` of `{ id: "<capability-id>-config", version: "1.0.0" }`. These are proposed catalog identifiers. Concrete host bindings and configuration schemas require separate verification.

| Capability ID | Required port IDs | Provided contract IDs | Risk and required permission IDs | Existing evidence |
|---|---|---|---|---|
| `tool-execution` | `clock`, `journal`, `model`, `tool-dispatcher` | `tool-invocation`, `tool-result` | Moderate, `invoke-tool` | [Typed tools](../reviews/ITERATION-02-evidence.md), implementation review pending |
| `mcp-session` | `journal`, `mcp-session` | `read-tool-result` | Moderate, `invoke-mcp-tool` | [MCP boundary](../reviews/ITERATION-03-evidence.md), implementation review pending |
| `grounded-retrieval` | `content-identity`, `embedding`, `passage-repository` | `citation`, `passage-result` | Moderate, `read-passages` | [Retrieval](../reviews/ITERATION-04-evidence.md), implementation review pending |
| `durable-state` | `clock`, `conversation-store`, `run-checkpoints`, `turn-execution` | `conversation-resume`, `memory-update` | High, `read-conversation`, `write-conversation` | [State and memory](../reviews/ITERATION-05-evidence.md), implementation review pending |
| `evaluation` | `evaluation-execution`, `evaluation-report` | `evaluation-result` | Moderate, `execute-evaluation`, `write-evaluation-report` | [Evaluation](../reviews/ITERATION-06-evidence.md), implementation review pending |
| `observability` | `clock`, `telemetry` | `trace-summary` | Moderate, `write-telemetry` | [Observability](../reviews/ITERATION-07-evidence.md), implementation review pending |
| `streaming` | `stream`, `turn-execution` | `stream-event` | Moderate, `read-run-events` | [Streaming](../reviews/ITERATION-08-evidence.md), implementation review pending |
| `guardrails` | `approval-store`, `clock`, `journal` | `approval-decision`, `guard-result` | High, `record-approval` | [Guardrails](../reviews/ITERATION-09-evidence.md), implementation review pending |

The [Phase 1 baseline](../reviews/ITERATION-01-evidence.md) has human approval for its original typed loop. That approval remains scoped to Phase 1. The [routing record](decisions/ADR-0014-typed-local-routing.md) covers the historical partial routing implementation. Existing optional document ingestion stays with its [document library evidence](../reviews/DOCUMENT-LIBRARY-evidence.md) until the conformance migration.

## Compatibility input and result

Composition supplies a host profile with one binding per capability ID. Each binding declares the exact descriptor version, available port IDs, provided contract IDs, and adapter kinds. The host profile also supplies a permission ceiling, a budget ceiling, and unique conflict pairs written once with the lower ID first. The domain must explicitly request each capability and must declare each permission its capabilities require.

`prepare` verifies the domain revision before checking compatibility. A successful preparation includes the validated definition and a report bound to the same domain ID and revision. `compatible` determines whether that host profile can support the requests. Entries in `admitted` indicate individual capability support. A domain-level permission or budget gap blocks the overall result even when individual capabilities are supported. Human approval and runtime binding remain separate.
