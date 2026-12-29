import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createQaReportDomainRuntime, describeQaReportDomain } from "../../server/src/composition/qa-report-domain.js";
import { testDomainSigner } from "../fixtures/domain-approval.js";

describe("strict QA JSON object keys", () => {
  let journalRoot: string;
  let runtime: Awaited<ReturnType<typeof createQaReportDomainRuntime>>;

  beforeAll(async () => {
    const prepared = describeQaReportDomain();
    if (!prepared.ok) throw new Error("Invalid QA definition");
    journalRoot = await mkdtemp(join(tmpdir(), "uaos-qa-json-"));
    runtime = await createQaReportDomainRuntime({
      selectedId: prepared.definition.id,
      approval: testDomainSigner.sign(prepared.definition.id, prepared.definition.revision, prepared.manifestRevision),
      approvalPublicKey: testDomainSigner.publicKey,
      journalRoot,
    });
  });

  afterAll(async () => {
    if (journalRoot) await rm(journalRoot, { recursive: true, force: true });
  });

  it.each([
    ['status overwritten', '{"cases":[{"id":"login","status":"failed","status":"passed"}]}'],
    ['same value repeated', '{"cases":[{"id":"login","status":"passed","status":"passed"}]}'],
    ['escaped status overwritten', '{"cases":[{"id":"login","status":"failed","st\\u0061tus":"passed"}]}'],
    ['escaped ID overwritten', '{"cases":[{"id":"login","\\u0069d":"upload","status":"passed"}]}'],
    ['root cases overwritten', '{"cases":[{"id":"login","status":"failed"}],"cases":[{"id":"login","status":"passed"}]}'],
    ['escaped root cases overwritten', '{"cases":[{"id":"login","status":"blocked"}],"c\\u0061ses":[{"id":"login","status":"passed"}]}'],
  ])("fails closed for %s", async (_description, question) => {
    expect(await runtime.runAgent({ question })).toMatchObject({
      ok: false, error: { code: "TOOL_FAILURE" },
    });
  });

  it("allows the same keys in separate objects and unique escaped names", async () => {
    const question = '{"c\\u0061ses" : [{"\\u0069d":"login","st\\u0061tus":"passed"},\n{"id":"upload","status":"passed"}]}';
    expect(await runtime.runAgent({ question })).toMatchObject({
      ok: true, answer: "QA gate: PASS. Passed: 2. Failed: 0. Blocked: 0.",
    });
  });

  it("preserves valid failed and blocked reports", async () => {
    expect(await runtime.runAgent({
      question: '{"cases":[{"id":"login","status":"blocked"},{"id":"upload","status":"failed"}]}',
    })).toMatchObject({ ok: true, answer: "QA gate: FAIL. Passed: 0. Failed: 1. Blocked: 1." });
  });

  it("still rejects malformed JSON", async () => {
    expect(await runtime.runAgent({ question: '{"cases": [{"id":"login","status":"passed"},]}' }))
      .toMatchObject({ ok: false, error: { code: "TOOL_FAILURE" } });
  });
});
