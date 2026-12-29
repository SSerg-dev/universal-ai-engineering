import { MarkdownSearchDocs } from "../adapters/outbound/markdown-search-docs.js";
import { RegisteredTeachingModel } from "../adapters/outbound/registered-teaching-model.js";
import { Sha256ContentIdentity } from "../adapters/outbound/sha256-content-identity.js";
import { CapabilityCatalog } from "../application/capability-catalog.js";

import type { DomainDefinitionBody } from "../domain/domain-definition-contracts.js";
import { createApprovedDomainRuntime, describeApprovedDomainProfile, DomainCompositionError } from "./create-approved-domain-runtime.js";
import type { CreateRuntimeOptions } from "./create-runtime.js";
import { createDocumentationReader, createDocumentationSearch } from "./documentation-tools.js";
import { createLocalDomainCore } from "./local-domain-core.js";

const id = "internal-docs";
const capabilityId = "tool-execution";
const adapterKind = "controlled-markdown";
const permission = "read-documents";
const version = "1.0.0";
const ports = ["clock", "journal", "model", "tool-dispatcher"];
const contracts = ["tool-invocation", "tool-result"];
const toolBindings = [
  { toolName: "read_doc", capabilityId, adapterKind },
  { toolName: "search_docs", capabilityId, adapterKind },
];
const toolManifests = toolBindings.map((binding) => ({ ...binding, adapterVersion: "1.0.0" }));
const coreProfile = { id: "internal-docs-core", version: "1.0.0" };
const budget = { timeoutMs: 5000, maxModelCalls: 2, maxToolCalls: 1 };
const definition: DomainDefinitionBody = {
  schemaVersion: "domain-definition-1.0", id,
  purpose: "Search and read the controlled internal documentation snapshot.",
  inputs: [{ id: "question", kind: "text", required: true }],
  requiredCapabilities: [capabilityId],
  toolBindings,
  policies: { allowedPermissions: [permission], budget },
  evaluationBindings: [],
  uiTerminology: { inputLabel: "Documentation question", resultLabel: "Answer and source references" },
};
const identity = new Sha256ContentIdentity();
const capabilities = new CapabilityCatalog([{
  schemaVersion: "capability-descriptor-1.0", id: capabilityId, version,
  requiredPorts: ports, providedContracts: contracts,
  configSchemaRef: { id: "tool-execution-config", version },
  risk: { level: "low", permissions: [permission] },
}], {
  bindings: [{ id: capabilityId, version, ports, contracts, adapterKinds: [adapterKind] }],
  permissions: [permission], budget, conflicts: [],
});

export function describeInternalDocsDomain() {
  // This can be presented to an operator for review without constructing a runtime.
  return describeApprovedDomainProfile({ selectedId: id, definition, identity, capabilities, factories: toolManifests, coreProfile });
}

export async function createInternalDocsDomainRuntime(options: CreateRuntimeOptions & {
  readonly selectedId: unknown;
  readonly approval: unknown;
  readonly approvalPublicKey: unknown;
}) {
  if (options.selectedId !== id) throw new DomainCompositionError("DOMAIN_SELECTION_INVALID");
  let documents: Promise<MarkdownSearchDocs> | undefined;
  const loadDocuments = () => documents ??= MarkdownSearchDocs.load({ root: options.fixtureRoot });

  return createApprovedDomainRuntime({
    ...options, definition, identity, capabilities, coreProfile,
    factories: toolManifests.map((manifest) => ({
      ...manifest,
      create: async () => manifest.toolName === "read_doc"
        ? createDocumentationReader(await loadDocuments())
        : createDocumentationSearch(await loadDocuments()),
    })),
    createCore: (domain) => createLocalDomainCore(domain, options.journalRoot, new RegisteredTeachingModel()),
  });
}
