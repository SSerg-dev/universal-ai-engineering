# Phase 11: Engine, Capability and Domain Contracts - Context

**Gathered:** 2026-12-03
**Status:** Ready for planning
**Mode:** Autonomous recommendations accepted by the user

<domain>
## Phase Boundary

Define and implement the stable, provider-neutral contracts needed to describe a Universal Agentic OS configuration before changing active runtime composition. This phase delivers strict versioned capability and domain schemas, immutable content identity, a declarative catalog, deterministic compatibility analysis, and dependency-boundary evidence.

This phase does not replace iteration-selected CLI/HTTP composition, migrate the documentation assistant into an example, add the QA example, generate task blueprints, change the Angular workbench, or delete legacy runtime paths. Those changes belong to Phases 12–14.

</domain>

<decisions>
## Implementation Decisions

### Stable engine boundary

- **D-01:** Stable engine contracts live in `src/domain/` and pure orchestration in `src/application/`; neither layer may import concrete domains, provider SDKs, Fastify, Angular, PostgreSQL clients, filesystem APIs, MCP transports, or `src/composition/`.
- **D-02:** Phase 11 adds contracts alongside the existing runtime instead of renaming or moving all existing modules. The current `createIterationRuntime` remains a compatibility path until Phase 12 provides domain composition and tests prove replacement parity.
- **D-03:** `tsconfig.core.json` and forbidden-import tests are executable architecture gates, not documentation-only claims.

### Capability descriptor and catalog

- **D-04:** A capability is declarative metadata, not a live adapter instance. Its strict descriptor contains `schemaVersion`, stable kebab-case `id`, semantic `version`, `requiredPorts`, `providedContracts`, a JSON-compatible configuration schema reference, and explicit risk metadata.
- **D-05:** Capability IDs express behavior such as `tool-execution`, `grounded-retrieval`, `durable-state`, `evaluation`, `observability`, `streaming`, and `guardrails`; they do not encode course iteration numbers or a documentation domain.
- **D-06:** The catalog rejects duplicate IDs, unsupported descriptor versions, malformed port/contract identifiers, and ambiguous multiple versions. Registration is deterministic and has no imports, adapter construction, I/O, or permission side effects.

### Domain definition and identity

- **D-07:** `DomainDefinition` begins at schema version `domain-definition-1.0` and is a strict object containing stable identity, human-readable purpose, declared inputs, required capability IDs, tool bindings, policies, evaluation bindings, and UI terminology.
- **D-08:** Domain-specific display text is data within `uiTerminology`; it must not change engine semantics. Unknown keys and unknown schema versions fail validation rather than being ignored.
- **D-09:** A domain revision is a lowercase SHA-256 digest over one documented canonical JSON representation of the validated definition body. The digest is computed through the existing provider-neutral content-identity port; the revision is verified on read and binds future composition/evidence. — **Reversibility:** costly — changing canonicalization would require revision migration and compatibility support for stored definitions and evidence.
- **D-10:** Approval remains a separate governance record bound to domain ID and revision. A valid definition is not automatically approved, active, or executable.

### Compatibility analysis

- **D-11:** Compatibility analysis is a pure deterministic function over a validated domain definition and capability catalog. It returns sorted `admitted`, `missing`, `conflicting`, and `unnecessary` entries plus an overall compatible flag.
- **D-12:** Missing capabilities, required ports, adapter kinds, permissions, or budget support are explicit gaps and make the result incompatible. The analyzer never invents an adapter, broadens permissions, installs dependencies, or silently falls back.
- **D-13:** Conflicts are represented with stable machine-readable codes and the exact participating IDs; human messages remain sanitized presentation data.

### Migration evidence

- **D-14:** Phase 11 inventories existing implemented behavior against descriptors but does not claim review or approval. Phase 1 remains approved; later historical capabilities remain implemented/review-pending.
- **D-15:** Existing public schemas and behavior remain unchanged in this phase unless a new additive compatibility contract is required. No legacy runtime file is removed without Phase 14 replacement and dependency evidence.

