# Phase 11 Research — Engine, Capability and Domain Contracts

**Date:** 2026-12-03
**Scope:** ENG-01..03, CAP-01..03, DOM-01..03

## Recommendation

Build an additive, effect-free preparation slice before touching runtime composition:

`unknown definition → strict validation → canonical content identity → declarative capability lookup → deterministic compatibility report`

This is the smallest vertical proof of the new architecture. It uses existing Zod and `ContentIdentityPort`, keeps concrete adapters in composition, and leaves `createIterationRuntime` unchanged until Phase 12.

## Existing Assets

- `tsconfig.core.json` and `tests/contracts/dependency-boundaries.test.ts` already enforce core independence.
- `src/application/tool-registry.ts` demonstrates duplicate rejection, immutable descriptors and deterministic enumeration, but contains live tool instances and therefore must not be reused as the capability catalog itself.
- `src/application/ports/content-identity-port.ts` and `Sha256ContentIdentity` provide the digest seam; the new application use case should depend only on the port.
- `src/domain/routing-contracts.ts` demonstrates strict Zod boundaries and revision fields. Its grounded/lexical literals are domain-specific and must not leak into universal contracts.

## Contract Shape

- Put strict data schemas in `src/domain/capability-contracts.ts` and `src/domain/domain-definition-contracts.ts`.
- Put pure catalog and compatibility behavior in `src/application/`.
- Use stable kebab-case identifiers, exact SemVer strings, sorted unique arrays and strict objects.
- Canonicalize only validated JSON-compatible values. Recursively sort object keys, preserve array order where order is semantic, and reject non-JSON values before digesting.
- Treat approval as separate evidence keyed by `{domainId, revision}`; validation never grants approval.

## Compatibility Semantics

The catalog is metadata only. Analysis must return stable arrays for:

- `admitted`: required capability is present and all declared port/contract needs are satisfied.
- `missing`: capability, port, adapter kind, permission or budget support is absent.
- `conflicting`: mutually exclusive capability/configuration claims cannot both hold.
- `unnecessary`: catalog entries not requested by the domain; informational, never activated implicitly.

Any `missing` or `conflicting` entry makes `compatible: false`. Results sort by capability ID, then stable code. No fallback, module loading, permission grant or adapter construction occurs.

## Migration Strategy

Create descriptors for the already implemented tool, retrieval, state, evaluation, observability, streaming and guard behavior. Descriptor presence records availability only; it must preserve historical governance state and must not mark review-pending capabilities approved. Actual adapter bindings move in Phase 12.

## Risks and Controls

- Canonicalization drift: freeze golden vectors and document the algorithm in ADR-0019.
- Domain text becoming instructions: definitions are parsed data only; this phase performs no effects.
- Descriptor permission inflation: risk/permission metadata is explicit and compatibility fails closed.
- Duplicate abstractions: new catalog references capability metadata, while `ToolRegistry` continues to own live tool invocation.
- Big-bang migration: do not edit `createIterationRuntime`, CLI, HTTP or Angular in Phase 11.

## Validation Architecture

- Contract tests: strict parsing, unknown versions/keys, normalization limits, immutable outputs and revision golden vectors.
- Unit tests: duplicate catalog entries, stable ordering, missing/conflict/unnecessary classification and fail-closed gaps.
- Integration test: `prepareDomain` accepts one generic fixture through injected identity and catalog without model, database, filesystem, network or runtime effects.
- Architecture tests: core compilation and forbidden imports; static scan confirms new modules contain no iteration or documentation-domain literals.
- Full phase gate: focused tests, `npm run typecheck:core`, `npm run typecheck`, `npm test`, and `npm run build`.

## What Not to Build

No plugin loader, DI framework, package registry, database schema, provider integration, task-analysis model, automatic approval, runtime adapter binding, UI change or legacy deletion belongs in Phase 11.

## RESEARCH COMPLETE
