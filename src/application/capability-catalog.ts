import { CapabilityDescriptorSchema, type CapabilityDescriptor } from "../domain/capability-contracts.js";
import { CompatibilityHostSchema, type CompatibilityHost } from "../domain/compatibility-contracts.js";

function immutableDescriptor(raw: unknown) {
  const descriptor: CapabilityDescriptor = CapabilityDescriptorSchema.parse(raw);
  return Object.freeze({
    ...descriptor,
    requiredPorts: Object.freeze(descriptor.requiredPorts),
    providedContracts: Object.freeze(descriptor.providedContracts),
    configSchemaRef: Object.freeze(descriptor.configSchemaRef),
    risk: Object.freeze({ ...descriptor.risk, permissions: Object.freeze(descriptor.risk.permissions) }),
  });
}

type CatalogDescriptor = ReturnType<typeof immutableDescriptor>;

export class CapabilityCatalog {
  readonly #byId = new Map<string, CatalogDescriptor>();
  readonly #descriptors: readonly CatalogDescriptor[];
  readonly #bindings: ReadonlyMap<string, CompatibilityHost["bindings"][number]>;
  readonly host: CompatibilityHost;

  constructor(descriptors: readonly unknown[], hostSupport: unknown) {
    if (descriptors.length > 128) throw new Error("Too many capability descriptors.");
    this.host = CompatibilityHostSchema.parse(hostSupport);
    this.#bindings = new Map(this.host.bindings.map((binding) => [binding.id, binding]));
    for (const input of descriptors) {
      const descriptor = immutableDescriptor(input);
      if (this.#byId.has(descriptor.id)) throw new Error("Duplicate capability ID.");
      this.#byId.set(descriptor.id, descriptor);
    }
    this.#descriptors = Object.freeze([...this.#byId.keys()].sort().map((id) => this.#byId.get(id)!));
    Object.freeze(this);
  }

  get(id: string): CatalogDescriptor | undefined {
    return this.#byId.get(id);
  }

  binding(id: string): CompatibilityHost["bindings"][number] | undefined {
    return this.#bindings.get(id);
  }

  descriptors(): readonly CatalogDescriptor[] {
    return this.#descriptors;
  }
}
