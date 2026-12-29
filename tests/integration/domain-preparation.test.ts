import { describe, expect, it, vi } from "vitest";
import { Sha256ContentIdentity } from "../../server/src/adapters/outbound/sha256-content-identity.js";
import { CapabilityCatalog } from "../../server/src/application/capability-catalog.js";
import { createUniversalEngine } from "../../server/src/application/universal-engine.js";

const domain = {
  schemaVersion: "domain-definition-1.0",
  id: "checklist",
  purpose: "Check a supplied checklist",
  inputs: [{ id: "checklist", kind: "text", required: true }],
  requiredCapabilities: ["check-items"],
  toolBindings: [{ toolName: "check_items", adapterKind: "local", capabilityId: "check-items" }],
  policies: {
    allowedPermissions: [],
    budget: { timeoutMs: 1000, maxModelCalls: 0, maxToolCalls: 1 },
  },
  evaluationBindings: [],
  uiTerminology: { inputLabel: "Checklist", resultLabel: "Findings" },
};
const descriptor = {
  schemaVersion: "capability-descriptor-1.0",
  id: "check-items", version: "1.0.0", requiredPorts: [], providedContracts: ["check-result"],
  configSchemaRef: { id: "check-config", version: "1.0.0" },
  risk: { level: "low", permissions: [] },
};
const host = {
  bindings: [{ id: "check-items", version: "1.0.0", ports: [], contracts: ["check-result"], adapterKinds: ["local"] }],
  budget: domain.policies.budget, permissions: [], conflicts: [],
};

describe("Universal engine preparation", () => {
  it("returns one frozen, revision-bound result using only identity and approved host metadata", () => {
    const engine = createUniversalEngine({
      identity: new Sha256ContentIdentity(),
      capabilities: new CapabilityCatalog([descriptor], host),
    });
    expect(Object.keys(engine)).toEqual(["prepare"]);
    const result = engine.prepare(domain);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("Expected validated domain");
    expect(result.compatibility).toMatchObject({
      domainId: result.definition.id,
      revision: result.definition.revision,
      compatible: true,
      admitted: ["check-items"],
    });
    expect(engine.prepare(result.definition)).toEqual(result);
    expect(Object.isFrozen(result)).toBe(true);
  });

  it("keeps an unsupported definition reviewable without treating it as compatible", () => {
    const engine = createUniversalEngine({
      identity: new Sha256ContentIdentity(),
      capabilities: new CapabilityCatalog([descriptor], { ...host, bindings: [] }),
    });
    const result = engine.prepare(domain);
    expect(result).toMatchObject({
      ok: true,
      compatibility: {
        compatible: false, admitted: [],
        missing: [{ capabilityId: "check-items", code: "BINDING_UNAVAILABLE" }],
      },
    });
    expect(engine.prepare(domain)).toEqual(result);
  });

  it("rejects invalid input and stale revisions before looking up capabilities", () => {
    const capabilities = new CapabilityCatalog([descriptor], host);
    const lookup = vi.spyOn(CapabilityCatalog.prototype, "get");
    try {
      const engine = createUniversalEngine({ identity: new Sha256ContentIdentity(), capabilities });
      expect(engine.prepare({ ...domain, iteration: 1 })).toEqual({ ok: false, code: "INVALID_DEFINITION" });
      expect(engine.prepare({ ...domain, revision: "f".repeat(64) })).toEqual({ ok: false, code: "REVISION_MISMATCH" });
      expect(lookup).not.toHaveBeenCalled();
    } finally {
      lookup.mockRestore();
    }
  });
});
