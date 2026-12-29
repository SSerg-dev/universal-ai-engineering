# Run an explicitly approved domain (Approval v2)

The optional `internal-docs` profile uses controlled Markdown fixtures and a deterministic local model. The `qa-report` profile summarizes supplied QA case results offline. Neither needs PostgreSQL. The legacy iteration-selected assistant is unchanged.

## 1. Review the domain and the host manifest

PowerShell from the repository root:

```powershell
npm run build
node scripts/domain-approval.mjs review internal-docs
```

Read the definition, permissions, budget, resolved capability/adapter and core versions, `definition.revision` and `manifestRevision`. Review only; this command cannot approve, sign, construct adapters or start a server.

## 2. Prepare your private approval key once

Use a new operator-controlled directory **outside** the repository. Do not share the private key with the Task Analyzer, other automation or Git. On Windows keep the directory accessible to your operator account only; file modes do not replace Windows ACLs.

```powershell
$keyDir = Join-Path $HOME 'uaos-operator-keys'
node scripts/domain-approval.mjs keygen $keyDir
```

This refuses an existing directory and never replaces keys. Reuse your existing operator key directory on later launches instead of generating again. Only the public key goes to the trusted startup configuration. No public network or external service is involved.

## 3. Approve the exact reviewed pair

After deliberately reviewing and accepting both revisions, copy them from the review output. Use your operator identifier and the private key path; **do not** supply a private key to the server.

```powershell
Remove-Item Env:UAOS_ITERATION -ErrorAction SilentlyContinue
$env:UAOS_DOMAIN_ID = 'internal-docs'
$domainRevision = '<reviewed definition.revision>'
$manifestRevision = '<reviewed manifestRevision>'
$env:UAOS_DOMAIN_APPROVAL_PUBLIC_KEY = Get-Content (Join-Path $keyDir 'operator-public.pem') -Raw
$env:UAOS_DOMAIN_APPROVAL = node scripts/domain-approval.mjs sign internal-docs $domainRevision $manifestRevision local-operator (Join-Path $keyDir 'operator-private.pem') --confirm
```

Sign refuses a mismatched pair and outputs a record only, not an active runtime. Check that the sign command succeeded before running the application. Old v1 approvals are deliberately rejected; re-review and sign v2. Changes to the reviewed host profile require a new signature. The signature binds the operator identity label, exact domain revision and host manifest; the trusted public key must not be supplied by the analyzer or ordinary HTTP requests.

## 4. Run through CLI or HTTP

```powershell
npm run uaos -- ask "execution journal"
```

The CLI prints domain ID, domain revision, manifest revision, and run ID. Use the same trusted startup approval and public key for the HTTP server.

```powershell
node --input-type=module -e 'import { startServer } from "./dist/server/src/composition/server.js"; await startServer({domainId: process.env.UAOS_DOMAIN_ID, domainApproval: JSON.parse(process.env.UAOS_DOMAIN_APPROVAL), domainApprovalPublicKey: process.env.UAOS_DOMAIN_APPROVAL_PUBLIC_KEY});'
```

```powershell
$run = Invoke-WebRequest -Uri http://127.0.0.1:3000/api/v1/agent-runs -Method Post -ContentType application/json -Body '{"question":"execution journal"}'
$run.Headers['x-uaos-domain-revision']
$run.Headers['x-uaos-manifest-revision']
$run.Content
```

New journals are under `.uaos/journal/domains/<domain-id>/<domain-revision>/<manifest-revision>/<run-id>.jsonl`. Old revision-only journals remain undisturbed. Press Ctrl+C to stop the server. To return to legacy iteration selection, clear UAOS_DOMAIN_ID, UAOS_DOMAIN_APPROVAL and UAOS_DOMAIN_APPROVAL_PUBLIC_KEY together.

## Review a QA report

```powershell
node scripts/domain-approval.mjs review qa-report
```

Use the same separate signing step with the QA domain ID and its own two reviewed revisions. The QA report contains 1–32 unique case IDs and a status of passed, failed or blocked. Duplicate JSON object keys, including escaped equivalents, are rejected. This profile evaluates supplied results; it does **not** run underlying tests.

```powershell
$report = '{"cases":[{"id":"login","status":"passed"},{"id":"upload","status":"blocked"}]}'
$env:UAOS_QA_REPORT = $report
node --input-type=module -e 'import { runCli } from "./dist/server/src/adapters/inbound/cli.js"; process.exitCode = await runCli({argv: ["ask", process.env.UAOS_QA_REPORT]});'
$payload = @{ question = $report } | ConvertTo-Json -Compress
Invoke-RestMethod -Uri http://127.0.0.1:3000/api/v1/agent-runs -Method Post -ContentType application/json -Body $payload
```

The result is QA gate: FAIL. Passed: 1. Failed: 0. Blocked: 1.

## Evaluate the approved QA profile

Review and sign the current QA profile as above. The suite digest and evaluator version are in the reviewed manifest. The QA revision pair from before evaluation support requires a fresh approval. The [QA profile source](../../server/src/composition/qa-report-domain.ts) contains the three conformance cases for pass, fail and blocked behavior.

```powershell
npm run uaos -- eval
```

The command emits an `approved-domain-eval-report-1.1` JSON report and saves it under `.uaos/evaluations/domains/<domain-id>/<domain-revision>/<manifest-revision>/<evaluation-id>.json`. Set `UAOS_REPORT_ROOT` to select another base directory. Use the case's `runId` to correlate the report with its journal. Read `evidence.status` before treating the case as journal-backed. `recorded` indicates successful execution with recorded journal events. `unavailable` with reason `JOURNAL_FAILURE` means the journal may be missing or incomplete. `unverified` identifies another execution failure whose journal the evaluator did not verify.

Exit code `0` means all conformance cases passed, `2` means a case failed, and `1` means the report could not be produced. The current `internal-docs` profile has no approved suite. See the [evaluation contract](../architecture/decisions/ADR-0024-approved-domain-evaluation.md) and [journal evidence contract](../architecture/decisions/ADR-0025-evaluation-journal-evidence.md).

## Trust boundary

This is a local operator approval workflow, not remote user authentication. Anyone who can read the operator's private key or modify trusted host startup config is inside the operator trust boundary. The Task Analyzer must not receive key material, the signing command, approval write access or startup configuration authority. No endpoint or model tool issues approval. A revoked key can be removed/replaced in trusted startup config; reissue approvals as needed. The manifest is versioned host metadata, not a hash of binaries or document contents; host-owned versions must be bumped on behavioral changes.
