import { EventEmitter } from "node:events";
import { describe, expect, it, vi } from "vitest";

import { BoundedDocumentExtractor } from "../../server/src/adapters/outbound/bounded-document-extractor.js";
import { extractBinaryDocument } from "../../server/src/adapters/outbound/document-extraction-worker.js";

const docxBase64 = "UEsDBBQAAAAIAC6Zel02V97cpAAAABgBAAALAAAAX3JlbHMvLnJlbHONz7EKwjAUBdBfCW83aR1EpGkXEbpK/YCQvLbBJC8kUevfuzhYcXC9XM7lNt3iHbtjypaChJpXwDBoMjZMEi7DabOHrm3O6FSxFPJsY2aLdyFLmEuJByGyntGrzCliWLwbKXlVMqc0iaj0VU0otlW1E+nTgLXJeiMh9aYGNjwj/mPTOFqNR9I3j6H8mPhqABtUmrBIeFAywrxjvngHom3E6mL7AlBLAwQUAAAACAAumXpdSbhvH7cAAAANAQAAEQAAAHdvcmQvZG9jdW1lbnQueG1sbY/BCsIwDIZfpfTuOkVExjbBg+BFRfQBZhtnoW1GUt18e+kU9ODlC/x8SfjL1eCdeACxxVDJaZZLAUGjsaGt5Pm0mSzlqi77wqC+ewhRDN4FLvpK3mLsCqVY38A3nGEHYfDuiuSbyBlSq3ok0xFqYLah9U7N8nyhfGODTCcvaJ5pdgmUEOsdXO6uEQQaH0DPUqUwkUaO6q9//IhCowFhWeyP6+1pMp9lf1cZdDyQGoP3e/WtVr8AUEsDBBQAAAAIAC6Zel3MVIwQ4QAAAJwBAAATAAAAW0NvbnRlbnRfVHlwZXNdLnhtbH2QTU7DMBCFr2J5i2KHLhBCSbqAsgQW5QCWM0ks7BnLMw3h9iht6QIV1u/ne3rNdklRzVA4ELb61tRaAXrqA46tft8/V/d62zX7rwyslhSRWz2J5Adr2U+QHBvKgEuKA5XkhA2V0WbnP9wIdlPXd9YTCqBUsnbornmCwR2iqN0igCdsgchaPZ6MK6vVLucYvJNAaGfsf1GqM8EUiEcPTyHzzZKitlcJq/I34Jx7naGU0IN6c0VeXIJW208qve3JHxKgmP9rruykYQgeLvm1LRfywBxwTNFclOQC/uy3x7u7b1BLAQIUABQAAAAIAC6Zel02V97cpAAAABgBAAALAAAAAAAAAAAAAAAAAAAAAABfcmVscy8ucmVsc1BLAQIUABQAAAAIAC6Zel1JuG8ftwAAAA0BAAARAAAAAAAAAAAAAAAAAM0AAAB3b3JkL2RvY3VtZW50LnhtbFBLAQIUABQAAAAIAC6Zel3MVIwQ4QAAAJwBAAATAAAAAAAAAAAAAAAAALMBAABbQ29udGVudF9UeXBlc10ueG1sUEsFBgAAAAADAAMAuQAAAMUCAAAAAA==";

function pdfBytes(text?: string) {
  const stream = text ? `BT /F1 12 Tf 72 720 Td (${text}) Tj ET` : "q Q";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let body = "%PDF-1.4\n", offset = body.length;
  const offsets = [0];
  objects.forEach((object, index) => { offsets.push(offset); const entry = `${index + 1} 0 obj\n${object}\nendobj\n`; body += entry; offset += entry.length; });
  const xref = offset;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.slice(1).map((value) => `${String(value).padStart(10, "0")} 00000 n `).join("\n")}\n`;
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new TextEncoder().encode(body);
}

function fakeWorker() {
  const events = new EventEmitter();
  return Object.assign(events, { terminate: vi.fn(async () => 0) });
}

describe("Bounded binary document extraction", () => {
  it("extracts PDF text with page locations and rejects an image-only text layer", async () => {
    const result = await extractBinaryDocument("pdf", pdfBytes("Nebula recovery ORBIT-42"), "nebula.pdf");
    expect(result.text).toContain("ORBIT-42");
    expect(result.sourceLocations).toEqual([{ kind: "page", label: "Page 1", start: 0, end: result.text.length }]);
    await expect(extractBinaryDocument("pdf", pdfBytes(), "scan.pdf")).rejects.toMatchObject({ code: "UPLOAD_OCR_REQUIRED" });
  });

  it("extracts DOCX raw paragraphs without producing HTML", async () => {
    const result = await extractBinaryDocument("docx", Buffer.from(docxBase64, "base64"), "recovery.docx");
    expect(result.text).toBe("Nebula recovery\n\nRecovery code is ORBIT-42.");
    expect(result.sourceLocations.map(({ label }) => label)).toEqual(["Paragraph 1", "Paragraph 2"]);
    expect(result.text).not.toContain("<w:");
  });

  it("validates worker output and transfers a bounded binary request", async () => {
    const worker = fakeWorker();
    const extractor = new BoundedDocumentExtractor({ workerFactory: (_url, options) => {
      expect(options?.resourceLimits?.maxOldGenerationSizeMb).toBe(96);
      queueMicrotask(() => worker.emit("message", { ok: true, text: "## Page 1\n\nORBIT-42", suggestedTitle: "Nebula",
        sourceLocations: [{ kind: "page", label: "Page 1", start: 0, end: 22 }] }));
      return worker as never;
    } });
    const result = await extractor.extract({ fileName: "nebula.pdf", base64: Buffer.from(pdfBytes("x")).toString("base64") }, AbortSignal.timeout(1000));
    expect(result.suggestedTitle).toBe("Nebula"); expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it("terminates a stalled worker and rejects malformed signatures before spawning", async () => {
    const worker = fakeWorker(), factory = vi.fn(() => worker as never);
    const extractor = new BoundedDocumentExtractor({ workerFactory: factory, timeoutMs: 10 });
    await expect(extractor.extract({ fileName: "nebula.pdf", base64: Buffer.from("%PDF-stalled").toString("base64") }, AbortSignal.timeout(1000)))
      .rejects.toMatchObject({ code: "UPLOAD_EXTRACTION_TIMEOUT" });
    expect(worker.terminate).toHaveBeenCalledOnce();
    await expect(extractor.extract({ fileName: "wrong.pdf", base64: Buffer.from("not-pdf").toString("base64") }, AbortSignal.timeout(1000)))
      .rejects.toMatchObject({ code: "UPLOAD_INVALID" });
    expect(factory).toHaveBeenCalledTimes(1);
  });
});
