# Workbench recovery after a metadata error

Verified on 2026-12-30 at baseline `8e04e70` on `codex/phase-14-consolidation`. This verification reuses the existing [browser scenario](../../../scripts/check-workbench-browser.mjs) and checks the execution precondition defined in [ADR-0023](../../../docs/architecture/decisions/ADR-0023-workbench-transport.md). The [v2.0 milestone](../../PROJECT.md#current-state) remains closed.

## Reproduce

Run on Node.js 26 with the root and UI dependencies installed and Chromium available.

```powershell
npm run validate:all
node scripts/check-workbench-browser.mjs
```

## Observed results

- `validate:all` passed on Node.js 26.11.1 outside the Windows sandbox. Both TypeScript checks, 552 server tests in 68 files, 35 Angular tests in 4 files, and both builds passed. The initial sandboxed run failed 10 tests in filesystem publication and its dependent integration cases.
- Headless Chrome 159.0.8154.113 rejected the stale execution POST with `412`. The following metadata GET returned an injected `500`. Workbench hid the form, displayed the reload prompt, and made zero engine calls.
- After the runtime was restored and the same `/workbench` page reloaded, the metadata GET returned `200`. The form opened empty with Submit disabled. Reloading and entering fresh input issued zero execution POSTs. Clicking Submit issued one `200` execution POST for the fresh input and invoked the engine once. Chrome reported zero JavaScript exceptions.
- Docker reported the named volume `universal-ai-engineering_retrieval-data` present and no container attached to it. The verification used loopback HTTP and a temporary journal, with no PostgreSQL startup or volume change.
