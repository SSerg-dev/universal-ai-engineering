import { DomainCompositionError } from "./create-approved-domain-runtime.js";
import type { CreateRuntimeOptions } from "./create-runtime.js";

export async function selectApprovedDomain(options: CreateRuntimeOptions & {
  readonly selectedId: unknown;
  readonly approval: unknown;
}) {
  switch (options.selectedId) {
    case "internal-docs": {
      const { createInternalDocsDomainRuntime } = await import("./internal-docs-domain.js");
      return createInternalDocsDomainRuntime(options);
    }
    case "qa-report": {
      const { createQaReportDomainRuntime } = await import("./qa-report-domain.js");
      return createQaReportDomainRuntime(options);
    }
    default: throw new DomainCompositionError("DOMAIN_SELECTION_INVALID");
  }
}
