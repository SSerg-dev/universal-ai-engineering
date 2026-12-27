import { ApprovedDomainEvaluationReportSchema, type ApprovedDomainEvaluationReport, type ApprovedEvaluationSuite } from "../domain/approved-evaluation-contracts.js";
import type { RunAgentUseCase } from "./run-agent.js";
import type { ClockPort } from "./ports/clock-port.js";

export function createRunApprovedDomainEvaluation(deps: {
  readonly domain: ApprovedDomainEvaluationReport["domain"];
  readonly suite: ApprovedDomainEvaluationReport["suite"];
  readonly cases: ApprovedEvaluationSuite["cases"];
  readonly runAgent: RunAgentUseCase;
  readonly clock: ClockPort;
  readonly nextEvaluationId: () => string;
  readonly publish: (report: ApprovedDomainEvaluationReport, signal: AbortSignal) => Promise<void>;
}) {
  return async (signal = new AbortController().signal): Promise<ApprovedDomainEvaluationReport> => {
    signal.throwIfAborted();
    const evaluationId = deps.nextEvaluationId();
    const startedAt = deps.clock.now();
    const cases: ApprovedDomainEvaluationReport["cases"] = [];
    for (const testCase of deps.cases) {
      const result = await deps.runAgent({ question: testCase.question }, signal);
      signal.throwIfAborted();
      let outcome: ApprovedDomainEvaluationReport["cases"][number]["outcome"] = "execution-failed";
      if (result.ok) {
        const matches = result.answer === testCase.answer && result.sources.length === 0
          && result.usage.modelCalls === testCase.usage.modelCalls
          && result.usage.toolCalls === testCase.usage.toolCalls;
        outcome = matches ? "passed" : "result-mismatch";
      }
      cases.push({ id: testCase.id, runId: result.runId, outcome });
    }
    const report = ApprovedDomainEvaluationReportSchema.parse({
      schemaVersion: "approved-domain-eval-report-1.0",
      evaluationId, domain: deps.domain, suite: deps.suite, startedAt, completedAt: deps.clock.now(), cases,
      gate: { passed: cases.every(({ outcome }) => outcome === "passed") },
    });
    signal.throwIfAborted();
    await deps.publish(report, signal);
    return report;
  };
}
