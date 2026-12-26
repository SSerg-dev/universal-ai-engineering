import type { CompatibilityReport } from "../domain/compatibility-contracts.js";
import { analyzeDomainCompatibility } from "./analyze-domain-compatibility.js";
import type { CapabilityCatalog } from "./capability-catalog.js";
import type { ContentIdentityPort } from "./ports/content-identity-port.js";
import { createPrepareDomain, type PrepareDomainResult } from "./prepare-domain.js";

export type UniversalPreparationResult =
  | Extract<PrepareDomainResult, { ok: false }>
  | (Extract<PrepareDomainResult, { ok: true }> & { readonly compatibility: CompatibilityReport });

export function createUniversalEngine({ identity, capabilities }: {
  readonly identity: ContentIdentityPort;
  readonly capabilities: CapabilityCatalog;
}) {
  const prepareDefinition = createPrepareDomain({ identity });
  return Object.freeze({
    prepare(rawDefinition: unknown): UniversalPreparationResult {
      const prepared = prepareDefinition(rawDefinition);
      if (!prepared.ok) return prepared;
      const compatibility = analyzeDomainCompatibility(prepared.definition, capabilities);
      return Object.freeze({ ...prepared, compatibility });
    },
  });
}
