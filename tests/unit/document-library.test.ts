import { describe, expect, it, vi } from "vitest";
import { BoundedDocumentExtractor } from "../../server/src/adapters/outbound/bounded-document-extractor.js";
import { Sha256ContentIdentity } from "../../server/src/adapters/outbound/sha256-content-identity.js";
import { FixtureHashEmbedding } from "../../server/src/adapters/outbound/fixture-hash-embedding.js";
import { createDocumentLibrary, prepareUpload } from "../../server/src/application/document-library.js";
import { UploadPreviewSchema } from "../../server/src/domain/document-library-contracts.js";

const identity = new Sha256ContentIdentity(), embeddings = new FixtureHashEmbedding(), extractor = new BoundedDocumentExtractor();
const manifest = { indexId: "uploads", embedding: embeddings.profile, chunker: "utf16-v1" } as const;
const file = (text = "# Nebula\n\nNebula recovery code is ORBIT-42.", fileName = "nebula.md") =>
  ({ fileName, base64: Buffer.from(text).toString("base64") });
const signal = () => AbortSignal.timeout(1000);
const prepare = async (raw: unknown) => prepareUpload(await extractor.extract(raw, signal()), manifest, identity);

describe("Explicit document preparation and confirmation", () => {
  it("preserves original bytes separately and previews canonical LF text", async () => {
    const source = file("\uFEFF# Nebula\r\n\r\nRecovery\r\n"), result = await prepare(source);
    expect(result.document.content).toBe("# Nebula\n\nRecovery\n");
    expect(result.document.documentId).toBe(`upload-${identity.digest(result.document.content)}`);
    expect(result.sourceLocations).toEqual([{ kind: "document", label: "Document", start: 0, end: result.document.content.length }]);
  });
  it("accepts TXT and headingless Markdown and exposes its generated heading", async () => {
    expect((await prepare(file("Nebula recovery\nUse ORBIT-42.", "notes.txt"))).document.content)
      .toBe("# Nebula recovery\n\nNebula recovery\nUse ORBIT-42.");
    expect((await prepare(file("Recovery notes", "notes.md"))).document.title).toBe("Recovery notes");
  });
  it.each([file("", "empty.txt"), file(" \n", "blank.md"), file("bad\0text"), file("Hello", "../notes.md"),
    file("Hello", "notes.exe"), file("a".repeat(64000), "large.txt"), { fileName: "bad.md", base64: "/w==" },
    { fileName: "bad.md", base64: "!!!!" }, file("x".repeat(262145), "too-big.txt")])
  ("rejects invalid original without a searchable write %#", async (raw) => {
    await expect(prepare(raw)).rejects.toThrow();
  });
  it("deduplicates canonical text independently of uploaded filename", async () => {
    expect((await prepare(file())).document).toEqual((await prepare(file(undefined, "renamed.md"))).document);
  });
  it("does no storage work on preview and rejects changed confirmation", async () => {
    const publishUpload = vi.fn(), store = { publishUpload, listUploads: vi.fn(), readUpload: vi.fn(), disableUpload: vi.fn() };
    const repository = { replaceDocument: vi.fn(), search: vi.fn(), resolve: vi.fn() };
    const library = createDocumentLibrary({ manifest, identity, embeddings, repository, store, extractor });
    const draft = UploadPreviewSchema.parse(await library.preview(file(), signal()));
    expect(publishUpload).not.toHaveBeenCalled();
    await expect(library.confirm({ ...file("# Changed\n\nDifferent"), revision: draft.document.revision }, signal()))
      .rejects.toMatchObject({ code: "UPLOAD_CONFIRMATION_MISMATCH" });
    expect(publishUpload).not.toHaveBeenCalled();
    await library.confirm({ ...file(), revision: draft.document.revision }, signal());
    expect(publishUpload).toHaveBeenCalledTimes(1); expect(repository.replaceDocument).not.toHaveBeenCalled();
    expect(publishUpload.mock.calls[0]?.[4]).toEqual(draft.sourceLocations);
  });
  it("does not publish an unembeddable source or a cancelled operation", async () => {
    const store = { publishUpload: vi.fn(), listUploads: vi.fn(), readUpload: vi.fn(), disableUpload: vi.fn() };
    const repository = { replaceDocument: vi.fn(), search: vi.fn(), resolve: vi.fn() };
    const library = createDocumentLibrary({ manifest, identity, embeddings, repository, store, extractor });
    const raw = file("!!!", "punctuation.txt"), draft = UploadPreviewSchema.parse(await library.preview(raw, signal()));
    await expect(library.confirm({ ...raw, revision: draft.document.revision }, signal())).rejects.toThrow();
    const valid = UploadPreviewSchema.parse(await library.preview(file(), signal()));
    await expect(library.confirm({ ...file(), revision: valid.document.revision }, AbortSignal.abort())).rejects.toThrow();
    expect(store.publishUpload).not.toHaveBeenCalled();
  });
});
