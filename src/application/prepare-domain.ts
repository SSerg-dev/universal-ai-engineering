import {
  DomainDefinitionBodySchema,
  DomainDefinitionSchema,
  DomainRevisionSchema,
  type DomainDefinition,
  type DomainDefinitionBody,
} from "../domain/domain-definition-contracts.js";
import type { ContentIdentityPort } from "./ports/content-identity-port.js";

type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };
export type DeepReadonly<T> = { readonly [K in keyof T]: DeepReadonly<T[K]> };
type PreparationCode = "INVALID_DEFINITION" | "REVISION_MISMATCH" | "IDENTITY_FAILURE";

export type PrepareDomainResult =
  | { readonly ok: true; readonly definition: DeepReadonly<DomainDefinition> }
  | { readonly ok: false; readonly code: PreparationCode };

// Inspect data descriptors before Zod reads any values from caller objects.
function snapshot(value: unknown, depth = 0, budget = { remaining: 1_024 }): JsonValue {
  budget.remaining -= 1;
  if (depth > 8 || budget.remaining < 0) throw new TypeError("Domain data is too complex");
  if (value === null || typeof value === "boolean") return value;
  if (typeof value === "string" && value.length <= 512 && value.isWellFormed()) return value;
  if (typeof value === "number" && Number.isFinite(value) && !Object.is(value, -0)) return value;
  if (typeof value !== "object") throw new TypeError("Invalid domain data");

  const keys = Reflect.ownKeys(value);
  const copyMember = (key: string): JsonValue => {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor?.enumerable || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError("Invalid domain member");
    }
    return snapshot(descriptor.value, depth + 1, budget);
  };

  if (Array.isArray(value)) {
    const length = Object.getOwnPropertyDescriptor(value, "length")?.value as number;
    if (Object.getPrototypeOf(value) !== Array.prototype || !Number.isInteger(length)
      || length > 32 || keys.length !== length + 1) {
      throw new TypeError("Invalid domain list");
    }
    return Array.from({ length }, (_, index) => copyMember(String(index)));
  }

  const prototype: unknown = Object.getPrototypeOf(value);
  if ((prototype !== Object.prototype && prototype !== null) || keys.length > 32) {
    throw new TypeError("Invalid domain object");
  }
  return Object.fromEntries(keys.map((key) => {
    if (typeof key !== "string" || key === "__proto__") throw new TypeError("Invalid domain key");
    return [key, copyMember(key)];
  }));
}

function canonicalJson(value: JsonValue): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  const members = Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  return `{${members.map(([key, member]) => `${JSON.stringify(key)}:${canonicalJson(member)}`).join(",")}}`;
}

export function deepFreeze<T>(value: T): DeepReadonly<T> {
  if (value !== null && typeof value === "object") {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

export function createPrepareDomain({ identity }: { readonly identity: ContentIdentityPort }) {
  return (input: unknown): PrepareDomainResult => {
    let body: DomainDefinitionBody;
    let suppliedRevision: string | undefined;
    try {
      const data = snapshot(input);
      if (data !== null && typeof data === "object" && Object.hasOwn(data, "revision")) {
        const { revision, ...parsedBody } = DomainDefinitionSchema.parse(data);
        body = parsedBody;
        suppliedRevision = revision;
      } else {
        body = DomainDefinitionBodySchema.parse(data);
      }
    } catch {
      return { ok: false, code: "INVALID_DEFINITION" };
    }

    let revision: string;
    try {
      revision = DomainRevisionSchema.parse(identity.digest(canonicalJson(body)));
    } catch {
      return { ok: false, code: "IDENTITY_FAILURE" };
    }
    if (suppliedRevision !== undefined && suppliedRevision !== revision) {
      return { ok: false, code: "REVISION_MISMATCH" };
    }
    return { ok: true, definition: deepFreeze({ ...body, revision }) };
  };
}
