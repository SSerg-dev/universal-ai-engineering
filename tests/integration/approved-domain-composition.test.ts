import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { runCli } from "../../server/src/adapters/inbound/cli.js";
import { Sha256ContentIdentity } from "../../server/src/adapters/outbound/sha256-content-identity.js";
import { CapabilityCatalog } from "../../server/src/application/capability-catalog.js";
import { createApprovedDomainRuntime, describeApprovedDomainProfile } from "../../server/src/composition/create-approved-domain-runtime.js";
import { describeInternalDocsDomain } from "../../server/src/composition/internal-docs-domain.js";
import { startServer } from "../../server/src/composition/server.js";
import { createTestDomainSigner, testDomainSigner } from "../fixtures/domain-approval.js";

const approvalFor = testDomainSigner.sign;

function fixture() {
  const budget = { timeoutMs: 1000, maxModelCalls: 2, maxToolCalls: 1 };
  const binding = { capabilityId: "inspect-item", adapterKind: "fixture", toolName: "inspect_item" };
  const second = { ...binding, toolName: "read_item" };
  const definition = {
    schemaVersion: "domain-definition-1.0", id: "tracker", purpose: "Check a submitted item",
    inputs: [{ id: "question", kind: "text", required: true }],
    requiredCapabilities: [binding.capabilityId], toolBindings: [binding, second],
    policies: { allowedPermissions: [], budget }, evaluationBindings: [],
    uiTerminology: { inputLabel: "Question", resultLabel: "Result" },
  };
  const identity = new Sha256ContentIdentity();
  const descriptor = {
    schemaVersion: "capability-descriptor-1.0", id: binding.capabilityId, version: "1.0.0",
    requiredPorts: [], providedContracts: [],
    configSchemaRef: { id: "inspect-item-config", version: "1.0.0" },
    risk: { level: "low", permissions: [] },
  };
  const hostBinding = { id: binding.capabilityId, version: "1.0.0", ports: [], contracts: [], adapterKinds: [binding.adapterKind] };
  const catalog = (bindings: typeof hostBinding[], descriptorVersion = "1.0.0", permissionCeiling: string[] = []) => new CapabilityCatalog([{ ...descriptor, configSchemaRef: { ...descriptor.configSchemaRef, version: descriptorVersion } }], {
    bindings, budget, permissions: permissionCeiling, conflicts: [],
  });
  const create = vi.fn(() => ({ descriptor: { name: binding.toolName, description: "Inspect one item" }, execute: vi.fn() }));
  const createSecond = vi.fn(() => ({ descriptor: { name: second.toolName, description: "Read one item" }, execute: vi.fn() }));
  const unused = vi.fn(() => { throw new Error("Unselected factory was called"); });
  const createCore = vi.fn(() => ({
    clock: { now: vi.fn() }, ids: { next: vi.fn() },
    journal: { append: vi.fn() }, model: { request: vi.fn() },
  }));
  const profile = {
    definition, identity, selectedId: definition.id, capabilities: catalog([hostBinding]),
    coreProfile: { id: "fixture-core", version: "1.0.0" },
    factories: [
      { ...binding, adapterVersion: "1.0.0", create },
      { ...second, adapterVersion: "1.0.0", create: createSecond },
      { ...second, toolName: "unused", adapterVersion: "1.0.0", create: unused },
    ],
  };
  const reviewed = describeApprovedDomainProfile(profile);
  return {
    catalog, hostBinding, create, createSecond, unused, createCore, reviewed,
    options: {
      ...profile, createCore, approvalPublicKey: testDomainSigner.publicKey,
      approval: approvalFor(definition.id, reviewed.definition.revision, reviewed.manifestRevision),
    },
  };
}

