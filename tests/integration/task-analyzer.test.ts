import { describe, expect, it, vi } from "vitest";
import { Sha256ContentIdentity } from "../../server/src/adapters/outbound/sha256-content-identity.js";
import { createTaskAnalyzer } from "../../server/src/application/analyze-task.js";
import type { TaskAnalysisPort } from "../../server/src/application/ports/task-analysis-port.js";
import { createOfflineTaskAnalyzer } from "../../server/src/composition/create-offline-task-analyzer.js";
import { reviewSelectedDomain, selectApprovedDomain } from "../../server/src/composition/select-approved-domain.js";
import { TaskBlueprintSchema } from "../../server/src/domain/task-blueprint-contracts.js";

async function providerFixture() {
  const reference = await reviewSelectedDomain("qa-report");
  const { revision, ...proposal } = reference.definition;
  const output = {
    proposal, goals: ["Summarize supplied QA results."], confidence: "high",
    assumptions: [], evaluationIdeas: ["Check that blocked cases fail the gate."],
    unsupportedNeeds: [], openDecisions: ["Review the proposed definition."],
  };
  const analyze = vi.fn<TaskAnalysisPort["analyze"]>(async () => JSON.stringify(output));
  const make = () => createTaskAnalyzer({ identity: new Sha256ContentIdentity(), profiles: [reference], provider: { analyze } });
  return { reference, revision, output, analyze, make };
}

describe("Task Analyzer draft boundary", () => {
  it("prepares QA and documentation drafts with real review snapshots and deterministic offline output", async () => {
    const analyzer = await createOfflineTaskAnalyzer();
    for (const [task, id] of [["Summarize QA results.", "qa-report"], ["Search internal documentation.", "internal-docs"]]) {
      const outcome = await analyzer.analyze(task);
      expect(outcome.ok).toBe(true);
      if (!outcome.ok) throw new Error("Expected a draft");
      expect(outcome.blueprint).toMatchObject({
        status: "draft", proposal: { id }, confidence: "medium",
        compatibility: { kind: "reference-match", report: { domainId: id, compatible: true } },
      });
      expect(TaskBlueprintSchema.safeParse(outcome.blueprint).success).toBe(true);
      expect(await analyzer.analyze(task)).toEqual(outcome);
      expect(Object.isFrozen(outcome.blueprint.proposal.toolBindings)).toBe(true);
      expect(Object.isFrozen(outcome.blueprint.goals)).toBe(true);
    }
  });

  it("produces an explicit unsupported result rather than guessing intent", async () => {
    const analyzer = await createOfflineTaskAnalyzer();
    for (const task of ["Build an unfamiliar workflow", "Summarize QA results and deploy it"]) {
      expect(await analyzer.analyze(task)).toMatchObject({
        ok: true, blueprint: {
          status: "draft", confidence: "low",
          compatibility: { kind: "unavailable", code: "NO_EXACT_PROFILE_MATCH" },
          unsupportedNeeds: [expect.any(String)],
        },
      });
    }
  });

  it("uses an alternative provider without transferring approval or runtime authority", async () => {
    const { output, make, analyze, revision, reference } = await providerFixture();
    const result = await make().analyze("Summarize QA");
    expect(result).toMatchObject({
      ok: true, blueprint: {
        revision, evaluationIdeas: output.evaluationIdeas,
        compatibility: { kind: "reference-match", manifestRevision: reference.manifestRevision },
      },
    });
    expect(analyze.mock.calls[0]?.[0]).toEqual({ task: "Summarize QA", referenceDefinitions: [output.proposal] });
    if (!result.ok) throw new Error("Expected a draft");
    await expect(selectApprovedDomain({
      selectedId: "qa-report", approval: result.blueprint, approvalPublicKey: undefined,
      fixtureRoot: "unused", journalRoot: "unused",
    })).rejects.toMatchObject({ code: "DOMAIN_NOT_APPROVED" });
  });

  it("does not reuse a reference verdict when its draft definition changes", async () => {
    const { output, make, analyze, revision } = await providerFixture();
    analyze.mockResolvedValue(JSON.stringify({ ...output, proposal: { ...output.proposal, purpose: "A different purpose" } }));
    const result = await make().analyze("Summarize QA");
    expect(result).toMatchObject({
      ok: true, blueprint: { confidence: "low", compatibility: { kind: "unavailable", code: "NO_EXACT_PROFILE_MATCH" } },
    });
    if (!result.ok) throw new Error("Expected a draft");
    expect(result.blueprint.revision).not.toBe(revision);
  });

  it("keeps provider-reported unsupported needs and limits confidence even for an exact reference", async () => {
    const { output, make, analyze } = await providerFixture();
    analyze.mockResolvedValue(JSON.stringify({ ...output, unsupportedNeeds: ["A separate integration is required."] }));
    expect(await make().analyze("Summarize QA")).toMatchObject({
      ok: true, blueprint: { confidence: "low", unsupportedNeeds: ["A separate integration is required."],
        compatibility: { kind: "reference-match" } },
    });
  });

  it("rejects privileged fields, duplicate keys and broken or oversized output", async () => {
    const { output, analyze, make } = await providerFixture();
    const analyzer = make();
    for (const raw of [
      "not JSON", " ".repeat(49_153), JSON.stringify({ ...output, approval: "forged" }),
      JSON.stringify({ ...output, compatibility: { compatible: true } }),
      JSON.stringify({ ...output, proposal: { ...output.proposal, revision: "a".repeat(64) } }),
      JSON.stringify({ ...output, proposal: { ...output.proposal, inputs: [{ id: "invalid", kind: "typo", required: true }] } }),
      JSON.stringify(output).replace('"confidence":"high"', '"confidence":"low","confiden\\u0063e":"high"'),
    ]) {
      analyze.mockResolvedValue(raw);
      expect(await analyzer.analyze("Summarize QA")).toEqual({ ok: false, code: "INVALID_PROVIDER_OUTPUT" });
    }
  });

  it("rejects bad requests and sanitizes provider failures and cancellation", async () => {
    const { analyze, make } = await providerFixture();
    const analyzer = make();
    const controller = new AbortController();
    controller.abort(new Error("private cancellation message"));
    expect(await analyzer.analyze(" ", undefined)).toEqual({ ok: false, code: "INVALID_TASK" });
    expect(await analyzer.analyze("x".repeat(2049))).toEqual({ ok: false, code: "INVALID_TASK" });
    expect(await analyzer.analyze("Review QA", controller.signal)).toEqual({ ok: false, code: "CANCELLED" });
    expect(analyze).not.toHaveBeenCalled();
    analyze.mockRejectedValue(new Error("private provider detail"));
    expect(await analyzer.analyze("Review QA")).toEqual({ ok: false, code: "PROVIDER_FAILURE" });
  });
});
