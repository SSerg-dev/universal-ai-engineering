import { z } from "zod";
import { createUniversalEngine, type UniversalPreparationResult } from "../application/universal-engine.js";
import type { CapabilityCatalog } from "../application/capability-catalog.js";
import type { ContentIdentityPort } from "../application/ports/content-identity-port.js";
import { createRegisteredRunAgentUseCase, type RegisteredRunAgentDependencies } from "../application/run-registered-agent.js";
import { ToolRegistry, type RegisteredTool } from "../application/tool-registry.js";
import { CapabilityDescriptorSchema, EngineIdentifierSchema } from "../domain/capability-contracts.js";
import { DomainRevisionSchema, type DomainDefinition } from "../domain/domain-definition-contracts.js";
import { ActiveDomainResponseSchema } from "../domain/workbench-contracts.js";
import { deepFreeze } from "../application/prepare-domain.js";
import { canonicalHostJson, verifyDomainApproval } from "./domain-approval.js";

export interface ActiveDomain {
  readonly id: string;
  readonly revision: string;
  readonly manifestRevision: string;
}

const VersionSchema = CapabilityDescriptorSchema.shape.version;
const CoreProfileSchema = z.strictObject({ id: EngineIdentifierSchema, version: VersionSchema }).readonly();
type ToolBinding = Readonly<DomainDefinition["toolBindings"][number]>;
type CoreDependencies = Pick<RegisteredRunAgentDependencies, "clock" | "ids" | "journal" | "model">;
type PreparedProfile = Extract<UniversalPreparationResult, { ok: true }>;

