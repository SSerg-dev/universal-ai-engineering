import { describe, expect, it, vi } from "vitest";
import { runCli } from "../../server/src/adapters/inbound/cli.js";
import { buildHttpApp } from "../../server/src/adapters/inbound/http.js";
import { createOfflineTaskAnalyzer } from "../../server/src/composition/create-offline-task-analyzer.js";
import { activeDomainTag, ActiveDomainResponseSchema, TaskBlueprintResponseSchema } from "../../server/src/domain/workbench-contracts.js";

describe("Task Analyzer transports", () => {
  it("returns identical drafts through CLI and HTTP with execution disabled", async () => {
    const app = buildHttpApp({ taskAnalyzer: await createOfflineTaskAnalyzer() });
    try {
      const runtimeFactory = vi.fn(async () => { throw new Error("Execution runtime must not start"); });
      const cases = [
        { task: "summarize qa results", domain: "qa-report", outcome: "reference-match" },
        { task: "search internal docs", domain: "internal-docs", outcome: "reference-match" },
        { task: "plan an inventory market", domain: "proposed-task", outcome: "unavailable" },
      ];
      for (const { task, domain, outcome } of cases) {
        const stdout = { write: vi.fn() };
        const status = await runCli({ argv: ["analyze", task], stdout, runtimeFactory });
        expect(status).toBe(0);
        const cli = JSON.parse(stdout.write.mock.calls[0]![0] as string);
        const http = await app.inject({ method: "POST", url: "/api/v1/task-blueprints", payload: { task } });
        expect(http.statusCode).toBe(200);
        expect(http.headers["cache-control"]).toBe("no-store");
        expect(http.json()).toEqual(cli);
        const { blueprint } = TaskBlueprintResponseSchema.parse(cli);
        expect(blueprint.status).toBe("draft");
        expect(blueprint.proposal.id).toBe(domain);
        expect(blueprint.compatibility.kind).toBe(outcome);
      }
      expect(runtimeFactory).not.toHaveBeenCalled();
      expect((await app.inject("/api/v1/active-domain")).statusCode).toBe(404);
      expect((await app.inject({ method: "POST", url: "/api/v1/agent-runs", payload: { question: "test" } })).statusCode).toBe(404);
    } finally {
      await app.close();
    }
  });

  it("rejects invalid input and caller-supplied activation fields", async () => {
    const app = buildHttpApp({ taskAnalyzer: await createOfflineTaskAnalyzer() });
    try {
      for (const payload of [{ task: "" }, { task: "x".repeat(2049) }, { task: "summarize qa results", approval: true }]) {
        const response = await app.inject({ method: "POST", url: "/api/v1/task-blueprints", payload });
        expect(response.statusCode).toBe(400);
        expect(response.json()).toEqual({ ok: false, code: "INVALID_TASK" });
      }
      const stderr = { write: vi.fn() };
      const stdout = { write: vi.fn() };
      expect(await runCli({ argv: ["analyze", " "], stderr, stdout })).toBe(1);
      expect(stderr.write).toHaveBeenCalledWith(expect.stringContaining("INVALID_TASK"));
      expect(stdout.write).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it("binds execution to the inspected definition and manifest", async () => {
    const { describeQaReportDomain } = await import("../../server/src/composition/qa-report-domain.js");
    const reviewed = describeQaReportDomain();
    if (!reviewed.ok) throw new Error("QA reference is invalid");
    const activeDomain = ActiveDomainResponseSchema.parse({
      approval: "approved",
      revision: reviewed.definition.revision,
      manifestRevision: reviewed.manifestRevision,
      compatibility: reviewed.compatibility,
      terminology: reviewed.definition.uiTerminology,
    });
    const runAgent = vi.fn(async () => ({
      ok: true as const, runId: "run-qa", answer: "QA gate: PASS", sources: [], usage: { modelCalls: 2, toolCalls: 1 },
    }));
    const app = buildHttpApp({ activeDomain, runAgent });
    try {
      const response = await app.inject("/api/v1/active-domain");
      expect(response.json()).toEqual(activeDomain);
      expect(response.headers["cache-control"]).toBe("no-store");
      const request = { method: "POST" as const, url: "/api/v1/agent-runs", payload: { question: "{}" } };
      for (const field of ["revision", "manifestRevision"] as const) {
        const stale = activeDomainTag({ ...activeDomain, [field]: "1".repeat(64) });
        const rejected = await app.inject({ ...request, headers: { "if-match": stale } });
        expect(rejected.statusCode).toBe(412);
        expect(rejected.json()).toMatchObject({ ok: false, error: { code: "ACTIVE_DOMAIN_CHANGED" } });
      }
      expect(runAgent).not.toHaveBeenCalled();
      expect((await app.inject({ ...request, headers: { "if-match": activeDomainTag(activeDomain) } })).statusCode).toBe(200);
      expect(runAgent).toHaveBeenCalledOnce();
    } finally {
      await app.close();
    }
  });
});
