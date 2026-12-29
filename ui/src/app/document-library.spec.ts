import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DocumentLibraryComponent } from "./document-library";
import { TEXT_UPLOAD_MAX_BYTES } from "../../../server/src/domain/document-library-contracts.js";

const content = "# Nebula\n\n<img src=x onerror=alert(1)> Nebula recovery ORBIT-42.";
const documentId = `upload-${"a".repeat(64)}`, revision = "a".repeat(64);
const preview = { document: { documentId, revision, title: "Nebula", content }, fileName: "nebula.md", originalBytes: new TextEncoder().encode(content).length, sourceLocations: [{ kind: "document", label: "Document", start: 0, end: content.length }] };
const entry = { documentId, revision, title: "Nebula", fileName: "nebula.md", active: true };
function setup() {
  TestBed.configureTestingModule({ imports: [DocumentLibraryComponent] });
  const fixture = TestBed.createComponent(DocumentLibraryComponent); fixture.detectChanges();
  return { fixture, component: fixture.componentInstance, root: fixture.nativeElement as HTMLElement };
}
function selection(name = "nebula.md", size = new TextEncoder().encode(content).length) {
  return { target: { files: [{ name, size, arrayBuffer: async () => new TextEncoder().encode(content).buffer }], value: "" } } as unknown as Event;
}
afterEach(() => { vi.unstubAllGlobals(); TestBed.resetTestingModule(); });
describe("Document upload confirmation UI", () => {
  it("does not upload or list automatically before the library is opened", () => {
    const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher); setup(); expect(fetcher).not.toHaveBeenCalled();
  });
  it("presents a descriptive native disclosure and keeps the document library closed by default", () => {
    const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
    const { root } = setup();
    const details = root.querySelector<HTMLDetailsElement>(".library-panel")!;
    const summary = details.querySelector("summary")!;
    expect(details.open).toBe(false);
    expect(summary.querySelector("strong")?.textContent?.trim()).toBe("Мои документы");
    expect(summary.textContent).toContain("Markdown и TXT");
    expect(summary.querySelector("svg")?.closest("[aria-hidden=true]")).not.toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("exposes an accessible file picker button and delegates its activation to the native file input", () => {
    const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
    const { component, fixture, root } = setup();
    const button = root.querySelector<HTMLButtonElement>(".document-picker")!;
    const input = root.querySelector<HTMLInputElement>("#document-file")!;
    expect(button).not.toBeNull();
    expect(button.textContent?.trim()).toBe("Выбрать документ");
    expect(button.type).toBe("button");
    expect(input.hidden).toBe(true);
    const openPicker = vi.spyOn(input, "click").mockImplementation(() => {});
    button.click();
    expect(openPicker).toHaveBeenCalledOnce();
    expect(fetcher).not.toHaveBeenCalled();
    component.busy.set(true); fixture.detectChanges();
    expect(button.disabled).toBe(true); expect(input.disabled).toBe(true);
    button.click(); expect(openPicker).toHaveBeenCalledOnce();
  });
  it("previews escaped text without indexing and confirms only explicitly", async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify(preview)))
      .mockResolvedValueOnce(new Response(JSON.stringify(preview))).mockResolvedValueOnce(new Response(JSON.stringify([entry])));
    vi.stubGlobal("fetch", fetcher);
    const { component, fixture, root } = setup(); await component.select(selection()); fixture.detectChanges();
    expect(fetcher).toHaveBeenCalledTimes(1); expect(fetcher.mock.calls[0]![0]).toContain("/preview");
    expect(root.querySelector("pre")?.textContent).toContain("<img"); expect(root.querySelector("img")).toBeNull();
    await component.confirm(); fixture.detectChanges();
    expect(fetcher.mock.calls[1]![0]).toContain("/confirm");
    expect(JSON.parse(fetcher.mock.calls[1]![1].body).revision).toBe(revision);
    expect(component.preview()).toBeNull(); expect(component.entries()).toHaveLength(1);
  });
  it("rejects unsupported and oversized files before a request", async () => {
    const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher); const { component } = setup();
    await component.select(selection("notes.pdf")); expect(component.message()).toContain(".md");
    await component.select(selection("notes.txt", TEXT_UPLOAD_MAX_BYTES + 1)); expect(fetcher).not.toHaveBeenCalled();
  });
  it("cancels a preview without publishing it", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify(preview))); vi.stubGlobal("fetch", fetcher);
    const { component } = setup(); await component.select(selection()); component.discard(); await component.confirm();
    expect(fetcher).toHaveBeenCalledTimes(1); expect(component.preview()).toBeNull();
  });
  it("retains a failed confirmation for retry and shows a safe message", async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify(preview))).mockResolvedValueOnce(new Response("private exception", { status: 500 }));
    vi.stubGlobal("fetch", fetcher); const { component } = setup(); await component.select(selection()); await component.confirm();
    expect(component.preview()).not.toBeNull(); expect(component.message()).not.toContain("private"); expect(component.busy()).toBe(false);
  });
  it("refreshes the indexed document list through the visible update button", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify([entry])));
    vi.stubGlobal("fetch", fetcher);
    const { fixture, component, root } = setup();
    const button = root.querySelector<HTMLButtonElement>(".library-refresh")!;
    expect(button.textContent?.trim()).toBe("Обновить список");
    button.click();
    await vi.waitFor(() => expect(component.entries()).toEqual([entry]));
    fixture.detectChanges();
    expect(fetcher).toHaveBeenCalledOnce();
    expect(fetcher.mock.calls[0]![0]).toContain("/list");
    expect(root.querySelector(".library-list")?.textContent).toContain("nebula.md");
    expect(root.querySelector(".library-entry-badge.active")?.textContent).toContain("Участвует в поиске");
  });
  it("disables a document and refreshes its actual server state", async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(new Response('{"ok":true}')).mockResolvedValueOnce(new Response(JSON.stringify([{ ...entry, active: false }])));
    vi.stubGlobal("fetch", fetcher); const { component } = setup(); await component.disable(entry);
    expect(fetcher.mock.calls[0]![0]).toContain("/disable"); expect(component.entries()[0]?.active).toBe(false);
  });
});