export interface HostToolManifest extends ToolBinding {
  readonly adapterVersion: string;
}
export interface HostToolFactory extends HostToolManifest {
  readonly create: () => Promise<RegisteredTool> | RegisteredTool;
}
interface ProfileOptions<T extends HostToolManifest> {
  readonly selectedId: unknown;
  readonly definition: unknown;
  readonly identity: ContentIdentityPort;
  readonly capabilities: CapabilityCatalog;
  readonly factories: readonly T[];
  readonly coreProfile: { readonly id: string; readonly version: string };
}
interface ApprovedDomainOptions extends ProfileOptions<HostToolFactory> {
  readonly approval: unknown;
  readonly approvalPublicKey: unknown;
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

function prepareProfile(options: ProfileOptions<HostToolManifest>): PreparedProfile {
  const selected = EngineIdentifierSchema.safeParse(options.selectedId);
  if (!selected.success) throw new DomainCompositionError("DOMAIN_SELECTION_INVALID");
  const prepared = createUniversalEngine(options).prepare(options.definition);
  if (!prepared.ok || prepared.definition.id !== selected.data) throw new DomainCompositionError("DOMAIN_DEFINITION_INVALID");
  return prepared;
}

function resolveProfile<T extends HostToolManifest>(options: ProfileOptions<T>, prepared: PreparedProfile) {
  const { definition, compatibility } = prepared;
  if (!compatibility.compatible) throw new DomainCompositionError("DOMAIN_INCOMPATIBLE");
  const input = definition.inputs[0];
  const budget = definition.policies.budget;
  const boundCapabilities = new Set(definition.toolBindings.map(({ capabilityId }) => capabilityId));
  if (definition.inputs.length !== 1 || input?.id !== "question" || input.kind !== "text" || !input.required
    || definition.evaluationBindings.length !== 0 || definition.toolBindings.length === 0
    || definition.requiredCapabilities.some((id) => !boundCapabilities.has(id))
    || budget.maxModelCalls < 2) throw new DomainCompositionError("DOMAIN_PROFILE_UNSUPPORTED");

  // Resolve the whole allowlist before any factory can run, using only host metadata.
  const factories = definition.toolBindings.map((binding) => {
    const matches = options.factories.filter((factory) => factory.capabilityId === binding.capabilityId
      && factory.adapterKind === binding.adapterKind && factory.toolName === binding.toolName);
    if (matches.length !== 1) throw new DomainCompositionError("DOMAIN_BINDING_UNAVAILABLE");
    const factory = matches[0]!;
    if (!VersionSchema.safeParse(factory.adapterVersion).success) throw new DomainCompositionError("DOMAIN_BINDING_INVALID");
    return factory;
  });
  const coreProfile = CoreProfileSchema.safeParse(options.coreProfile);
  if (!coreProfile.success) throw new DomainCompositionError("DOMAIN_BINDING_INVALID");
  const selected = definition.requiredCapabilities.map((id) => {
    const descriptor = options.capabilities.get(id);
    const binding = options.capabilities.binding(id);
    if (!descriptor || !binding) throw new DomainCompositionError("DOMAIN_BINDING_INVALID");
    return Object.freeze({ descriptor, binding });
  });
  const host = options.capabilities.host;
  const manifest = Object.freeze({
    schemaVersion: "domain-host-manifest-1.0" as const,
    domainId: definition.id,
    capabilities: Object.freeze(selected),
    hostPermissions: host.permissions,
    hostBudget: host.budget,
    coreProfile: coreProfile.data,
    adapters: Object.freeze(factories.map(({ capabilityId, adapterKind, toolName, adapterVersion }) =>
      Object.freeze({ capabilityId, adapterKind, toolName, adapterVersion }))),
  });
  let manifestRevision: string;
  try { manifestRevision = DomainRevisionSchema.parse(options.identity.digest(canonicalHostJson(manifest))); }
  catch { throw new DomainCompositionError("DOMAIN_BINDING_INVALID"); }
  return { factories, review: Object.freeze({ ...prepared, manifest, manifestRevision }) };
}

// Review is an effect-free data path; there is intentionally no approval or signing API here.
export function describeApprovedDomainProfile(options: ProfileOptions<HostToolManifest>) {
  return resolveProfile(options, prepareProfile(options)).review;
}

export async function createApprovedDomainRuntime(options: ApprovedDomainOptions) {
  const selected = EngineIdentifierSchema.safeParse(options.selectedId);
  if (!selected.success) throw new DomainCompositionError("DOMAIN_SELECTION_INVALID");
  const approval = verifyDomainApproval(options.approval, options.approvalPublicKey);
  if (!approval || approval.domainId !== selected.data) throw new DomainCompositionError("DOMAIN_NOT_APPROVED");
  const prepared = prepareProfile(options);
  if (approval.revision !== prepared.definition.revision) throw new DomainCompositionError("DOMAIN_NOT_APPROVED");
  const { factories, review } = resolveProfile(options, prepared);
  if (approval.manifestRevision !== review.manifestRevision) throw new DomainCompositionError("DOMAIN_NOT_APPROVED");

  const tools: RegisteredTool[] = [];
  for (const factory of factories) {
    const tool = await factory.create();
    if (tool.descriptor.name !== factory.toolName) throw new DomainCompositionError("DOMAIN_BINDING_INVALID");
    tools.push(tool);
  }
  const domain: ActiveDomain = Object.freeze({ id: review.definition.id, revision: review.definition.revision, manifestRevision: review.manifestRevision });
  const budget = review.definition.policies.budget;
  const registry = new ToolRegistry(tools);
  const runAgent = createRegisteredRunAgentUseCase({
    ...options.createCore(domain),
    tools: registry,
    policy: { ...budget, terminalEvidenceTimeoutMs: 250 },
    toolPolicy: { allowedTools: new Set(factories.map(({ toolName }) => toolName)), timeoutMs: Math.min(1000, budget.timeoutMs) },
  });
  const activeDomain = deepFreeze(ActiveDomainResponseSchema.parse({
    approval: "approved",
    revision: domain.revision,
    manifestRevision: domain.manifestRevision,
    compatibility: review.compatibility,
    terminology: review.definition.uiTerminology,
  }));
  return Object.freeze({ domain, runAgent, activeDomain });
}
