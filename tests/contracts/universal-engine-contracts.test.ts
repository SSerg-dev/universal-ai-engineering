import { describe, expect, it, vi } from "vitest";
import { Sha256ContentIdentity } from "../../server/src/adapters/outbound/sha256-content-identity.js";
import { createPrepareDomain } from "../../server/src/application/prepare-domain.js";
import { CapabilityDescriptorSchema } from "../../server/src/domain/capability-contracts.js";

const body = {
  schemaVersion: "domain-definition-1.0",
  id: "quality-check",
  purpose: "Check a result",
  inputs: [{ id: "question", kind: "text", required: true }],
  requiredCapabilities: ["review"],
  toolBindings: [{ toolName: "check_result", capabilityId: "review", adapterKind: "local" }],
  policies: { allowedPermissions: [], budget: { timeoutMs: 1000, maxModelCalls: 0, maxToolCalls: 1 } },
  evaluationBindings: [{ id: "accuracy", capabilityId: "review" }],
  uiTerminology: { inputLabel: "Question", resultLabel: "Result" },
};

const canonical = '{"evaluationBindings":[{"capabilityId":"review","id":"accuracy"}],"id":"quality-check","inputs":[{"id":"question","kind":"text","required":true}],"policies":{"allowedPermissions":[],"budget":{"maxModelCalls":0,"maxToolCalls":1,"timeoutMs":1000}},"purpose":"Check a result","requiredCapabilities":["review"],"schemaVersion":"domain-definition-1.0","toolBindings":[{"adapterKind":"local","capabilityId":"review","toolName":"check_result"}],"uiTerminology":{"inputLabel":"Question","resultLabel":"Result"}}';

const descriptor = {
  schemaVersion: "capability-descriptor-1.0",
  id: "review",
  version: "1.0.0-rc.1+local",
  requiredPorts: ["model", "output"],
  providedContracts: ["result"],
  configSchemaRef: { id: "review-config", version: "1.0.0" },
  risk: { level: "low", permissions: [] },
};

describe("Universal Engine v1 contracts", () => {
  it("accepts exact descriptor metadata and rejects ambiguous or unsupported data", () => {
    expect(CapabilityDescriptorSchema.parse(descriptor)).toEqual(descriptor);
    for (const candidate of [
      { ...descriptor, id: "Review" },
      { ...descriptor, version: "^1.0.0" },
      { ...descriptor, version: "1.0.0-01" },
      { ...descriptor, schemaVersion: "capability-descriptor-2.0" },
      { ...descriptor, requiredPorts: ["output", "model"] },
      { ...descriptor, requiredPorts: ["model", "model"] },
      { ...descriptor, risk: { ...descriptor.risk, grants: true } },
      { ...descriptor, activate: true },
    ]) {
      expect(CapabilityDescriptorSchema.safeParse(candidate).success).toBe(false);
    }
  });

  it("hashes a fixed canonical payload and verifies sealed definitions regardless of key order", () => {
    const sha = new Sha256ContentIdentity();
    const digest = vi.fn((value: string) => sha.digest(value));
    const prepare = createPrepareDomain({ identity: { digest } });
    const revision = "6cc0bf4ba7488294fd84db6d1e81645b85adc60957cb028ab73e8c9b9fa4e593";
    const first = prepare(body);
    expect(digest).toHaveBeenCalledExactlyOnceWith(canonical);
    expect(first).toEqual({ ok: true, definition: { ...body, revision } });
    const reordered = Object.fromEntries(Object.entries(body).reverse());
    expect(prepare({ revision, ...reordered })).toEqual(first);
    expect(prepare({ ...body, purpose: "Changed", revision })).toEqual({ ok: false, code: "REVISION_MISMATCH" });
  });

  it("returns a deeply frozen copy without freezing caller data", () => {
    const prepare = createPrepareDomain({ identity: { digest: () => "a".repeat(64) } });
    const source = structuredClone(body);
    const result = prepare(source);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("Expected a prepared definition");
    expect(Object.isFrozen(result.definition)).toBe(true);
    expect(Object.isFrozen(result.definition.inputs)).toBe(true);
    expect(Object.isFrozen(result.definition.inputs[0])).toBe(true);
    expect(Object.isFrozen(result.definition.policies.budget)).toBe(true);
    source.inputs[0]!.id = "caller-change";
    expect(result.definition.inputs[0]?.id).toBe("question");
  });

  it("rejects invalid definitions before digesting and never invokes an input getter", () => {
    const digest = vi.fn();
    const prepare = createPrepareDomain({ identity: { digest } });
    const getter = vi.fn(() => body.purpose);
    const withGetter = Object.defineProperty({ ...body }, "purpose", { get: getter, enumerable: true });
    const cyclic: Record<string, unknown> = { ...body };
    cyclic["extra"] = cyclic;
    const repeated = Array.from({ length: 32 }, () => Array(32).fill(true));
    for (const value of [
      null, [], { ...body, id: "a".repeat(65) }, { ...body, purpose: "\ud800" },
      { ...body, schemaVersion: "domain-definition-2.0" },
      { ...body, revision: undefined }, { ...body, revision: "A".repeat(64) },
      { ...body, approved: true }, { ...body, approved: undefined },
      { ...body, requiredCapabilities: [] }, { ...body, requiredCapabilities: ["review", "review"] },
      { ...body, inputs: Array(1) },
      { ...body, policies: { ...body.policies, budget: { timeoutMs: 120001, maxModelCalls: 0, maxToolCalls: 1 } } },
      { ...body, policies: { ...body.policies, budget: { timeoutMs: 1000, maxModelCalls: -0, maxToolCalls: 1 } } },
      { ...body, policies: { ...body.policies, budget: { timeoutMs: 1000, maxModelCalls: 1, maxToolCalls: 0 } } },
      withGetter, cyclic, { ...body, extra: repeated },
    ]) {
      expect(prepare(value)).toEqual({ ok: false, code: "INVALID_DEFINITION" });
    }
    expect(getter).not.toHaveBeenCalled();
    expect(digest).not.toHaveBeenCalled();
  });

  it("normalizes an invalid digest or port exception without exposing details", () => {
    for (const digest of [() => "invalid", () => { throw new Error("private details"); }]) {
      expect(createPrepareDomain({ identity: { digest } })(body)).toEqual({ ok: false, code: "IDENTITY_FAILURE" });
    }
  });
});
