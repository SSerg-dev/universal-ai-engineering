import { z } from "zod";

export const EngineIdentifierSchema = z.string().max(64).regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*(?![\s\S])/u);

export function areStrictlyOrdered<T>(items: readonly T[], key: (item: T) => string): boolean {
  return items.every((item, index) => index === 0 || key(items[index - 1]!) < key(item));
}

export const IdentifierSetSchema = z.array(EngineIdentifierSchema).max(32)
  .refine((items) => areStrictlyOrdered(items, (id) => id));

const exactSemVer = /^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?![\s\S])/u;
const VersionSchema = z.string().max(64).refine((value) => {
  const match = exactSemVer.exec(value);
  return match !== null && !match[4]?.split(".").some((part) => /^0[0-9]+$/u.test(part));
});

export const CapabilityDescriptorSchema = z.strictObject({
  schemaVersion: z.literal("capability-descriptor-1.0"),
  id: EngineIdentifierSchema,
  version: VersionSchema,
  requiredPorts: IdentifierSetSchema,
  providedContracts: IdentifierSetSchema,
  configSchemaRef: z.strictObject({ id: EngineIdentifierSchema, version: VersionSchema }),
  risk: z.strictObject({
    level: z.enum(["low", "moderate", "high"]),
    permissions: IdentifierSetSchema,
  }),
});

export type CapabilityDescriptor = z.infer<typeof CapabilityDescriptorSchema>;
