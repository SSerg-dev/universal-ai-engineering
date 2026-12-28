import { z } from "zod";
import { areStrictlyOrdered, EngineIdentifierSchema, IdentifierSetSchema } from "./capability-contracts.js";
import { ToolNameSchema } from "./tool-contracts.js";

const text = (limit: number) => z.string().max(limit).refine((value) => /\S/u.test(value) && value.isWellFormed());
const callBudget = z.number().int().min(0).max(32).refine((value) => !Object.is(value, -0));
export const DomainRevisionSchema = z.string().length(64).regex(/^[0-9a-f]+$/u);

const bodyFields = {
  schemaVersion: z.literal("domain-definition-1.0"),
  id: EngineIdentifierSchema,
  purpose: text(512),
  inputs: z.array(z.strictObject({
    id: EngineIdentifierSchema,
    kind: z.enum(["text", "integer", "boolean"]),
    required: z.boolean(),
  })).min(1).max(32).refine((items) => areStrictlyOrdered(items, (item) => item.id)),
  requiredCapabilities: IdentifierSetSchema,
  toolBindings: z.array(z.strictObject({
    toolName: ToolNameSchema,
    capabilityId: EngineIdentifierSchema,
    adapterKind: EngineIdentifierSchema,
  })).max(32).refine((items) => areStrictlyOrdered(items, (item) => item.toolName)),
  policies: z.strictObject({
    allowedPermissions: IdentifierSetSchema,
    budget: z.strictObject({
      timeoutMs: z.number().int().min(1).max(120_000),
      maxModelCalls: callBudget,
      maxToolCalls: callBudget,
    }),
  }),
  evaluationBindings: z.array(z.strictObject({
    id: EngineIdentifierSchema,
    capabilityId: EngineIdentifierSchema,
  })).max(32).refine((items) => areStrictlyOrdered(items, (item) => item.id)),
  uiTerminology: z.strictObject({ inputLabel: text(80), resultLabel: text(80) }),
};

function hasConsistentBindings(body: z.infer<z.ZodObject<typeof bodyFields>>): boolean {
  const required = new Set(body.requiredCapabilities);
  return (body.toolBindings.length === 0 || body.policies.budget.maxToolCalls > 0)
    && body.toolBindings.every(({ capabilityId }) => required.has(capabilityId))
    && body.evaluationBindings.every(({ capabilityId }) => required.has(capabilityId));
}

export const DomainDefinitionBodySchema = z.strictObject(bodyFields).refine(hasConsistentBindings);
export const DomainDefinitionSchema = z.strictObject({ ...bodyFields, revision: DomainRevisionSchema })
  .refine(hasConsistentBindings);

export type DomainDefinitionBody = z.infer<typeof DomainDefinitionBodySchema>;
export type DomainDefinition = z.infer<typeof DomainDefinitionSchema>;
