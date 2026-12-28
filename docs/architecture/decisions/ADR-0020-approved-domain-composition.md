# ADR-0020 — Compose an explicitly approved domain

Status: Proposed

Phase 12 builds on [ADR-0019](ADR-0019-domain-capability-contracts.md). The first executable profile uses the existing registered tool loop and deterministic documentation adapters.

## Decision

Domain selection is an operator startup setting shared by CLI and HTTP composition. The operator supplies a domain ID and a separate, trusted local approval record. The record uses a strict `domain-approval-1.0` shape with `domainId`, `revision` and `approvedBy`. Code provides no default approval. The HTTP request body and model output have no access to this configuration. The record represents an operator decision under the existing local process trust boundary.

Composition prepares the selected definition using the Phase 11 entry point. It requires a matching domain ID and revision, a compatible host profile, and an executable input profile before any adapter factory is called. This profile accepts one required text input named `question`, one or more declared tools and a positive tool budget with at least two model calls. Every requested capability must appear in a tool binding. Evaluation bindings are rejected until the executor supports them.

The host owns an allowlist of factories identified by exact `(capabilityId, adapterKind, toolName)` tuples. Composition first resolves the whole binding list and rejects absent or ambiguous tuples, then constructs only the selected tools. The registered loop receives precisely those tools and the approved run budget. A factory returning a different tool name fails startup. The host supplies its model and journal after these checks.

The first optional domain exposes the existing controlled Markdown search and document reader with the deterministic model. This offline conformance path needs no database. The existing iteration-selected CLI and HTTP paths remain available during migration. Explicit domain selection cannot be combined with explicit iteration selection.

On the domain path, CLI output and HTTP run response headers expose the active ID and revision. Run evidence stays in the existing JSONL format, under a journal directory scoped by validated domain ID and revision. The run ID links the response to its journal file.

## Verification

12-01 checks that absent and stale approvals, incompatible profiles and unresolved factory tuples fail before construction. It also exercises CLI and HTTP against the same approved fixture revision and verifies the persisted evidence path. Test approval records are synthetic. A real local launch requires an operator's approval for the shown revision.
