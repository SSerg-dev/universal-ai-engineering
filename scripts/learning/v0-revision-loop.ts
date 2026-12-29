// V0: a small, standalone teaching exercise. No LLM, network or database.
// Run from the repository root: node scripts/learning/v0-revision-loop.ts
import assert from "node:assert/strict";

type Report = { passed: number; failed: number; blocked: number };
type Draft = Report & { gate: "PASS" | "FAIL" };
type Review =
  | { verdict: "ACCEPT" }
  | { verdict: "REVISE"; feedback: string };
type Executor = (report: Report, feedback?: string) => Promise<Draft>;
type Reviewer = (report: Report, draft: Draft) => Promise<Review>;
type Step = { round: number; gate: Draft["gate"]; review: Review["verdict"] };
type Outcome =
  | { status: "REVIEW_PASSED"; draft: Draft; revisions: number; trace: Step[] }
  | { status: "NEEDS_HUMAN"; draft: Draft; revisions: number; feedback: string; trace: Step[] };

// THINK/ACT: a deterministic stand-in for an executor agent.
// The first draft is deliberately wrong so we can observe a revision.
const executor: Executor = async (report, feedback) => ({
  ...report,
  gate: feedback && (report.failed > 0 || report.blocked > 0) ? "FAIL" : "PASS",
});

// REVIEW: a separate role checks the draft against the original facts.
// A review pass is NOT a human approval or a production authorization.
const reviewer: Reviewer = async (report, draft) => {
  if (draft.passed !== report.passed || draft.failed !== report.failed ||
      draft.blocked !== report.blocked) {
    return { verdict: "REVISE", feedback: "Preserve the original counts." };
  }
  const expectedGate = report.failed === 0 && report.blocked === 0 ? "PASS" : "FAIL";
  return draft.gate === expectedGate
    ? { verdict: "ACCEPT" }
    : { verdict: "REVISE", feedback: "A failed or blocked case must close the gate." };
};

// ORCHESTRATION: the host owns the loop and its stopping condition.
async function runRevisionLoop(
  report: Report,
  execute: Executor,
  review: Reviewer,
  maxRevisions = 2,
): Promise<Outcome> {
  if (!Number.isSafeInteger(maxRevisions) || maxRevisions < 0) {
    throw new RangeError("maxRevisions must be a non-negative safe integer");
  }
  const trace: Step[] = [];
  let feedback: string | undefined;
  let revisions = 0;

  while (true) {
    const draft = await execute(report, feedback);
    const decision = await review(report, draft);
    trace.push({ round: revisions + 1, gate: draft.gate, review: decision.verdict });

    if (decision.verdict === "ACCEPT") {
      return { status: "REVIEW_PASSED", draft, revisions, trace };
    }
    if (revisions === maxRevisions) {
      return { status: "NEEDS_HUMAN", draft, revisions, feedback: decision.feedback, trace };
    }

    feedback = decision.feedback;
    revisions += 1;
  }
}

// EXPERIMENT: same task, same policy; only the executor changes.
const report = { passed: 1, failed: 0, blocked: 1 };
const corrected = await runRevisionLoop(report, executor, reviewer);
assert.equal(corrected.status, "REVIEW_PASSED");
assert.equal(corrected.draft.gate, "FAIL");
assert.equal(corrected.revisions, 1);
assert.deepEqual(corrected.trace.map((step) => step.review), ["REVISE", "ACCEPT"]);

const stubbornExecutor: Executor = async (report) => ({ ...report, gate: "PASS" });
const exhausted = await runRevisionLoop(report, stubbornExecutor, reviewer);
assert.equal(exhausted.status, "NEEDS_HUMAN");
assert.equal(exhausted.revisions, 2);
assert.equal(exhausted.trace.length, 3); // initial draft + two revisions
assert(exhausted.trace.every((step) => step.review === "REVISE"));

assert.equal((await runRevisionLoop(report, stubbornExecutor, reviewer, 0)).trace.length, 1);
assert.equal((await runRevisionLoop({ passed: 1, failed: 0, blocked: 0 }, executor, reviewer)).revisions, 0);

console.log("CASE 1: corrected after feedback");
console.table(corrected.trace);
console.log(corrected.status, "revisions:", corrected.revisions, "gate:", corrected.draft.gate);
console.log("\nCASE 2: executor keeps returning the wrong gate");
console.table(exhausted.trace);
console.log(exhausted.status, "revisions:", exhausted.revisions);
if (exhausted.status === "NEEDS_HUMAN") console.log("Owner:", exhausted.feedback);
console.log("\nAll teaching assertions passed.");
