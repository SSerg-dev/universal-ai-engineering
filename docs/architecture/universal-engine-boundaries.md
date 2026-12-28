# Universal engine dependency boundaries

```text
CLI / HTTP / UI ──► composition ──► concrete adapters
                         │                  │ implements
                         ▼                  ▼
                    application ───────► ports
                         │
                         ▼
                       domain
```

The domain owns validated data contracts. The application owns preparation and later compatibility analysis. Composition supplies trusted descriptors, host bindings and the identity adapter. Domain definitions cross the boundary as data. Angular, Fastify, PostgreSQL, provider SDKs, the filesystem and MCP transports remain outside the core.

[ADR-0019](decisions/ADR-0019-domain-capability-contracts.md) defines the preparation contract. [Core compilation](../../tsconfig.core.json) and the [dependency boundary suite](../../tests/contracts/dependency-boundaries.test.ts) enforce its placement. The existing iteration selector remains the compatibility path until approved domain composition has parity tests.
