import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { runCli } from "../../server/src/adapters/inbound/cli.js";
import { FilesystemEvaluationReport } from "../../server/src/adapters/outbound/filesystem-evaluation-report.js";
import { createRunApprovedDomainEvaluation } from "../../server/src/application/run-approved-domain-evaluation.js";
import { createRegisteredRunAgentUseCase } from "../../server/src/application/run-registered-agent.js";
import { describeQaReportDomain } from "../../server/src/composition/qa-report-domain.js";
import { ApprovedDomainEvaluationReportSchema } from "../../server/src/domain/approved-evaluation-contracts.js";
import { RegisteredAgentEventEnvelopeSchema, type RegisteredAgentEventEnvelope } from "../../server/src/domain/tool-events.js";
import { testDomainSigner } from "../fixtures/domain-approval.js";

describe("approved domain evaluation", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("runs the QA suite through the normal CLI and publishes the same bound report and journal IDs", async () => {
    const root = await mkdtemp(join(tmpdir(), "uaos-approved-eval-"));
    try {
      const profile = describeQaReportDomain();
      const domain = { id: profile.definition.id, revision: profile.definition.revision, manifestRevision: profile.manifestRevision };
      const approved = testDomainSigner.sign(domain.id, domain.revision, domain.manifestRevision);
      vi.stubEnv("UAOS_ITERATION", undefined);
      vi.stubEnv("UAOS_DOMAIN_ID", domain.id);
      vi.stubEnv("UAOS_DOMAIN_APPROVAL", JSON.stringify(approved));
      vi.stubEnv("UAOS_DOMAIN_APPROVAL_PUBLIC_KEY", testDomainSigner.publicKey);
      vi.stubEnv("UAOS_JOURNAL_ROOT", join(root, "journals"));
      vi.stubEnv("UAOS_REPORT_ROOT", join(root, "reports"));
      const output: string[] = [];
      expect(await runCli({ argv: ["eval"], stdout: { write: (part) => output.push(part) } })).toBe(0);
      const report = ApprovedDomainEvaluationReportSchema.parse(JSON.parse(output.join("")));
      expect(report.schemaVersion).toBe("approved-domain-eval-report-1.1");
      expect(report.cases.map(({ evidence }) => evidence)).toEqual(Array(3).fill({ status: "recorded" }));
      expect(report.domain).toEqual(domain);
      expect(report.suite).toMatchObject({ id: "qa-gate-conformance", revision: profile.manifest.evaluation?.revision });
      expect(report.cases.map(({ id, outcome }) => [id, outcome])).toEqual([
        ["all-passed", "passed"], ["blocked-case", "passed"], ["failed-case", "passed"],
      ]);
      const scope = ["domains", domain.id, domain.revision, domain.manifestRevision];
      const reportDirectory = join(root, "reports", ...scope);
      expect(JSON.parse(await readFile(join(reportDirectory, `${report.evaluationId}.json`), "utf8"))).toEqual(report);
      for (const { runId } of report.cases) {
        const lines = await readFile(join(root, "journals", ...scope, `${runId}.jsonl`), "utf8");
        const events = lines.trim().split(/\r?\n/u).map((line) => RegisteredAgentEventEnvelopeSchema.parse(JSON.parse(line)));
        expect(events.at(-1)).toMatchObject({ runId, eventType: "run.succeeded" });
      }
      expect(output.join("")).not.toContain("QA gate:");
      expect(output.join("")).not.toContain('"question"');

      const store = new FilesystemEvaluationReport({ root: reportDirectory });
      const signal = new AbortController().signal;
      for (const key of ["revision", "manifestRevision"] as const) {
        const changed = { ...report, evaluationId: "evaluation-tampered", domain: { ...domain, [key]: "f".repeat(64) } };
        await expect(store.saveApproved(changed, domain, report.suite, signal)).rejects.toMatchObject({ code: "REPORT_BINDING_MISMATCH" });
        const errors: string[] = [];
        const stdout = { write: vi.fn() };
        expect(await runCli({ argv: ["eval"], stdout, stderr: { write: (part) => errors.push(part) },
          runtimeFactory: async () => ({ domain, runAgent: vi.fn(), evaluateApproved: async () => changed }),
        })).toBe(1);
        expect(stdout.write).not.toHaveBeenCalled();
        expect(errors.join("")).toContain("REPORT_BINDING_MISMATCH");
      }
      await expect(store.saveApproved({ ...report, suite: { ...report.suite, revision: "f".repeat(64) } },
        domain, report.suite, signal)).rejects.toMatchObject({ code: "REPORT_BINDING_MISMATCH" });
      await expect(store.saveApproved(report, domain, report.suite, signal)).rejects.toMatchObject({ code: "REPORT_FAILURE" });
      expect(await readdir(reportDirectory)).toEqual([`${report.evaluationId}.json`]);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it.each([
    { failAt: "run.started", modelFails: false },
    { failAt: "run.succeeded", modelFails: false },
    { failAt: "run.failed", modelFails: true },
  ])("reports unavailable evidence when $failAt cannot be recorded", async ({ failAt, modelFails }) => {
    const root = await mkdtemp(join(tmpdir(), "uaos-eval-journal-failure-"));
    try {
      const domain = { id: "qa-report", revision: "a".repeat(64), manifestRevision: "b".repeat(64) };
      const suite = { id: "qa-check", capabilityId: "qa-report-review", revision: "c".repeat(64) };
      const attempts: string[] = [];
      const recorded: RegisteredAgentEventEnvelope[] = [];
      const clock = { now: () => "2026-12-27T00:00:00.000Z" };
      let sequence = 0;
      const runAgent = createRegisteredRunAgentUseCase({
        clock, ids: { next: (kind) => `${kind}-${++sequence}` },
        journal: { async append(event) {
          attempts.push(event.eventType);
          if (event.eventType === failAt) throw new Error("Simulated journal failure");
          recorded.push(event);
        } },
        model: { async request({ state }) {
          if (modelFails) throw new Error("Simulated model failure");
          return state === "awaiting_tool" ? { type: "call_tool", toolName: "qa_check", arguments: {} }
            : { type: "final_answer", answer: "Expected", sourceIds: [] };
        } },
        tools: {
          descriptors: () => [],
          invoke: async () => ({ ok: true, observation: { toolName: "qa_check", output: {}, sources: [] } }),
        },
        policy: { timeoutMs: 5000, terminalEvidenceTimeoutMs: 250, maxModelCalls: 2, maxToolCalls: 1 },
        toolPolicy: { allowedTools: new Set(["qa_check"]), timeoutMs: 1000 },
      });
      const store = new FilesystemEvaluationReport({ root });
      const evaluateApproved = createRunApprovedDomainEvaluation({
        domain, suite, clock, nextEvaluationId: () => "evaluation-failure", runAgent,
        cases: [{ id: "case-one", question: "Check the report", answer: "Expected", usage: { modelCalls: 2, toolCalls: 1 } }],
        publish: (report, signal) => store.saveApproved(report, domain, suite, signal),
      });
      const stdout: string[] = [];
      expect(await runCli({
        argv: ["eval"], stdout: { write: (part) => stdout.push(part) },
        runtimeFactory: async () => ({ domain, runAgent, evaluateApproved }),
      })).toBe(2);
      const report = ApprovedDomainEvaluationReportSchema.parse(JSON.parse(stdout.join("")));
      expect(attempts.at(-1)).toBe(failAt);
      expect(recorded.some(({ eventType }) => eventType === "run.started")).toBe(failAt !== "run.started");
      expect(recorded.some(({ eventType }) => eventType === "run.succeeded" || eventType === "run.failed")).toBe(false);
      expect(report).toMatchObject({ gate: { passed: false }, cases: [{
        id: "case-one", runId: "run-1", outcome: "execution-failed",
        evidence: { status: "unavailable", reason: "JOURNAL_FAILURE" },
      }] });
      expect(JSON.parse(await readFile(join(root, "evaluation-failure.json"), "utf8"))).toEqual(report);
      expect(ApprovedDomainEvaluationReportSchema.safeParse({
        ...report, gate: { passed: true }, cases: [{ ...report.cases[0], outcome: "passed" }],
      }).success).toBe(false);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("separates a recorded mismatch from an unverified failure and skips publication on cancellation", async () => {
    const domain = { id: "qa-report", revision: "a".repeat(64), manifestRevision: "b".repeat(64) };
    const suite = { id: "qa-check", capabilityId: "qa-report-review", revision: "c".repeat(64) };
    const usage = { modelCalls: 2, toolCalls: 1 };
    const publish = vi.fn(async () => {});
    const build = (runAgent: Parameters<typeof createRunApprovedDomainEvaluation>[0]["runAgent"]) =>
      createRunApprovedDomainEvaluation({ domain, suite, cases: [{ id: "case-one", question: "Check the report", answer: "Expected", usage }],
        clock: { now: () => "2026-12-27T00:00:00.000Z" }, nextEvaluationId: () => "evaluation-one", runAgent, publish });
    const answer = { ok: true as const, runId: "run-one", answer: "Unexpected", usage, sources: [] };
    const evaluate = build(async () => answer);
    const report = await evaluate();
    expect(report).toMatchObject({ gate: { passed: false }, cases: [{
      id: "case-one", outcome: "result-mismatch", evidence: { status: "recorded" },
    }] });
    expect(publish).toHaveBeenCalledOnce();
    const failed = build(async () => ({
      ok: false, runId: "run-two", error: { code: "MODEL_FAILURE", stage: "model", message: "Failed", retryable: false },
    }));
    expect(await failed()).toMatchObject({ gate: { passed: false }, cases: [{
      id: "case-one", outcome: "execution-failed", evidence: { status: "unverified" },
    }] });
    publish.mockClear();
    const controller = new AbortController();
    const cancelled = build(async () => { controller.abort(); return answer; });
    await expect(cancelled(controller.signal)).rejects.toMatchObject({ name: "AbortError" });
    expect(publish).not.toHaveBeenCalled();
  });
});
