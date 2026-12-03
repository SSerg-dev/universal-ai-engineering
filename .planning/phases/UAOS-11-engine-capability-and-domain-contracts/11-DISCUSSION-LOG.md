# Phase 11: Engine, Capability and Domain Contracts - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-03
**Phase:** 11-Engine, Capability and Domain Contracts
**Mode:** `--auto`; the user authorized recommended defaults and autonomous continuation
**Areas discussed:** stable engine boundary, capability catalog shape, domain identity, compatibility behavior, migration safety

---

## Stable engine boundary

| Option | Description | Selected |
|--------|-------------|----------|
| Additive contracts first | Add neutral contracts and gates while leaving active composition unchanged until Phase 12 | ✓ |
| Immediate folder rewrite | Move and rename the entire runtime before contracts stabilize | |
| Wrap the existing iteration selector | Preserve course iteration as the new engine abstraction | |

**Auto-selected choice:** Additive contracts first.
**Notes:** This is the smallest reversible route and follows ADR-0018's incremental migration rule.

---

## Capability catalog shape

| Option | Description | Selected |
|--------|-------------|----------|
| Declarative metadata | Catalog IDs, versions, ports, contracts, configuration and risk without constructing adapters | ✓ |
| Runtime service locator | Store live adapter instances and resolve them dynamically | |
| Package loader | Discover and install capability packages during composition | |

**Auto-selected choice:** Declarative metadata.
**Notes:** Runtime binding and third-party distribution are outside Phase 11; registration must have no effects.

---

## Domain identity

| Option | Description | Selected |
|--------|-------------|----------|
| Canonical content digest | Strict body plus canonical JSON and SHA-256 revision; approval stored separately | ✓ |
| Mutable numeric revision | Increment a revision counter without content verification | |
| User-supplied revision | Trust a revision string embedded in input | |

**Auto-selected choice:** Canonical content digest.
**Notes:** This binds later approval and evidence to exact validated content and reuses the existing identity port.

---

## Compatibility behavior

| Option | Description | Selected |
|--------|-------------|----------|
| Deterministic fail-closed report | Sort admitted/missing/conflicting/unnecessary results; gaps make composition incompatible | ✓ |
| Best-effort fallback | Drop unsupported needs and continue with available capabilities | |
| Analyzer builds missing support | Install or generate adapters during analysis | |

**Auto-selected choice:** Deterministic fail-closed report.
**Notes:** Analysis remains pure and cannot grant authority or fabricate support.

---

## Migration safety

| Option | Description | Selected |
|--------|-------------|----------|
| Inventory then migrate | Map existing behavior to descriptors and preserve review states; remove paths only after later evidence | ✓ |
| Big-bang replacement | Delete iteration composition and rebuild immediately | |
| Keep both indefinitely | Add new abstractions without a later removal gate | |

**Auto-selected choice:** Inventory then migrate.
**Notes:** Historical implementation evidence remains useful, while approval status is not promoted automatically.

## the agent's Discretion

- Exact module and test filenames within the stable `domain` and `application` boundaries.
- Internal collection types and helper function decomposition.
- Human-readable wording for sanitized compatibility messages.

## Deferred Ideas

- Runtime composition and examples move to Phase 12.
- Task Analyzer and universal workbench move to Phase 13.
- Legacy removal and milestone evidence move to Phase 14.
