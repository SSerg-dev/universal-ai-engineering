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
const approvedDomain = { approval: "approved", revision, manifestRevision, compatibility, terminology };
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
      .mockResolvedValueOnce(Response.json(approvedDomain))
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

  it("shows an unmatched task as a draft with explicit gaps", async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(Response.json({ ok: true, blueprint: {
        ...draft,
        proposal: { ...draft.proposal, id: "proposed-task", requiredCapabilities: [] },
        confidence: "low",
        unsupportedNeeds: ["Inventory capability is unavailable."],
        compatibility: { kind: "unavailable", code: "NO_EXACT_PROFILE_MATCH" },
      } }));
    const fixture = await render(fetcher);
    const root = fixture.nativeElement as HTMLElement;
    submit(root, "task-description", "plan inventory management");
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.textContent).toContain("Точного эталонного профиля нет.");
    });
    expect(root.textContent).toContain("Неподдержанные требования");
    expect(root.textContent).toContain("Inventory capability is unavailable.");
    expect(root.textContent).toContain("Ожидает утверждения");
    expect(root.querySelector("#domain-input")).toBeNull();
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual(["/api/v1/active-domain", "/api/v1/task-blueprints"]);
  });

  it("reloads changed revisions without replaying the old execution input", async () => {
    const newRevision = "c".repeat(64);
    const newManifest = "d".repeat(64);
    const updated = {
      ...approvedDomain, revision: newRevision, manifestRevision: newManifest,
      compatibility: { ...compatibility, revision: newRevision },
    };
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json(approvedDomain))
      .mockResolvedValueOnce(Response.json({ ok: false }, { status: 412 }))
      .mockResolvedValueOnce(Response.json(updated))
      .mockResolvedValueOnce(Response.json({
        ok: true, answer: "QA gate: PASS", runId: "run-updated", sources: [], usage: { modelCalls: 2, toolCalls: 1 },
      }));
    const fixture = await render(fetcher);
    const root = fixture.nativeElement as HTMLElement;
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.querySelector("#domain-input")).not.toBeNull();
    });
    submit(root, "domain-input", "previous input");
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.textContent).toContain(newManifest);
      expect(root.querySelector<HTMLTextAreaElement>("#domain-input")?.disabled).toBe(false);
    });
    expect(root.querySelector("[role=alert]")?.textContent).toContain("Активный домен изменился");
    expect(root.textContent).toContain(newRevision);
    expect(root.querySelector<HTMLTextAreaElement>("#domain-input")?.value).toBe("");
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
      "/api/v1/active-domain", "/api/v1/agent-runs", "/api/v1/active-domain",
    ]);
    expect(fetcher).toHaveBeenNthCalledWith(2, "/api/v1/agent-runs", expect.objectContaining({
      headers: expect.objectContaining({ "If-Match": `"${revision}.${manifestRevision}"` }),
    }));

    submit(root, "domain-input", "new input");
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.textContent).toContain("run-updated");
    });
    expect(fetcher).toHaveBeenNthCalledWith(4, "/api/v1/agent-runs", expect.objectContaining({
      headers: expect.objectContaining({ "If-Match": `"${newRevision}.${newManifest}"` }),
      body: JSON.stringify({ question: "new input" }),
    }));
    expect(root.querySelector("[role=alert]")).toBeNull();
  });

  it("keeps the execution form hidden when active domain metadata is inconsistent", async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ ...approvedDomain, revision: "c".repeat(64) }));
    const fixture = await render(fetcher);
    const root = fixture.nativeElement as HTMLElement;
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.querySelector("[role=alert]")?.textContent).toContain("Не удалось проверить активный домен");
    });
    expect(root.querySelector("#domain-input")).toBeNull();
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual(["/api/v1/active-domain"]);
  });
});
