import { z } from "zod";
import { createUniversalEngine } from "../application/universal-engine.js";
import type { CapabilityCatalog } from "../application/capability-catalog.js";
import type { ContentIdentityPort } from "../application/ports/content-identity-port.js";
import { createRegisteredRunAgentUseCase, type RegisteredRunAgentDependencies } from "../application/run-registered-agent.js";
import { ToolRegistry, type RegisteredTool } from "../application/tool-registry.js";
import { EngineIdentifierSchema } from "../domain/capability-contracts.js";
import { DomainRevisionSchema, type DomainDefinition } from "../domain/domain-definition-contracts.js";

export interface ActiveDomain {
  readonly id: string;
  readonly revision: string;
}

const ApprovalSchema = z.strictObject({
  schemaVersion: z.literal("domain-approval-1.0"),
  domainId: EngineIdentifierSchema,
  revision: DomainRevisionSchema,
  approvedBy: EngineIdentifierSchema,
});

type ToolBinding = Readonly<DomainDefinition["toolBindings"][number]>;
type CoreDependencies = Pick<RegisteredRunAgentDependencies, "clock" | "ids" | "journal" | "model">;

export interface HostToolFactory extends ToolBinding {
  readonly create: () => Promise<RegisteredTool> | RegisteredTool;
}

interface ApprovedDomainOptions {
  readonly selectedId: unknown;
  readonly definition: unknown;
  readonly approval: unknown;
  readonly identity: ContentIdentityPort;
  readonly capabilities: CapabilityCatalog;
  readonly factories: readonly HostToolFactory[];
  readonly createCore: (domain: ActiveDomain) => CoreDependencies;
}

type CompositionFailure = "DOMAIN_SELECTION_INVALID" | "DOMAIN_DEFINITION_INVALID" | "DOMAIN_NOT_APPROVED"
  | "DOMAIN_INCOMPATIBLE" | "DOMAIN_PROFILE_UNSUPPORTED" | "DOMAIN_BINDING_UNAVAILABLE" | "DOMAIN_BINDING_INVALID";

export class DomainCompositionError extends Error {
  constructor(readonly code: CompositionFailure) {
    super("The approved domain runtime could not be started.");
    this.name = "DomainCompositionError";
  }
}

export async function createApprovedDomainRuntime(options: ApprovedDomainOptions) {
  const selected = EngineIdentifierSchema.safeParse(options.selectedId);
  if (!selected.success) throw new DomainCompositionError("DOMAIN_SELECTION_INVALID");
  const approval = ApprovalSchema.safeParse(options.approval);
  if (!approval.success || approval.data.domainId !== selected.data) {
    throw new DomainCompositionError("DOMAIN_NOT_APPROVED");
  }
  const prepared = createUniversalEngine(options).prepare(options.definition);
  if (!prepared.ok || prepared.definition.id !== selected.data) {
    throw new DomainCompositionError("DOMAIN_DEFINITION_INVALID");
  }
  const { definition, compatibility } = prepared;
  if (approval.data.revision !== definition.revision) {
    throw new DomainCompositionError("DOMAIN_NOT_APPROVED");
  }
  if (!compatibility.compatible) throw new DomainCompositionError("DOMAIN_INCOMPATIBLE");

  const input = definition.inputs[0];
  const budget = definition.policies.budget;
  const boundCapabilities = new Set(definition.toolBindings.map(({ capabilityId }) => capabilityId));
  if (definition.inputs.length !== 1 || input?.id !== "question" || input.kind !== "text" || !input.required
    || definition.evaluationBindings.length !== 0 || definition.toolBindings.length === 0
    || definition.requiredCapabilities.some((id) => !boundCapabilities.has(id))
    || budget.maxModelCalls < 2) {
    throw new DomainCompositionError("DOMAIN_PROFILE_UNSUPPORTED");
  }

  const factories = definition.toolBindings.map((binding) => {
    const matches = options.factories.filter((factory) => factory.capabilityId === binding.capabilityId
      && factory.adapterKind === binding.adapterKind && factory.toolName === binding.toolName);
    if (matches.length !== 1) throw new DomainCompositionError("DOMAIN_BINDING_UNAVAILABLE");
    return { name: binding.toolName, create: matches[0]!.create };
  });

  const tools: RegisteredTool[] = [];
  for (const { name, create } of factories) {
    const tool = await create();
    if (tool.descriptor.name !== name) throw new DomainCompositionError("DOMAIN_BINDING_INVALID");
    tools.push(tool);
  }
  const domain: ActiveDomain = Object.freeze({ id: definition.id, revision: definition.revision });
  const registry = new ToolRegistry(tools);
  const runAgent = createRegisteredRunAgentUseCase({
    ...options.createCore(domain),
    tools: registry,
    policy: { ...budget, terminalEvidenceTimeoutMs: 250 },
    toolPolicy: { allowedTools: new Set(factories.map(({ name }) => name)), timeoutMs: Math.min(1000, budget.timeoutMs) },
  });
  return Object.freeze({ domain, runAgent });
}
