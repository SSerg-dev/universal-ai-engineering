import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { runCli } from "../../src/adapters/inbound/cli.js";
import { FilesystemEvaluationReport } from "../../src/adapters/outbound/filesystem-evaluation-report.js";
import { createRunApprovedDomainEvaluation } from "../../src/application/run-approved-domain-evaluation.js";
import { describeQaReportDomain } from "../../src/composition/qa-report-domain.js";
import { ApprovedDomainEvaluationReportSchema } from "../../src/domain/approved-evaluation-contracts.js";
import { RegisteredAgentEventEnvelopeSchema } from "../../src/domain/tool-events.js";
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

  it("reports an answer mismatch and does not publish on cancellation", async () => {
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
    expect(report).toMatchObject({ gate: { passed: false }, cases: [{ id: "case-one", outcome: "result-mismatch" }] });
    expect(publish).toHaveBeenCalledOnce();
    publish.mockClear();
    const controller = new AbortController();
    const cancelled = build(async () => { controller.abort(); return answer; });
    await expect(cancelled(controller.signal)).rejects.toMatchObject({ name: "AbortError" });
    expect(publish).not.toHaveBeenCalled();
  });
});
