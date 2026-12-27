import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WorkbenchComponent } from "./workbench";

const revision = "a".repeat(64);
const manifestRevision = "b".repeat(64);
const terminology = { inputLabel: "QA input", resultLabel: "QA outcome" };
const compatibility = {
  domainId: "qa-report",
  revision,
  compatible: true,
  admitted: ["qa-report"],
  missing: [],
  conflicting: [],
  unnecessary: [],
};
const draft = {
  schemaVersion: "task-blueprint-1.0",
  status: "draft",
  revision,
  confidence: "medium",
  goals: ["Summarize QA results."],
  assumptions: [],
  evaluationIdeas: [],
  unsupportedNeeds: [],
  openDecisions: [],
  proposal: {
    schemaVersion: "domain-definition-1.0",
    id: "qa-report",
    purpose: "Summarize a report.",
    inputs: [{ id: "question", kind: "text", required: true }],
    requiredCapabilities: ["qa-report"],
    toolBindings: [],
    policies: { allowedPermissions: [], budget: { timeoutMs: 1000, maxModelCalls: 2, maxToolCalls: 0 } },
    evaluationBindings: [],
    uiTerminology: { inputLabel: "Unverified proposed input", resultLabel: "Unverified proposed output" },
  },
  compatibility: { kind: "reference-match", manifestRevision, report: compatibility },
};

describe("Angular workbench", () => {
  afterEach(() => { TestBed.resetTestingModule(); vi.unstubAllGlobals(); });

  async function render(fetcher: typeof fetch) {
    vi.stubGlobal("fetch", fetcher);
    const fixture = TestBed.createComponent(WorkbenchComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture;
  }

  function submit(root: HTMLElement, id: string, value: string): void {
    const textarea = root.querySelector<HTMLTextAreaElement>(`#${id}`)!;
    textarea.value = value;
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    textarea.form!.dispatchEvent(new Event("submit", { cancelable: true }));
  }

  it("renders the server’s draft identity and compatibility without activating it, then rejects invalid data", async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(Response.json({ ok: true, blueprint: draft }))
      .mockResolvedValueOnce(Response.json({ ok: true, blueprint: { ...draft, revision: "0".repeat(64) } }));
    const fixture = await render(fetcher);
    const root = fixture.nativeElement as HTMLElement;
    submit(root, "task-description", "summarize qa results");
    await fixture.whenStable();
    expect(fetcher).toHaveBeenNthCalledWith(2, "/api/v1/task-blueprints", expect.objectContaining({
      body: JSON.stringify({ task: "summarize qa results" }),
    }));
    expect(root.textContent).toContain(revision);
    expect(root.textContent).toContain(manifestRevision);
    expect(root.textContent).toContain("Совместим с эталонным профилем");
    expect(root.textContent).toContain("Ожидает утверждения");
    expect(root.querySelector("#domain-input")).toBeNull();
    expect(root.textContent).not.toContain(draft.proposal.uiTerminology.inputLabel);

    submit(root, "task-description", "summarize qa results");
    await fixture.whenStable();
    expect(root.querySelector("#blueprint-title")).toBeNull();
    expect(root.querySelector("[role=alert]")?.textContent).toContain("Не удалось получить черновик");
  });

  it("uses approved terminology and sends the displayed revision as an execution precondition", async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ approval: "approved", revision, manifestRevision, compatibility, terminology }))
      .mockResolvedValueOnce(Response.json({
        ok: true, answer: "QA gate: PASS", runId: "run-qa", sources: [], usage: { modelCalls: 2, toolCalls: 1 },
      }));
    const fixture = await render(fetcher);
    const root = fixture.nativeElement as HTMLElement;
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.querySelector('label[for="domain-input"]')?.textContent).toBe(terminology.inputLabel);
    });
    submit(root, "domain-input", '{"cases":[]}');
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.textContent).toContain("QA gate: PASS");
    });
    expect(fetcher).toHaveBeenNthCalledWith(2, "/api/v1/agent-runs", expect.objectContaining({
      headers: expect.objectContaining({ "If-Match": `"${revision}.${manifestRevision}"` }),
    }));
    expect(root.textContent).toContain(terminology.resultLabel);
    expect(root.textContent).toContain("run-qa");
  });
});
