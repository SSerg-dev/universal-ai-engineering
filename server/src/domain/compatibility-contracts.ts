import { z } from "zod";
import { areStrictlyOrdered, CapabilityDescriptorSchema, EngineIdentifierSchema, IdentifierSetSchema } from "./capability-contracts.js";
import { DomainRevisionSchema } from "./domain-definition-contracts.js";

const BudgetSchema = z.strictObject({
  timeoutMs: z.number().int().min(1).max(120_000),
  maxModelCalls: z.number().int().min(0).max(32),
  maxToolCalls: z.number().int().min(0).max(32),
}).readonly();
const BindingSchema = z.strictObject({
  id: EngineIdentifierSchema,
  version: CapabilityDescriptorSchema.shape.version,
  ports: IdentifierSetSchema.readonly(),
  contracts: IdentifierSetSchema.readonly(),
  adapterKinds: IdentifierSetSchema.readonly(),
}).readonly();
const ConflictPairSchema = z.strictObject({ left: EngineIdentifierSchema, right: EngineIdentifierSchema })
  .refine(({ left, right }) => left < right).readonly();

export const CompatibilityHostSchema = z.strictObject({
  bindings: z.array(BindingSchema).max(128)
    .refine((rows) => new Set(rows.map(({ id }) => id)).size === rows.length).readonly(),
  permissions: IdentifierSetSchema.readonly(),
  budget: BudgetSchema,
  conflicts: z.array(ConflictPairSchema).max(128)
    .refine((rows) => new Set(rows.map(({ left, right }) => `${left}:${right}`)).size === rows.length).readonly(),
}).readonly();

const MissingEntrySchema = z.union([
  z.strictObject({
    scope: z.literal("capability"),
    capabilityId: EngineIdentifierSchema,
    code: z.enum(["CAPABILITY_UNAVAILABLE", "BINDING_UNAVAILABLE", "BINDING_VERSION_MISMATCH"]),
  }).readonly(),
  z.strictObject({
    scope: z.literal("capability"),
    capabilityId: EngineIdentifierSchema,
    code: z.enum(["PORT_UNAVAILABLE", "CONTRACT_UNAVAILABLE", "ADAPTER_KIND_UNAVAILABLE",
      "PERMISSION_UNAVAILABLE", "PERMISSION_NOT_DECLARED"]),
    target: EngineIdentifierSchema,
  }).readonly(),
  z.strictObject({
    scope: z.literal("domain"),
    code: z.literal("PERMISSION_UNAVAILABLE"),
    target: EngineIdentifierSchema,
  }).readonly(),
  z.strictObject({
    scope: z.literal("domain"),
    code: z.literal("BUDGET_EXCEEDED"),
    target: z.enum(["timeoutMs", "maxModelCalls", "maxToolCalls"]),
  }).readonly(),
]);
const ConflictEntrySchema = z.strictObject({
  capabilityId: EngineIdentifierSchema,
  otherCapabilityId: EngineIdentifierSchema,
  code: z.literal("CAPABILITY_CONFLICT"),
}).refine(({ capabilityId, otherCapabilityId }) => capabilityId < otherCapabilityId).readonly();

export type MissingCompatibilityEntry = z.infer<typeof MissingEntrySchema>;
export type CompatibilityConflict = z.infer<typeof ConflictEntrySchema>;
export function missingEntryKey(entry: MissingCompatibilityEntry): string {
  return [
    entry.scope === "capability" ? entry.capabilityId : "",
    entry.code,
    "target" in entry ? entry.target : "",
  ].join("\0");
}
export function conflictEntryKey(entry: CompatibilityConflict): string {
  return [entry.capabilityId, entry.code, entry.otherCapabilityId].join("\0");
}

export const CompatibilityReportSchema = z.strictObject({
  domainId: EngineIdentifierSchema,
  revision: DomainRevisionSchema,
  compatible: z.boolean(),
  admitted: IdentifierSetSchema.readonly(),
  missing: z.array(MissingEntrySchema).refine((rows) => areStrictlyOrdered(rows, missingEntryKey)).readonly(),
  conflicting: z.array(ConflictEntrySchema).refine((rows) => areStrictlyOrdered(rows, conflictEntryKey)).readonly(),
  unnecessary: z.array(EngineIdentifierSchema).max(128)
    .refine((ids) => areStrictlyOrdered(ids, (id) => id)).readonly(),
}).refine((report) => {
  const blocked = new Set(report.missing.flatMap((entry) => entry.scope === "capability" ? [entry.capabilityId] : []));
  for (const conflict of report.conflicting) {
    blocked.add(conflict.capabilityId);
    blocked.add(conflict.otherCapabilityId);
  }
  const admitted = new Set(report.admitted);
  return report.compatible === (report.missing.length === 0 && report.conflicting.length === 0)
    && report.admitted.every((id) => !blocked.has(id))
    && report.unnecessary.every((id) => !blocked.has(id) && !admitted.has(id));
}).readonly();

export type CompatibilityHost = z.infer<typeof CompatibilityHostSchema>;
export type CompatibilityReport = z.infer<typeof CompatibilityReportSchema>;
