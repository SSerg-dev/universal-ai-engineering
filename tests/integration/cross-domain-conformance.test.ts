import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { runCli } from "../../src/adapters/inbound/cli.js";
import { describeInternalDocsDomain } from "../../src/composition/internal-docs-domain.js";
import { describeQaReportDomain } from "../../src/composition/qa-report-domain.js";
import { selectApprovedDomain } from "../../src/composition/select-approved-domain.js";
import { startServer } from "../../src/composition/server.js";
import { RegisteredAgentEventEnvelopeSchema } from "../../src/domain/tool-events.js";

const fixtures = fileURLToPath(new URL("../../fixtures/docs", import.meta.url));

function approvalOf(result: ReturnType<typeof describeInternalDocsDomain>) {
  if (!result.ok) throw new Error("Invalid conformance definition");
  return {
    schemaVersion: "domain-approval-1.0",
    domainId: result.definition.id,
    revision: result.definition.revision,
    approvedBy: "test-operator",
  };
}

const docs = approvalOf(describeInternalDocsDomain());
const qa = approvalOf(describeQaReportDomain());
const qaQuestion = JSON.stringify({ cases: [{ id: "login", status: "passed" }, { id: "upload", status: "failed" }] });

describe("approved domain conformance", () => {
  it("uses the same CLI and HTTP entry points while keeping revision and tool evidence separate", async () => {
    const journalRoot = await mkdtemp(join(tmpdir(), "uaos-conformance-"));
    const cases = [
      { approval: docs, fixtureRoot: fixtures, question: "execution journal", tool: "search_docs" },
      { approval: qa, fixtureRoot: join(journalRoot, "no-docs"), question: qaQuestion, tool: "check_qa_report" },
    ];
    try {
      expect(docs.revision).toBe("04019e489e6c885ead5aef7a0c8af55671f061dc3d42ce2672dfff7d6573de56");
      expect(docs.revision).not.toBe(qa.revision);
      for (const { approval, fixtureRoot, question, tool } of cases) {
        const { domainId, revision } = approval;
        vi.stubEnv("UAOS_DOMAIN_ID", domainId);
        vi.stubEnv("UAOS_DOMAIN_APPROVAL", JSON.stringify(approval));
        vi.stubEnv("UAOS_ITERATION", undefined);
        vi.stubEnv("UAOS_FIXTURE_ROOT", fixtureRoot);
        vi.stubEnv("UAOS_JOURNAL_ROOT", journalRoot);
        const stdout = { write: vi.fn() };
        expect(await runCli({ argv: ["ask", question], stdout })).toBe(0);
        const terminal = stdout.write.mock.calls.map(([part]) => String(part)).join("");
        expect(terminal).toContain(`Domain: ${domainId}@${revision}`);
        const app = await startServer({ domainId, domainApproval: approval, fixtureRoot, journalRoot, port: 0 });
        try {
          const response = await app.inject({ method: "POST", url: "/api/v1/agent-runs", payload: { question } });
          expect(response.statusCode).toBe(200);
          expect(response.headers["x-uaos-domain-id"]).toBe(domainId);
          expect(response.headers["x-uaos-domain-revision"]).toBe(revision);
          const result = response.json();
          expect(terminal).toContain(`Answer: ${result.answer}`);
          expect(result.usage).toEqual({ modelCalls: 2, toolCalls: 1 });
          if (approval === qa) {
            expect(result.answer).toBe("QA gate: FAIL. Passed: 1. Failed: 1. Blocked: 0.");
            expect(result.sources).toEqual([]);
          } else {
            expect(result.sources.length).toBeGreaterThan(0);
          }
          const cliRun = /Run ID: ([^\n]+)/u.exec(terminal)?.[1];
          expect(cliRun).toBeDefined();
          for (const runId of [result.runId, cliRun]) {
            const path = join(journalRoot, "domains", domainId, revision, `${runId}.jsonl`);
            const journal = (await readFile(path, "utf8")).trim().split(/\r?\n/u)
              .map((line) => RegisteredAgentEventEnvelopeSchema.parse(JSON.parse(line)));
            expect(journal.flatMap((entry) => entry.eventType === "tool.requested" ? [entry.payload.toolName] : [])).toEqual([tool]);
            expect(journal.at(-1)?.eventType).toBe("run.succeeded");
          }
        } finally {
          await app.close();
        }
      }
      expect((await readdir(join(journalRoot, "domains"))).sort()).toEqual([docs.domainId, qa.domainId].sort());
    } finally {
      vi.unstubAllEnvs();
      await rm(journalRoot, { recursive: true, force: true });
    }
  });

  it("rejects cross-domain approval by both ID and revision before touching a journal", async () => {
    const journalRoot = await mkdtemp(join(tmpdir(), "uaos-cross-approval-"));
    try {
      for (const [selected, other] of [[docs, qa], [qa, docs]] as const) {
        const options = { selectedId: selected.domainId, fixtureRoot: join(journalRoot, "absent"), journalRoot };
        await expect(selectApprovedDomain({ ...options, approval: other })).rejects.toMatchObject({ code: "DOMAIN_NOT_APPROVED" });
        await expect(selectApprovedDomain({ ...options, approval: { ...other, domainId: selected.domainId } }))
          .rejects.toMatchObject({ code: "DOMAIN_NOT_APPROVED" });
      }
      await expect(selectApprovedDomain({ selectedId: "unknown", fixtureRoot: fixtures, journalRoot, approval: qa }))
        .rejects.toMatchObject({ code: "DOMAIN_SELECTION_INVALID" });
      expect(await readdir(journalRoot)).toEqual([]);
    } finally {
      await rm(journalRoot, { recursive: true, force: true });
    }
  });

  it("keeps the QA gate closed for blocked work and malformed reports", async () => {
    const journalRoot = await mkdtemp(join(tmpdir(), "uaos-qa-reports-"));
    try {
      const runtime = await selectApprovedDomain({ selectedId: qa.domainId, approval: qa, fixtureRoot: join(journalRoot, "absent"), journalRoot });
      const run = (input: unknown) => runtime.runAgent({ question: typeof input === "string" ? input : JSON.stringify(input) });
      expect(await run({ cases: [{ id: "login", status: "passed" }] })).toMatchObject({ ok: true, answer: "QA gate: PASS. Passed: 1. Failed: 0. Blocked: 0." });
      expect(await run({ cases: [{ id: "login", status: "blocked" }] })).toMatchObject({ ok: true, answer: "QA gate: FAIL. Passed: 0. Failed: 0. Blocked: 1." });
      for (const invalid of [
        "not JSON",
        { cases: [] },
        { cases: [{ id: "login", status: "green" }] },
        { cases: [{ id: "login", status: "passed" }, { id: "login", status: "passed" }] },
        { cases: [{ id: "login", status: "passed", ignored: true }] },
        { cases: Array.from({ length: 33 }, (_, index) => ({ id: `case-${index}`, status: "passed" })) },
      ]) {
        expect(await run(invalid)).toMatchObject({ ok: false, error: { code: "TOOL_FAILURE" } });
      }
    } finally {
      await rm(journalRoot, { recursive: true, force: true });
    }
  });
});