describe("approved domain composition", () => {
  it("rejects missing, malformed, mismatched, forged, v1 and stale approvals before constructing any adapter", async () => {
    const { options, create, createCore } = fixture();
    for (const approval of [
      undefined, { ...options.approval, active: true },
      { schemaVersion: "domain-approval-1.0", domainId: "tracker", revision: options.approval.revision, approvedBy: "test-operator" },
      approvalFor("other", options.approval.revision, options.approval.manifestRevision),
      approvalFor("tracker", "a".repeat(64), options.approval.manifestRevision),
      { ...options.approval, approvedBy: "forged-operator" },
      createTestDomainSigner().sign("tracker", options.approval.revision, options.approval.manifestRevision),
    ]) {
      await expect(createApprovedDomainRuntime({ ...options, approval })).rejects.toMatchObject({ code: "DOMAIN_NOT_APPROVED" });
    }
    await expect(createApprovedDomainRuntime({
      ...options, definition: { ...options.definition, purpose: "Changed after approval" },
    })).rejects.toMatchObject({ code: "DOMAIN_NOT_APPROVED" });
    expect(create).not.toHaveBeenCalled();
    expect(createCore).not.toHaveBeenCalled();
  });

  it("rejects incompatible support and preflights the entire factory list before constructing any tool", async () => {
    const { options, create, createCore, catalog } = fixture();
    await expect(createApprovedDomainRuntime({ ...options, capabilities: catalog([]) }))
      .rejects.toMatchObject({ code: "DOMAIN_INCOMPATIBLE" });
    await expect(createApprovedDomainRuntime({ ...options, factories: options.factories.slice(0, 1) }))
      .rejects.toMatchObject({ code: "DOMAIN_BINDING_UNAVAILABLE" });
    await expect(createApprovedDomainRuntime({ ...options, factories: [...options.factories, options.factories[1]!] }))
      .rejects.toMatchObject({ code: "DOMAIN_BINDING_UNAVAILABLE" });
    expect(create).not.toHaveBeenCalled();
    expect(createCore).not.toHaveBeenCalled();
  });

  it("instantiates only declared factories and rejects a mismatched tool name", async () => {
    const { options, create, createSecond, createCore, unused } = fixture();
    const runtime = await createApprovedDomainRuntime(options);
    expect(runtime.domain).toEqual({ id: "tracker", revision: options.approval.revision, manifestRevision: options.approval.manifestRevision });
    expect(create).toHaveBeenCalledOnce();
    expect(createSecond).toHaveBeenCalledOnce();
    expect(createCore).toHaveBeenCalledOnce();
    expect(unused).not.toHaveBeenCalled();
    const swapped = { ...options.factories[0]!, create: createSecond };
    await expect(createApprovedDomainRuntime({ ...options, factories: [swapped, ...options.factories.slice(1)] }))
      .rejects.toMatchObject({ code: "DOMAIN_BINDING_INVALID" });
    expect(createCore).toHaveBeenCalledOnce();
  });

  it("reviews without effects and binds exact selected adapter, descriptor/config, core and host versions", async () => {
    const { options, reviewed, catalog, hostBinding, create, createSecond, createCore, unused } = fixture();
    expect(describeApprovedDomainProfile({ ...options, factories: [...options.factories].reverse() }).manifestRevision).toBe(reviewed.manifestRevision);
    const changedUnused = options.factories.map((factory) => factory.toolName === "unused" ? { ...factory, adapterVersion: "2.0.0" } : factory);
    expect(describeApprovedDomainProfile({ ...options, factories: changedUnused }).manifestRevision).toBe(reviewed.manifestRevision);
    expect(reviewed.manifest.adapters.map(({ toolName }) => toolName)).toEqual(["inspect_item", "read_item"]);
    expect(reviewed).not.toHaveProperty("approval");
    for (const changed of [
      { ...options, factories: [{ ...options.factories[0]!, adapterVersion: "2.0.0" }, ...options.factories.slice(1)] },
      { ...options, coreProfile: { ...options.coreProfile, version: "2.0.0" } },
      { ...options, capabilities: catalog([hostBinding], "2.0.0") },
      { ...options, capabilities: catalog([hostBinding], "1.0.0", ["read"]) },
    ]) {
      const newReview = describeApprovedDomainProfile(changed);
      expect(newReview.definition.revision).toBe(reviewed.definition.revision);
      expect(newReview.manifestRevision).not.toBe(reviewed.manifestRevision);
      await expect(createApprovedDomainRuntime(changed)).rejects.toMatchObject({ code: "DOMAIN_NOT_APPROVED" });
      await expect(createApprovedDomainRuntime({ ...changed, approval: { ...options.approval, manifestRevision: newReview.manifestRevision } }))
        .rejects.toMatchObject({ code: "DOMAIN_NOT_APPROVED" });
    }
    await expect(createApprovedDomainRuntime({ ...options, approvalPublicKey: undefined })).rejects.toMatchObject({ code: "DOMAIN_NOT_APPROVED" });
    expect(create).not.toHaveBeenCalled();
    expect(createSecond).not.toHaveBeenCalled();
    expect(createCore).not.toHaveBeenCalled();
    expect(unused).not.toHaveBeenCalled();
  });

  it("accepts a newly signed record for a changed host manifest, not the old approval", async () => {
    const { options, create } = fixture();
    const changed = { ...options, coreProfile: { ...options.coreProfile, version: "2.0.0" } };
    const updated = describeApprovedDomainProfile(changed);
    const approval = approvalFor(updated.definition.id, updated.definition.revision, updated.manifestRevision);
    const runtime = await createApprovedDomainRuntime({ ...changed, approval });
    expect(runtime.domain.manifestRevision).toBe(updated.manifestRevision);
    expect(create).toHaveBeenCalledOnce();
  });

  it("requires a declared matching suite and invalidates approval when any fixture changes", async () => {
    const { options, create, createCore } = fixture();
    const binding = { id: "check-gate", capabilityId: "inspect-item" };
    const declaration = { ...options, definition: { ...options.definition, evaluationBindings: [binding] } };
    const suite = { ...binding, cases: [{
      id: "baseline", question: "Check an item", answer: "Accepted", usage: { modelCalls: 2, toolCalls: 1 },
    }] };
    const profile = { ...declaration, evaluationSuite: suite };
    expect(() => describeApprovedDomainProfile(declaration)).toThrow();
    expect(() => describeApprovedDomainProfile({ ...options, evaluationSuite: suite })).toThrow();
    expect(() => describeApprovedDomainProfile({ ...profile, evaluationSuite: { ...suite, id: "unknown" } })).toThrow();

    const before = describeApprovedDomainProfile(profile);
    const approval = approvalFor("tracker", before.definition.revision, before.manifestRevision);
    await expect(createApprovedDomainRuntime({ ...profile, approval })).rejects.toMatchObject({ code: "DOMAIN_BINDING_UNAVAILABLE" });
    const changed = { ...profile, evaluationSuite: { ...suite, cases: [{ ...suite.cases[0]!, answer: "Changed" }] } };
    const after = describeApprovedDomainProfile(changed);
    expect(after.definition.revision).toBe(before.definition.revision);
    expect(after.manifest.evaluation?.revision).not.toBe(before.manifest.evaluation?.revision);
    expect(after.manifestRevision).not.toBe(before.manifestRevision);
    const publish = vi.fn();
    await expect(createApprovedDomainRuntime({
      ...changed, approval, evaluationOutput: { nextId: vi.fn(), publish },
    })).rejects.toMatchObject({ code: "DOMAIN_NOT_APPROVED" });
    expect(create).not.toHaveBeenCalled();
    expect(createCore).not.toHaveBeenCalled();
    expect(publish).not.toHaveBeenCalled();
  });

  it("runs the same approved offline domain through CLI and HTTP and records both revisions in journals", async () => {
    const described = describeInternalDocsDomain();
    const { id, revision } = described.definition;
    const manifestRevision = described.manifestRevision;
    const approval = approvalFor(id, revision, manifestRevision);
    const fixtureRoot = fileURLToPath(new URL("../../fixtures/docs", import.meta.url));
    const journalRoot = await mkdtemp(join(tmpdir(), "uaos-approved-"));
    const stdout = { write: vi.fn() };
    const question = "execution journal";
    try {
      vi.stubEnv("UAOS_DOMAIN_ID", id);
      vi.stubEnv("UAOS_DOMAIN_APPROVAL", JSON.stringify(approval));
      vi.stubEnv("UAOS_DOMAIN_APPROVAL_PUBLIC_KEY", testDomainSigner.publicKey);
      vi.stubEnv("UAOS_ITERATION", undefined);
      vi.stubEnv("UAOS_FIXTURE_ROOT", fixtureRoot);
      vi.stubEnv("UAOS_JOURNAL_ROOT", journalRoot);
      expect(await runCli({ argv: ["ask", question], stdout })).toBe(0);
      const terminal = stdout.write.mock.calls.map(([value]) => String(value)).join("");
      expect(terminal).toContain("Domain: " + id + "@" + revision);
      expect(terminal).toContain("Manifest revision: " + manifestRevision);
      vi.stubEnv("UAOS_ITERATION", "2");
      await expect(runCli({ argv: ["ask", question], stdout })).rejects.toMatchObject({ code: "DOMAIN_SELECTION_INVALID" });
      await expect(startServer({ domainId: id, domainApproval: approval, domainApprovalPublicKey: testDomainSigner.publicKey, iteration: 2, port: 0 }))
        .rejects.toMatchObject({ code: "DOMAIN_SELECTION_INVALID" });
      const app = await startServer({ domainId: id, domainApproval: approval, domainApprovalPublicKey: testDomainSigner.publicKey, fixtureRoot, journalRoot, port: 0 });
      try {
        const response = await app.inject({ method: "POST", url: "/api/v1/agent-runs", payload: { question } });
        expect(response.statusCode).toBe(200);
        expect(response.headers["x-uaos-domain-id"]).toBe(id);
        expect(response.headers["x-uaos-domain-revision"]).toBe(revision);
        expect(response.headers["x-uaos-manifest-revision"]).toBe(manifestRevision);
        const result = response.json();
        expect(terminal).toContain("Answer: " + result.answer);
        expect(result.usage).toEqual({ modelCalls: 2, toolCalls: 1 });
        expect(result.sources.length).toBeGreaterThan(0);
        const cliRun = /Run ID: ([^\n]+)/u.exec(terminal)?.[1];
        expect(cliRun).toBeDefined();
        for (const runId of [result.runId, cliRun]) {
          const journal = await readFile(join(journalRoot, "domains", id, revision, manifestRevision, runId + ".jsonl"), "utf8");
          expect(journal).toContain('"eventType":"run.succeeded"');
        }
        const rejected = await app.inject({ method: "POST", url: "/api/v1/agent-runs", payload: { question, approval, domainId: id, approvalPublicKey: testDomainSigner.publicKey } });
        expect(rejected.json()).toMatchObject({ ok: false, error: { code: "INVALID_REQUEST" } });
      } finally {
        await app.close();
      }
    } finally {
      vi.unstubAllEnvs();
      await rm(journalRoot, { recursive: true, force: true });
    }
  });
});
