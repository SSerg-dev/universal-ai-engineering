# Run the approved internal documentation domain

The optional `internal-docs` example uses the controlled Markdown fixtures and a deterministic local model. Run these commands in PowerShell from the repository root.

## Inspect the definition

```powershell
npm run build
node --input-type=module -e 'import { describeInternalDocsDomain } from "./dist/src/composition/internal-docs-domain.js"; console.log(JSON.stringify(describeInternalDocsDomain(), null, 2));'
```

Review the purpose, tools, adapter kind, permission, budget and revision. If you approve this exact definition, enter its revision below. Use your operator identifier for `approvedBy`. Keep the approval in the trusted startup environment.

```powershell
Remove-Item Env:UAOS_ITERATION -ErrorAction SilentlyContinue
$env:UAOS_DOMAIN_ID = 'internal-docs'
$env:UAOS_DOMAIN_APPROVAL = @{
  schemaVersion = 'domain-approval-1.0'
  domainId = 'internal-docs'
  revision = '<approved revision here>'
  approvedBy = 'local-operator'
} | ConvertTo-Json -Compress
npm run uaos -- ask "execution journal"
```

CLI prints the active domain ID, revision and run ID. The same startup approval works for the HTTP server.

```powershell
node --input-type=module -e 'import { startServer } from "./dist/src/composition/server.js"; await startServer({domainId: process.env.UAOS_DOMAIN_ID, domainApproval: JSON.parse(process.env.UAOS_DOMAIN_APPROVAL)});'
```

From another PowerShell window, submit a normal agent request and inspect the revision header.

```powershell
$run = Invoke-WebRequest -Uri http://127.0.0.1:3000/api/v1/agent-runs -Method Post -ContentType application/json -Body '{"question":"execution journal"}'
$run.Headers['x-uaos-domain-revision']
$run.Content
```

Run journals are under `.uaos/journal/domains/<domain-id>/<revision>/<run-id>.jsonl`. Press Ctrl+C to stop the server. To return to the historical CLI selection, clear `UAOS_DOMAIN_ID` and `UAOS_DOMAIN_APPROVAL` from the PowerShell session.

## Review a QA report

The `qa-report` domain summarizes results supplied by the operator. Supply 1–32 cases, each with a unique lowercase kebab-case ID and a status of `passed`, `failed` or `blocked`. A report passes only when all cases passed. The domain runs offline and uses no documentation fixtures or database.

Build the application and inspect the QA definition and its revision.

```powershell
npm run build
node --input-type=module -e 'import { describeQaReportDomain } from "./dist/src/composition/qa-report-domain.js"; console.log(JSON.stringify(describeQaReportDomain(), null, 2));'
```

Use the startup commands above with `UAOS_DOMAIN_ID` and the approval's `domainId` both set to `qa-report`. Enter the reviewed QA revision. Each domain requires its own approval. With the approved API running, send the report as the `question` string.

```powershell
$report = '{"cases":[{"id":"login","status":"passed"},{"id":"upload","status":"blocked"}]}'
$payload = @{ question = $report } | ConvertTo-Json -Compress
Invoke-RestMethod -Uri http://127.0.0.1:3000/api/v1/agent-runs -Method Post -ContentType application/json -Body $payload
```

For this input the answer is `QA gate: FAIL. Passed: 1. Failed: 0. Blocked: 1.`. The same result is available via the CLI entry point. This PowerShell example passes the JSON through an environment variable so the shell preserves its quotes.

```powershell
$env:UAOS_QA_REPORT = $report
node --input-type=module -e 'import { runCli } from "./dist/src/adapters/inbound/cli.js"; process.exitCode = await runCli({argv: ["ask", process.env.UAOS_QA_REPORT]});'
```
