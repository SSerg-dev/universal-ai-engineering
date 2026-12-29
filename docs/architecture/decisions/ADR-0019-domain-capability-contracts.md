# ADR-0019 — Domain definition and capability contracts

Status: Proposed

## Context

[ADR-0018](ADR-0018-universal-engine-product-pivot.md) separates the engine, capability selection and task-specific configuration. Phase 11 needs a data-only contract for preparing a domain revision before Phase 12 can compose an approved runtime.

## Decision

### Shared rules

- All objects are strict. Every specified field is required except the revision on a preparation request. Unknown schema versions and keys are rejected. There is no coercion, defaulting or trimming.
- Domain, capability, input, port, contract, schema, adapter-kind, permission and evaluation identifiers are lowercase ASCII kebab-case, 1–64 characters, matching `^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$`. Runtime tool names use the existing `ToolNameSchema` grammar, which permits underscores.
- Identifier lists contain at most 32 entries. Set-like lists must arrive in ascending ASCII identifier order without duplicates. Structured set-like lists are ordered by their stated key. Empty lists are explicit.
- Human-facing strings have non-whitespace content and preserve all characters as given. Limits below count UTF-16 code units. Unpaired surrogates are rejected so the same text has an unambiguous UTF-8 representation.

### Capability descriptor

| Field | Shape |
|---|---|
| `schemaVersion` | Literal `capability-descriptor-1.0` |
| `id` | Stable capability identifier |
| `version` | Exact SemVer 2.0.0, up to 64 characters, with no ranges or prefixes |
| `requiredPorts`, `providedContracts` | Sets of port and contract identifiers respectively |
| `configSchemaRef` | Strict `{ id, version }` with a schema identifier and exact SemVer |
| `risk` | Strict `{ level, permissions }`, where level is `low`, `moderate` or `high` and permissions is a set of permission identifiers |

A schema reference is a symbolic identifier for a host-known schema. The catalog permits one descriptor per ID, including when the candidate descriptors have different versions. Metadata describes requirements and capabilities without conferring authority.

### Domain definition

| Field | Shape |
|---|---|
| `schemaVersion` | Literal `domain-definition-1.0` |
| `id` | Stable domain identifier |
| `purpose` | Text up to 512 code units |
| `inputs` | 1–32 entries ordered by `id`, each `{ id, kind, required }`. Kind is `text`, `integer` or `boolean`. Required is boolean. |
| `requiredCapabilities` | Set of capability IDs |
| `toolBindings` | Entries ordered by unique `toolName`, each `{ toolName, capabilityId, adapterKind }` |
| `policies` | Strict `{ allowedPermissions, budget }`, with a permission identifier set and required budget fields |
| `evaluationBindings` | Entries ordered by unique `id`, each `{ id, capabilityId }` |
| `uiTerminology` | Strict `{ inputLabel, resultLabel }`, each text up to 80 code units, used for presentation only |
| `revision` | In the sealed definition only, a 64-character lowercase hexadecimal digest |

Every binding must reference a declared required capability. Budget fields are integers: `timeoutMs` from 1 to 120000, `maxModelCalls` from 0 to 32, and `maxToolCalls` from 0 to 32. A domain declaring tool bindings needs a positive tool budget. These are schema ceilings. Actual availability and tighter host ceilings are checked during compatibility analysis.

### Preparation and revision

1. Accept an unsealed body or a sealed definition containing a revision. Validate the complete shape and cross-references before invoking the identity port. The boundary works on JSON data. Non-JSON values, including explicit `undefined`, accessors, sparse arrays and non-plain objects, are invalid.
2. Remove only the top-level revision from the validated body. Serialize object members in ascending UTF-16 key order without whitespace. Serialize arrays in their validated order. Use ECMAScript JSON string escaping and number formatting for scalar values, rejecting negative zero. Preserve Unicode text as supplied without normalization.
3. Pass this canonical string to the existing [content identity port](../../../server/src/application/ports/content-identity-port.ts). Its SHA-256 contract uses UTF-8 bytes and returns lowercase hex. Verify the returned shape and compare any supplied revision exactly. Reject a mismatch before returning a prepared definition.
4. Return a detached, deeply frozen `{ ok: true, definition }` or `{ ok: false, code }`. Failure codes are `INVALID_DEFINITION`, `REVISION_MISMATCH` and `IDENTITY_FAILURE`. Failure results contain no input fragments or adapter exception details.

Preparation verifies content identity only. Approval is separate trusted evidence bound to the domain ID and revision. Phase 12 will check that evidence before binding or execution. A changed body requires a newly verified revision and approval.

### Compatibility and migration

The follow-on analyzer reports `admitted`, `missing`, `conflicting` and `unnecessary` entries in deterministic order by capability ID and stable reason code. Missing capabilities, port bindings, adapter kinds, permissions or budget support make the result incompatible, as do conflicts. Host support comes from trusted composition data. A definition or descriptor cannot extend it. Unnecessary capabilities are informational and never bind implicitly.

Phase 11 adds this contract alongside the existing runtime. Phase 12 will establish the domain composition path and verify parity. Capability inventory preserves the recorded review status of earlier work.

## Verification

Plan 11-01 checks core import boundaries, strict schema rejection, pre-digest validation, canonical golden vectors, supplied revision verification and immutability. Plan 11-02 checks deterministic gap reporting. Review, human approval and stability are tracked separately.
