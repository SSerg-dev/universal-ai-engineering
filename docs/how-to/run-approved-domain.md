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
