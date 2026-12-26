import { DomainCompositionError } from "./create-approved-domain-runtime.js";
import type { CreateRuntimeOptions } from "./create-runtime.js";
import { createInternalDocsDomainRuntime } from "./internal-docs-domain.js";
import { createQaReportDomainRuntime } from "./qa-report-domain.js";

export async function selectApprovedDomain(options: CreateRuntimeOptions & {
  readonly selectedId: unknown;
  readonly approval: unknown;
}) {
  switch (options.selectedId) {
    case "internal-docs": return createInternalDocsDomainRuntime(options);
    case "qa-report": return createQaReportDomainRuntime(options);
    default: throw new DomainCompositionError("DOMAIN_SELECTION_INVALID");
  }
}