### the agent's Discretion

Planning may choose exact filenames, helper types, catalog collection types, compatibility code names, test file split, and canonical JSON helper organization, provided all decisions above and the nine Phase 11 requirement IDs remain verifiable.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Product and governance

- `AGENTS.md` — repository rules, contract-first ordering, dependency boundaries, review states, and Node.js 26 direction.
- `docs/PROJECT-BRIEF.md` — current Universal Engine product boundary and preserved v1 history.
- `.planning/PROJECT.md` — active milestone context, constraints, exclusions, and key decisions.
- `.planning/REQUIREMENTS.md` — authoritative ENG-01..03, CAP-01..03, and DOM-01..03 requirements.
- `.planning/ROADMAP.md` § Phase 11 — phase goal, success criteria, and two-plan outline.

### Architecture decisions and existing contracts

- `docs/architecture/decisions/ADR-0018-universal-engine-product-pivot.md` — accepted engine/capability/domain layering and incremental migration strategy.
- `docs/architecture/decisions/ADR-0003-typed-agent-loop-contracts.md` — original provider-neutral core and executable boundary decisions that remain compatibility constraints.
- `tsconfig.core.json` — current compile-time boundary for `src/domain` and `src/application`.
- `src/domain/routing-contracts.ts` — existing strict schema and revision patterns, but also domain-specific routing literals that must not become universal engine contracts.
- `src/application/tool-registry.ts` — reusable fail-closed registry pattern; runtime tool instances must remain separate from the new declarative capability catalog.
- `src/application/ports/content-identity-port.ts` — existing provider-neutral digest boundary for immutable definition revisions.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets

- `src/application/tool-registry.ts`: strict duplicate rejection, immutable descriptors, validated I/O, permission checks, and deterministic enumeration patterns.
- `src/application/ports/content-identity-port.ts` plus `src/adapters/outbound/sha256-content-identity.ts`: provider-neutral identity contract with an existing SHA-256 adapter.
- `src/domain/routing-contracts.ts`: strict Zod schemas, revision fields, typed error codes, and bounded result contracts that can inform but not define the new generic vocabulary.
- `tests/contracts/dependency-boundaries.test.ts`: existing dependency-boundary assertions to extend rather than duplicate.

### Established Patterns

- Zod strict objects at runtime boundaries, inferred TypeScript types, immutable returned collections, stable schema-version literals, and deterministic offline tests.
- Application code owns use cases and depends on narrow ports; composition owns adapters and environment choices.
- Governance distinguishes implemented, architecture-reviewed, human-approved, and stable states.

### Integration Points

- New contracts connect first to tests and an additive catalog/analyzer in `src/domain` or `src/application`.
- `src/composition/create-iteration-runtime.ts` is the legacy selection seam to be replaced in Phase 12, not modified into a second universal abstraction in Phase 11.
- `tsconfig.core.json`, core-independence tests, and requirement traceability provide the architecture evidence gate.

</code_context>

<specifics>
## Specific Ideas

- Keep the first proof deliberately small: validate one generic domain definition against a small in-memory capability catalog and obtain a stable compatibility report without constructing a model, tool, database, HTTP server, or UI.
- Use domain-neutral names in all new contracts. The documentation assistant and QA agent appear only later as data/examples consuming those contracts.
- Prefer explicit unions and stable gap codes over a plugin framework, dynamic module loader, or dependency-injection container.

</specifics>

<deferred>
## Deferred Ideas

- Selecting and executing approved domain revisions through CLI/HTTP is Phase 12.
- Internal-documentation and QA conformance examples are Phase 12.
- Natural-language Task Analyzer, blueprint confidence/gaps, and the universal Angular workbench are Phase 13.
- Removing iteration/course-specific runtime paths and assembling final migration evidence are Phase 14.
- Third-party bundle distribution, registries, automatic adapter code generation, multi-tenancy, SLOs, and multi-agent coordination remain future milestones.

</deferred>

---

*Phase: 11-Engine, Capability and Domain Contracts*
*Context gathered: 2026-12-03*
