import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { z } from "zod";
import { FilesystemEvaluationReport } from "../adapters/outbound/filesystem-evaluation-report.js";
import { Sha256ContentIdentity } from "../adapters/outbound/sha256-content-identity.js";
import { CapabilityCatalog } from "../application/capability-catalog.js";
import type { ModelPort, ModelRequest } from "../application/ports/model-port.js";

import { defineTool } from "../application/tool-registry.js";
import { EngineIdentifierSchema } from "../domain/capability-contracts.js";
import type { DomainDefinitionBody } from "../domain/domain-definition-contracts.js";
import type { ApprovedEvaluationSuite } from "../domain/approved-evaluation-contracts.js";
import type { ToolObservation } from "../domain/tool-contracts.js";
import { parseUniqueKeyJson } from "../domain/unique-json.js";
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
const evaluationSuite: ApprovedEvaluationSuite = {
  id: "qa-gate-conformance",
  capabilityId,
  cases: [
    { id: "all-passed", question: '{"cases":[{"id":"login","status":"passed"}]}',
      answer: "QA gate: PASS. Passed: 1. Failed: 0. Blocked: 0.", usage: { modelCalls: 2, toolCalls: 1 } },
    { id: "blocked-case", question: '{"cases":[{"id":"login","status":"blocked"}]}',
      answer: "QA gate: FAIL. Passed: 0. Failed: 0. Blocked: 1.", usage: { modelCalls: 2, toolCalls: 1 } },
    { id: "failed-case", question: '{"cases":[{"id":"login","status":"failed"}]}',
      answer: "QA gate: FAIL. Passed: 0. Failed: 1. Blocked: 0.", usage: { modelCalls: 2, toolCalls: 1 } },
  ],
};

const definition: DomainDefinitionBody = {
  schemaVersion: "domain-definition-1.0", id,
  purpose: "Summarize caller-supplied QA case results and report whether all cases passed.",
  inputs: [{ id: "question", kind: "text", required: true }],
  requiredCapabilities: [capabilityId],
  toolBindings: [binding],
  policies: { allowedPermissions: [], budget },
  evaluationBindings: [{ id: evaluationSuite.id, capabilityId }],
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
  return describeApprovedDomainProfile({ selectedId: id, definition, identity, capabilities, factories: [toolManifest], coreProfile, evaluationSuite });
}

export async function createQaReportDomainRuntime(options: {
  readonly selectedId: unknown;
  readonly approval: unknown;
  readonly approvalPublicKey: unknown;
  readonly journalRoot: string;
  readonly reportRoot?: string;
}) {
  if (options.selectedId !== id) throw new DomainCompositionError("DOMAIN_SELECTION_INVALID");
  return createApprovedDomainRuntime({
    ...options, definition, identity, capabilities, coreProfile, evaluationSuite,
    factories: [{ ...toolManifest, create: createQaTool }],
    createCore: (domain) => createLocalDomainCore(domain, options.journalRoot, new QaReportModel()),
    evaluationOutput: {
      nextId: () => `evaluation-${randomUUID()}`,
      publish(report, domain, suite, signal) {
        const reportRoot = options.reportRoot ?? resolve(process.cwd(), ".uaos/evaluations");
        const store = new FilesystemEvaluationReport({
          root: resolve(reportRoot, "domains", domain.id, domain.revision, domain.manifestRevision),
        });
        return store.saveApproved(report, domain, suite, signal);
      },
    },
  });
}
