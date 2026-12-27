import { z } from "zod";
import { RunAgentUsageSchema } from "./agent-contracts.js";
import { areStrictlyOrdered, EngineIdentifierSchema } from "./capability-contracts.js";
import { DomainRevisionSchema } from "./domain-definition-contracts.js";
import { EvaluationBoundaryError } from "./evaluation-contracts.js";
import { StateIdSchema, StateTimestampSchema } from "./state-contracts.js";

const binding = { id: EngineIdentifierSchema, capabilityId: EngineIdentifierSchema };
const SuiteReferenceSchema = z.strictObject({ ...binding, revision: DomainRevisionSchema });
export const ApprovedEvaluationSuiteSchema = z.strictObject({
  ...binding,
  cases: z.array(z.strictObject({
    id: EngineIdentifierSchema,
    question: z.string().trim().min(1).max(2048),
    answer: z.string().min(1).max(2048),
    usage: RunAgentUsageSchema,
  })).min(1).max(16).refine((cases) => areStrictlyOrdered(cases, (item) => item.id)),
});
export type ApprovedEvaluationSuite = z.infer<typeof ApprovedEvaluationSuiteSchema>;

const SubjectSchema = z.strictObject({
  id: EngineIdentifierSchema,
  revision: DomainRevisionSchema,
  manifestRevision: DomainRevisionSchema,
});
const CaseJournalEvidenceSchema = z.discriminatedUnion("status", [
  z.strictObject({ status: z.literal("recorded") }),
  z.strictObject({ status: z.literal("unavailable"), reason: z.literal("JOURNAL_FAILURE") }),
  z.strictObject({ status: z.literal("unverified") }),
]);
export const ApprovedDomainEvaluationReportSchema = z.strictObject({
  schemaVersion: z.literal("approved-domain-eval-report-1.1"),
  evaluationId: StateIdSchema,
  domain: SubjectSchema,
  suite: SuiteReferenceSchema,
  startedAt: StateTimestampSchema,
  completedAt: StateTimestampSchema,
  cases: z.array(z.strictObject({
    id: EngineIdentifierSchema,
    runId: StateIdSchema,
    outcome: z.enum(["passed", "result-mismatch", "execution-failed"]),
    evidence: CaseJournalEvidenceSchema,
  }).refine(({ outcome, evidence }) => (outcome === "execution-failed") === (evidence.status !== "recorded"))).min(1).max(16),
  gate: z.strictObject({ passed: z.boolean() }),
}).refine(({ cases, gate, startedAt, completedAt }) =>
  Date.parse(completedAt) >= Date.parse(startedAt)
  && areStrictlyOrdered(cases, (item) => item.id)
  && new Set(cases.map(({ runId }) => runId)).size === cases.length
  && gate.passed === cases.every(({ outcome }) => outcome === "passed"));

export type ApprovedDomainEvaluationReport = z.infer<typeof ApprovedDomainEvaluationReportSchema>;

export function parseBoundEvaluationReport(
  input: unknown,
  expectedDomain: ApprovedDomainEvaluationReport["domain"],
  expectedSuite?: ApprovedDomainEvaluationReport["suite"],
): ApprovedDomainEvaluationReport {
  const parsed = ApprovedDomainEvaluationReportSchema.safeParse(input);
  if (!parsed.success) throw new EvaluationBoundaryError("EVALUATION_INVALID");
  const { domain, suite } = parsed.data;
  if (domain.id !== expectedDomain.id || domain.revision !== expectedDomain.revision || domain.manifestRevision !== expectedDomain.manifestRevision
    || (expectedSuite && (suite.id !== expectedSuite.id || suite.capabilityId !== expectedSuite.capabilityId || suite.revision !== expectedSuite.revision))) {
    throw new EvaluationBoundaryError("REPORT_BINDING_MISMATCH");
  }
  return parsed.data;
}
