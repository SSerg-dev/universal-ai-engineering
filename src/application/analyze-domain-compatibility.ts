import {
  CompatibilityReportSchema, conflictEntryKey, missingEntryKey,
  type CompatibilityConflict, type CompatibilityReport, type MissingCompatibilityEntry,
} from "../domain/compatibility-contracts.js";
import type { DomainDefinition } from "../domain/domain-definition-contracts.js";
import type { CapabilityCatalog } from "./capability-catalog.js";

type CompatibilityInput = Readonly<Pick<DomainDefinition, "id" | "revision">> & {
  readonly requiredCapabilities: readonly string[];
  readonly toolBindings: readonly Readonly<Pick<DomainDefinition["toolBindings"][number], "capabilityId" | "adapterKind">>[];
  readonly policies: {
    readonly allowedPermissions: readonly string[];
    readonly budget: Readonly<DomainDefinition["policies"]["budget"]>;
  };
};
type CapabilityGap = Extract<MissingCompatibilityEntry, { scope: "capability"; target: string }>["code"];
const budgetFields = ["timeoutMs", "maxModelCalls", "maxToolCalls"] as const;

function sortedByKey<T>(rows: readonly T[], key: (row: T) => string): T[] {
  return [...rows].sort((left, right) => {
    const a = key(left);
    const b = key(right);
    return a < b ? -1 : a > b ? 1 : 0;
  });
}

// The preparation entry point supplies validated, revision-bound definitions.
export function analyzeDomainCompatibility(definition: CompatibilityInput, catalog: CapabilityCatalog): CompatibilityReport {
  const required = new Set(definition.requiredCapabilities);
  const permissions = new Set(definition.policies.allowedPermissions);
  const hostPermissions = new Set(catalog.host.permissions);
  const missing: MissingCompatibilityEntry[] = [];
  const admitted: string[] = [];
  const conflicting: CompatibilityConflict[] = [];
  const conflicted = new Set<string>();

  for (const { left, right } of catalog.host.conflicts) {
    if (required.has(left) && required.has(right)) {
      conflicting.push({ capabilityId: left, otherCapabilityId: right, code: "CAPABILITY_CONFLICT" });
      conflicted.add(left);
      conflicted.add(right);
    }
  }
  for (const target of budgetFields) {
    if (definition.policies.budget[target] > catalog.host.budget[target]) {
      missing.push({ scope: "domain", code: "BUDGET_EXCEEDED", target });
    }
  }
  for (const target of permissions) {
    if (!hostPermissions.has(target)) missing.push({ scope: "domain", code: "PERMISSION_UNAVAILABLE", target });
  }

  for (const capabilityId of [...required].sort()) {
    const scope = "capability" as const;
    const descriptor = catalog.get(capabilityId);
    if (!descriptor) {
      missing.push({ scope, capabilityId, code: "CAPABILITY_UNAVAILABLE" });
      continue;
    }
    const previousGaps = missing.length;
    const addGap = (code: CapabilityGap, target: string) => missing.push({ scope, capabilityId, code, target });
    for (const permission of descriptor.risk.permissions) {
      if (!permissions.has(permission)) addGap("PERMISSION_NOT_DECLARED", permission);
      if (!hostPermissions.has(permission)) addGap("PERMISSION_UNAVAILABLE", permission);
    }

    const binding = catalog.binding(capabilityId);
    if (!binding) {
      missing.push({ scope, capabilityId, code: "BINDING_UNAVAILABLE" });
      continue;
    }
    if (binding.version !== descriptor.version) {
      missing.push({ scope, capabilityId, code: "BINDING_VERSION_MISMATCH" });
      continue;
    }
    for (const port of descriptor.requiredPorts) {
      if (!binding.ports.includes(port)) addGap("PORT_UNAVAILABLE", port);
    }
    for (const contract of descriptor.providedContracts) {
      if (!binding.contracts.includes(contract)) addGap("CONTRACT_UNAVAILABLE", contract);
    }
    const adapterKinds = new Set(definition.toolBindings
      .filter((tool) => tool.capabilityId === capabilityId).map((tool) => tool.adapterKind));
    for (const adapterKind of adapterKinds) {
      if (!binding.adapterKinds.includes(adapterKind)) addGap("ADAPTER_KIND_UNAVAILABLE", adapterKind);
    }
    if (missing.length === previousGaps && !conflicted.has(capabilityId)) admitted.push(capabilityId);
  }

  return CompatibilityReportSchema.parse({
    domainId: definition.id,
    revision: definition.revision,
    compatible: missing.length === 0 && conflicting.length === 0,
    admitted,
    missing: sortedByKey(missing, missingEntryKey),
    conflicting: sortedByKey(conflicting, conflictEntryKey),
    unnecessary: catalog.descriptors().map(({ id }) => id).filter((id) => !required.has(id)),
  });
}
