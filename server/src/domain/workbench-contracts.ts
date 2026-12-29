import { z } from "zod";
import { CompatibilityReportSchema } from "./compatibility-contracts.js";
import { DomainDefinitionBodySchema, DomainRevisionSchema } from "./domain-definition-contracts.js";
import { TaskBlueprintSchema } from "./task-blueprint-contracts.js";

export const TaskBlueprintResponseSchema = z.strictObject({
  ok: z.literal(true),
  blueprint: TaskBlueprintSchema,
});

export const ActiveDomainResponseSchema = z.strictObject({
  approval: z.literal("approved"),
  revision: DomainRevisionSchema,
  manifestRevision: DomainRevisionSchema,
  compatibility: CompatibilityReportSchema.refine((report) => report.compatible),
  terminology: DomainDefinitionBodySchema.shape.uiTerminology,
}).refine(({ revision, compatibility }) => revision === compatibility.revision);

export type ActiveDomainResponse = z.infer<typeof ActiveDomainResponseSchema>;

export function activeDomainTag(domain: Pick<ActiveDomainResponse, "revision" | "manifestRevision">): string {
  return `"${domain.revision}.${domain.manifestRevision}"`;
}
