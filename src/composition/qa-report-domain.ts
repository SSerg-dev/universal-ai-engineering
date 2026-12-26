import { z } from "zod";
import { Sha256ContentIdentity } from "../adapters/outbound/sha256-content-identity.js";
import { CapabilityCatalog } from "../application/capability-catalog.js";
import type { ModelPort, ModelRequest } from "../application/ports/model-port.js";

import { defineTool } from "../application/tool-registry.js";
import { EngineIdentifierSchema } from "../domain/capability-contracts.js";
import type { DomainDefinitionBody } from "../domain/domain-definition-contracts.js";
import type { ToolObservation } from "../domain/tool-contracts.js";
import { createApprovedDomainRuntime, describeApprovedDomainProfile, DomainCompositionError } from "./create-approved-domain-runtime.js";
import { createLocalDomainCore } from "./local-domain-core.js";

const id = "qa-report";
const toolName = "check_qa_report";
const capabilityId = "qa-report-review";
const adapterKind = "in-memory-qa-report";
const version = "1.0.0";
const budget = { timeoutMs: 5000, maxModelCalls: 2, maxToolCalls: 1 };
const binding = { toolName, capabilityId, adapterKind };
const toolManifest = { ...binding, adapterVersion: "1.0.1" };
const coreProfile = { id: "qa-report-core", version: "1.0.0" };
const ports = ["clock", "journal", "model", "tool-dispatcher"];
const contracts = ["qa-gate-result"];

const definition: DomainDefinitionBody = {
  schemaVersion: "domain-definition-1.0", id,
  purpose: "Summarize caller-supplied QA case results and report whether all cases passed.",
  inputs: [{ id: "question", kind: "text", required: true }],
  requiredCapabilities: [capabilityId],
  toolBindings: [binding],
  policies: { allowedPermissions: [], budget },
  evaluationBindings: [],
  uiTerminology: { inputLabel: "QA results JSON", resultLabel: "QA gate and case counts" },
};
const identity = new Sha256ContentIdentity();
const capabilities = new CapabilityCatalog([{
  schemaVersion: "capability-descriptor-1.0", id: capabilityId, version,
  requiredPorts: ports, providedContracts: contracts,
  configSchemaRef: { id: "qa-report-review-config", version },
  risk: { level: "low", permissions: [] },
}], {
  bindings: [{ id: capabilityId, version, ports, contracts, adapterKinds: [adapterKind] }],
  permissions: [], budget, conflicts: [],
});

const CaseSchema = z.strictObject({ id: EngineIdentifierSchema, status: z.enum(["passed", "failed", "blocked"]) });
const ReportSchema = z.strictObject({
  cases: z.array(CaseSchema).min(1).max(32)
    .refine((cases) => new Set(cases.map(({ id }) => id)).size === cases.length),
});
// JSON.parse validates the grammar but silently keeps the last value for duplicate keys.
// Inspect complete string tokens, decoding property names before comparing within each object.
function parseUniqueKeyJson(text: string): unknown {
  const parsed: unknown = JSON.parse(text);
  const scopes: (Set<string> | undefined)[] = [];
  for (const token of text.matchAll(/("(?:[^"\\]|\\[\s\S])*")([ \t\r\n]*:)?|[{}\[\]]/gu)) {
    switch (token[0]) {
      case "{": scopes.push(new Set<string>()); break;
      case "[": scopes.push(undefined); break;
      case "}":
      case "]": scopes.pop(); break;
      default: {
        if (token[1] === undefined || token[2] === undefined) break;
        const keys = scopes.at(-1);
        if (!keys) throw new SyntaxError("Invalid JSON object key.");
        const key = JSON.parse(token[1]) as string;
        if (keys.has(key)) throw new SyntaxError("Duplicate JSON object key.");
        keys.add(key);
      }
    }
  }
  return parsed;
}

const InputSchema = z.strictObject({
  report: z.string().max(4096).transform((text, context): unknown => {
    try { return parseUniqueKeyJson(text); }
    catch {
      context.addIssue({ code: "custom", message: "QA report must be JSON with unique object keys." });
      return z.NEVER;
    }
  }).pipe(ReportSchema),
});
const CountSchema = z.number().int().min(0).max(32);
const ResultSchema = z.strictObject({ passed: CountSchema, failed: CountSchema, blocked: CountSchema })
  .refine(({ passed, failed, blocked }) => passed + failed + blocked >= 1 && passed + failed + blocked <= 32);

function createQaTool() {
  return defineTool({
    name: toolName,
    description: "Summarize supplied QA results",
    inputSchema: InputSchema,
    outputSchema: ResultSchema,
    async execute({ report }, signal) {
      signal.throwIfAborted();
      const counts = { passed: 0, failed: 0, blocked: 0 };
      for (const { status } of report.cases) counts[status] += 1;
      return counts;
    },
  });
}

class QaReportModel implements ModelPort<ToolObservation> {
  async request(input: ModelRequest<ToolObservation>, signal: AbortSignal): Promise<unknown> {
    signal.throwIfAborted();
    if (input.state === "awaiting_tool") {
      return { type: "call_tool", toolName, arguments: { report: input.question } };
    }
    const { passed, failed, blocked } = ResultSchema.parse(input.toolResult.output);
    const gate = failed === 0 && blocked === 0 ? "PASS" : "FAIL";
    return { type: "final_answer", answer: `QA gate: ${gate}. Passed: ${passed}. Failed: ${failed}. Blocked: ${blocked}.`, sourceIds: [] };
  }
}

export function describeQaReportDomain() {
  return describeApprovedDomainProfile({ selectedId: id, definition, identity, capabilities, factories: [toolManifest], coreProfile });
}

export async function createQaReportDomainRuntime(options: {
  readonly selectedId: unknown;
  readonly approval: unknown;
  readonly approvalPublicKey: unknown;
  readonly journalRoot: string;
}) {
  if (options.selectedId !== id) throw new DomainCompositionError("DOMAIN_SELECTION_INVALID");
  return createApprovedDomainRuntime({
    ...options, definition, identity, capabilities, coreProfile,
    factories: [{ ...toolManifest, create: createQaTool }],
    createCore: (domain) => createLocalDomainCore(domain, options.journalRoot, new QaReportModel()),
  });
}
