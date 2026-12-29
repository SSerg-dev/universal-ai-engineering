import { Buffer } from "node:buffer";
import { isMainThread, parentPort, workerData } from "node:worker_threads";
import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";

import type { SourceLocation } from "../../domain/document-library-contracts.js";

type BinaryFormat = "pdf" | "docx";
type ExtractionCode = "UPLOAD_INVALID" | "UPLOAD_RESOURCE_LIMIT" | "UPLOAD_OCR_REQUIRED";

class ExtractionFailure extends Error {
  constructor(readonly code: ExtractionCode, cause?: unknown) { super(code, cause === undefined ? undefined : { cause }); }
}

function titleFromFileName(fileName: string) {
  const title = fileName.replace(/\.(?:pdf|docx)$/iu, "").trim().slice(0, 120);
  if (!title) throw new ExtractionFailure("UPLOAD_INVALID");
  return title;
}

function appendLocated(parts: string[], locations: SourceLocation[], label: string, kind: "page" | "paragraph", value: string) {
  if (parts.length) parts.push("\n\n");
  const start = parts.join("").length;
  parts.push(value);
  locations.push({ kind, label, start, end: start + value.length });
  if (locations.length > 1000 || parts.join("").length > 64000) throw new ExtractionFailure("UPLOAD_RESOURCE_LIMIT");
}

async function extractPdf(bytes: Uint8Array, fileName: string) {
  const pdf = await getDocumentProxy(bytes, { maxImageSize: 16_777_216, useWorkerFetch: false });
  try {
    if (pdf.numPages < 1 || pdf.numPages > 80) throw new ExtractionFailure("UPLOAD_RESOURCE_LIMIT");
    const extracted = await extractText(pdf);
    const pages = Array.isArray(extracted.text) ? extracted.text : [extracted.text];
    const parts: string[] = [], sourceLocations: SourceLocation[] = [];
    for (let index = 0; index < pages.length; index += 1) {
      const text = pages[index]!.replace(/\r\n?/gu, "\n").trim();
      if (!text) continue;
      appendLocated(parts, sourceLocations, `Page ${index + 1}`, "page", `## Page ${index + 1}\n\n${text}`);
    }
    if (!sourceLocations.length) throw new ExtractionFailure("UPLOAD_OCR_REQUIRED");
    return { text: parts.join(""), suggestedTitle: titleFromFileName(fileName), sourceLocations };
  } finally { await (pdf as unknown as { loadingTask: { destroy(): Promise<void> } }).loadingTask.destroy(); }
}

async function extractDocx(bytes: Uint8Array, fileName: string) {
  const result = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
  if (result.messages.some(({ type }) => type === "error")) throw new ExtractionFailure("UPLOAD_INVALID");
  const paragraphs = result.value.replace(/\r\n?/gu, "\n").split(/\n{2,}/u).map((value) => value.trim()).filter(Boolean);
  if (!paragraphs.length) throw new ExtractionFailure("UPLOAD_INVALID");
  const parts: string[] = [], sourceLocations: SourceLocation[] = [];
  for (let index = 0; index < paragraphs.length; index += 1) {
    appendLocated(parts, sourceLocations, `Paragraph ${index + 1}`, "paragraph", paragraphs[index]!);
  }
  return { text: parts.join(""), suggestedTitle: paragraphs[0]!.slice(0, 120) || titleFromFileName(fileName), sourceLocations };
}

export async function extractBinaryDocument(format: BinaryFormat, bytes: Uint8Array, fileName: string) {
  try {
    return format === "pdf" ? await extractPdf(bytes, fileName) : await extractDocx(bytes, fileName);
  } catch (error) {
    if (error instanceof ExtractionFailure) throw error;
    throw new ExtractionFailure("UPLOAD_INVALID", error);
  }
}

if (!isMainThread) {
  void (async () => {
    try {
      const data = workerData as { format: BinaryFormat; fileName: string; bytes: Uint8Array };
      const result = await extractBinaryDocument(data.format, data.bytes, data.fileName);
      parentPort?.postMessage({ ok: true, ...result });
    } catch (error) {
      parentPort?.postMessage({ ok: false, code: error instanceof ExtractionFailure ? error.code : "UPLOAD_INVALID" });
    }
  })();
}
