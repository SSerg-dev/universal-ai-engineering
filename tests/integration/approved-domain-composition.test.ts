import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { runCli } from "../../src/adapters/inbound/cli.js";
import { Sha256ContentIdentity } from "../../src/adapters/outbound/sha256-content-identity.js";
import { CapabilityCatalog } from "../../src/application/capability-catalog.js";
import { createPrepareDomain } from "../../src/application/prepare-domain.js";
import { createApprovedDomainRuntime } from "../../src/composition/create-approved-domain-runtime.js";
import { describeInternalDocsDomain } from "../../src/composition/internal-docs-domain.js";
import { startServer } from "../../src/composition/server.js";

function approvalFor(domainId: string, revision: string) {
  return { schemaVersion: "domain-approval-1.0", domainId, revision, approvedBy: "test-operator" };
}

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
  const sealed = createPrepareDomain({ identity })(definition);
  if (!sealed.ok) throw new Error("Invalid test fixture");
  const descriptor = {
    schemaVersion: "capability-descriptor-1.0", id: binding.capabilityId, version: "1.0.0",
    requiredPorts: [], providedContracts: [],
    configSchemaRef: { id: "inspect-item-config", version: "1.0.0" },
    risk: { level: "low", permissions: [] },
  };
  const hostBinding = { id: binding.capabilityId, version: "1.0.0", ports: [], contracts: [], adapterKinds: [binding.adapterKind] };
  const catalog = (bindings: typeof hostBinding[]) => new CapabilityCatalog([descriptor], {
    bindings, budget, permissions: [], conflicts: [],
  });
  const create = vi.fn(() => ({ descriptor: { name: binding.toolName, description: "Inspect one item" }, execute: vi.fn() }));
  const createSecond = vi.fn(() => ({ descriptor: { name: second.toolName, description: "Read one item" }, execute: vi.fn() }));
  const unused = vi.fn(() => { throw new Error("Unselected factory was called"); });
  const createCore = vi.fn(() => ({
    clock: { now: vi.fn() }, ids: { next: vi.fn() },
    journal: { append: vi.fn() }, model: { request: vi.fn() },
  }));
  return {
    catalog, create, createSecond, unused, createCore,
    options: {
      definition, identity, selectedId: definition.id, approval: approvalFor(definition.id, sealed.definition.revision),
      capabilities: catalog([hostBinding]), createCore,
      factories: [{ ...binding, create }, { ...second, create: createSecond }, { ...second, toolName: "unused", create: unused }],
    },
  };
}

describe("approved domain composition", () => {
  it("rejects missing, malformed, mismatched and stale approval before constructing any adapter", async () => {
    const { options, create, createCore } = fixture();
    for (const approval of [undefined, { ...options.approval, active: true }, approvalFor("other", options.approval.revision),
      approvalFor("tracker", "a".repeat(64))]) {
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
    expect(runtime.domain).toEqual({ id: "tracker", revision: options.approval.revision });
    expect(create).toHaveBeenCalledOnce();
    expect(createSecond).toHaveBeenCalledOnce();
    expect(createCore).toHaveBeenCalledOnce();
    expect(unused).not.toHaveBeenCalled();
    const swapped = { ...options.factories[0]!, create: createSecond };
    await expect(createApprovedDomainRuntime({ ...options, factories: [swapped, ...options.factories.slice(1)] }))
      .rejects.toMatchObject({ code: "DOMAIN_BINDING_INVALID" });
    expect(createCore).toHaveBeenCalledOnce();
  });

  it("runs the same approved offline domain through CLI and HTTP and records revision-scoped journals", async () => {
    const described = describeInternalDocsDomain();
    if (!described.ok) throw new Error("Invalid documentation domain");
    const { id, revision } = described.definition;
    const approval = approvalFor(id, revision);
    const fixtureRoot = fileURLToPath(new URL("../../fixtures/docs", import.meta.url));
    const journalRoot = await mkdtemp(join(tmpdir(), "uaos-approved-"));
    const stdout = { write: vi.fn() };
    const question = "execution journal";
    try {
      vi.stubEnv("UAOS_DOMAIN_ID", id);
      vi.stubEnv("UAOS_DOMAIN_APPROVAL", JSON.stringify(approval));
      vi.stubEnv("UAOS_ITERATION", undefined);
      vi.stubEnv("UAOS_FIXTURE_ROOT", fixtureRoot);
      vi.stubEnv("UAOS_JOURNAL_ROOT", journalRoot);
      expect(await runCli({ argv: ["ask", question], stdout })).toBe(0);
      const terminal = stdout.write.mock.calls.map(([value]) => String(value)).join("");
      expect(terminal).toContain(`Domain: ${id}@${revision}`);
      vi.stubEnv("UAOS_ITERATION", "2");
      await expect(runCli({ argv: ["ask", question], stdout })).rejects.toMatchObject({ code: "DOMAIN_SELECTION_INVALID" });
      await expect(startServer({ domainId: id, domainApproval: approval, iteration: 2, port: 0 }))
        .rejects.toMatchObject({ code: "DOMAIN_SELECTION_INVALID" });
      const app = await startServer({ domainId: id, domainApproval: approval, fixtureRoot, journalRoot, port: 0 });
      try {
        const response = await app.inject({ method: "POST", url: "/api/v1/agent-runs", payload: { question } });
        expect(response.statusCode).toBe(200);
        expect(response.headers["x-uaos-domain-id"]).toBe(id);
        expect(response.headers["x-uaos-domain-revision"]).toBe(revision);
        const result = response.json();
        expect(terminal).toContain(`Answer: ${result.answer}`);
        expect(result.usage).toEqual({ modelCalls: 2, toolCalls: 1 });
        expect(result.sources.length).toBeGreaterThan(0);
        const cliRun = /Run ID: ([^\n]+)/u.exec(terminal)?.[1];
        expect(cliRun).toBeDefined();
        for (const runId of [result.runId, cliRun]) {
          const journal = await readFile(join(journalRoot, "domains", id, revision, `${runId}.jsonl`), "utf8");
          expect(journal).toContain('"eventType":"run.succeeded"');
        }
        const rejected = await app.inject({
          method: "POST", url: "/api/v1/agent-runs", payload: { question, approval, domainId: id },
        });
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
