# Phase 11 Pattern Map

| New or changed path | Role | Closest existing analog | Pattern to preserve |
|---|---|---|---|
| `src/domain/capability-contracts.ts` | Strict metadata schemas | `src/domain/tool-contracts.ts` | Zod strict objects, inferred types, bounded identifiers |
| `src/domain/domain-definition-contracts.ts` | Strict domain/revision schemas | `src/domain/routing-contracts.ts` | schema-version literal, digest fields, typed boundary codes |
| `src/application/capability-catalog.ts` | Immutable metadata registry | `src/application/tool-registry.ts` | duplicate rejection, deterministic descriptors, no mutable exposure |
| `src/application/prepare-domain.ts` | Pure preparation entry point | `src/application/ingest-document.ts` | unknown input parsed before effects, injected identity port |
| `src/application/analyze-domain-compatibility.ts` | Pure compatibility function | `src/application/route-agent.ts` | explicit typed outcomes and bounded policy, without adapter construction |
| `tests/contracts/universal-engine-contracts.test.ts` | Boundary and golden vectors | `tests/contracts/dependency-boundaries.test.ts` | executable architecture assertions and strict contract rejection |
| `tests/unit/capability-catalog.test.ts` | Catalog edge cases | `tests/unit/tool-registry.test.ts` | duplicate/immutability/order tests |
| `tests/integration/domain-preparation.test.ts` | Vertical tracer | `tests/integration/typed-tools.test.ts` | real application modules with deterministic inline ports |

## Important Differences

- The capability catalog stores descriptors only; unlike `ToolRegistry`, it cannot invoke anything.
- Domain identity uses canonical validated content; unlike route manifests, it is not tied to grounded/lexical profiles.
- `prepareDomain` returns preparation evidence only; unlike current run use cases, it cannot call a model or tool.
