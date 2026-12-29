import { describe, expect, it } from "vitest";
import { analyzeDomainCompatibility } from "../../server/src/application/analyze-domain-compatibility.js";
import { CapabilityCatalog } from "../../server/src/application/capability-catalog.js";
import { CompatibilityReportSchema } from "../../server/src/domain/compatibility-contracts.js";

const descriptor = (id: string) => ({
  schemaVersion: "capability-descriptor-1.0", id, version: "1.0.0",
  requiredPorts: ["model"], providedContracts: ["result"],
  configSchemaRef: { id: "config", version: "1.0.0" },
  risk: { level: "low", permissions: ["read"] },
});
const binding = (id: string) => ({
  id, version: "1.0.0", ports: ["model"], contracts: ["result"], adapterKinds: ["local"],
});
const definition = {
  id: "check", revision: "a".repeat(64), requiredCapabilities: ["check"],
  toolBindings: [{ capabilityId: "check", adapterKind: "local" }],
  policies: { allowedPermissions: ["read"], budget: { timeoutMs: 2000, maxModelCalls: 1, maxToolCalls: 1 } },
};
const support = {
  bindings: [binding("check")], permissions: ["read"], budget: definition.policies.budget, conflicts: [],
};

describe("Capability catalog and compatibility", () => {
  it("looks up immutable metadata in stable order, independent of input order", () => {
    const input = descriptor("check");
    const catalog = new CapabilityCatalog([descriptor("unused"), input], support);
    input.requiredPorts.push("runtime-edit");
    expect(catalog.descriptors().map(({ id }) => id)).toEqual(["check", "unused"]);
    expect(catalog.get("check")?.requiredPorts).toEqual(["model"]);
    expect(Object.isFrozen(catalog.get("check")?.risk.permissions)).toBe(true);
    expect(Object.isFrozen(catalog.descriptors())).toBe(true);
    expect(catalog.get("absent")).toBeUndefined();
  });

  it("rejects ambiguous descriptors and host bindings", () => {
    expect(() => new CapabilityCatalog([descriptor("check"), { ...descriptor("check"), version: "2.0.0" }], support)).toThrow();
    expect(() => new CapabilityCatalog([{ ...descriptor("check"), schemaVersion: "capability-descriptor-2.0" }], support)).toThrow();
    expect(() => new CapabilityCatalog([], { ...support, bindings: [binding("check"), binding("check")] })).toThrow();
    expect(() => new CapabilityCatalog([], { ...support, budget: { ...support.budget, maxToolCalls: -1 } })).toThrow();
  });

  it("admits supported requirements and reports extra descriptors as unnecessary", () => {
    const report = analyzeDomainCompatibility(definition, new CapabilityCatalog([descriptor("unused"), descriptor("check")], support));
    expect(report).toMatchObject({ compatible: true, admitted: ["check"], missing: [], conflicting: [], unnecessary: ["unused"] });
    expect(CompatibilityReportSchema.safeParse({ ...report, compatible: false }).success).toBe(false);
    expect(Object.isFrozen(report)).toBe(true);
    expect(Object.isFrozen(report.admitted)).toBe(true);
  });

  it("fails closed for missing capabilities, bindings, contracts, adapter kinds, permissions and budget", () => {
    const catalog = new CapabilityCatalog([descriptor("check"), descriptor("no-binding"), descriptor("wrong-version")], {
      ...support,
      bindings: [{ ...binding("check"), ports: [], contracts: [], adapterKinds: [] },
        { ...binding("wrong-version"), version: "2.0.0" }],
      permissions: [],
      budget: { timeoutMs: 1000, maxModelCalls: 0, maxToolCalls: 0 },
    });
    const result = analyzeDomainCompatibility({
      ...definition, requiredCapabilities: ["absent", "check", "no-binding", "wrong-version"],
    }, catalog);
    expect(result.compatible).toBe(false);
    expect(result.admitted).toEqual([]);
    expect(result.missing.map(({ code }) => code).sort()).toEqual([
      "ADAPTER_KIND_UNAVAILABLE", "BINDING_UNAVAILABLE", "BINDING_VERSION_MISMATCH",
      "BUDGET_EXCEEDED", "BUDGET_EXCEEDED", "BUDGET_EXCEEDED", "CAPABILITY_UNAVAILABLE",
      "CONTRACT_UNAVAILABLE", "PERMISSION_UNAVAILABLE", "PERMISSION_UNAVAILABLE",
      "PERMISSION_UNAVAILABLE", "PERMISSION_UNAVAILABLE", "PORT_UNAVAILABLE",
    ]);
    expect(result.missing.some((entry) => !Object.isFrozen(entry))).toBe(false);
  });

  it("requires domain permission even if the host offers it", () => {
    const result = analyzeDomainCompatibility({ ...definition, policies: { ...definition.policies, allowedPermissions: [] } },
      new CapabilityCatalog([descriptor("check")], support));
    expect(result.missing).toEqual([{ scope: "capability", capabilityId: "check", code: "PERMISSION_NOT_DECLARED", target: "read" }]);
    expect(result.compatible).toBe(false);
  });

  it("reports each declared conflict once and excludes both participants regardless of catalog order", () => {
    const other = descriptor("other");
    const check = descriptor("check");
    const input = { ...definition, requiredCapabilities: ["check", "other"] };
    const host = { ...support, bindings: [binding("other"), binding("check")], conflicts: [{ left: "check", right: "other" }] };
    const report = analyzeDomainCompatibility(input, new CapabilityCatalog([other, check], host));
    expect(report).toMatchObject({
      compatible: false, admitted: [], missing: [],
      conflicting: [{ capabilityId: "check", otherCapabilityId: "other", code: "CAPABILITY_CONFLICT" }],
    });
    expect(analyzeDomainCompatibility(input, new CapabilityCatalog([check, other], { ...host, bindings: [...host.bindings].reverse() }))).toEqual(report);
  });
});
