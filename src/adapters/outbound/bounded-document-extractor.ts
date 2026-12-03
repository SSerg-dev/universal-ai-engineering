import { Buffer } from "node:buffer";
import { Worker } from "node:worker_threads";
import { z } from "zod";

import type { DocumentExtractionPort, ExtractedUpload } from "../../application/ports/document-extraction-port.js";
import { BINARY_UPLOAD_MAX_BYTES, DocumentLibraryError, SourceLocationSchema, TEXT_UPLOAD_MAX_BYTES,
  UploadFileSchema, UploadFormatSchema } from "../../domain/document-library-contracts.js";

const EXTRACTION_TIMEOUT_MS = 5_000;
const WorkerSuccessSchema = z.strictObject({
  ok: z.literal(true), text: z.string().min(1).max(64000), suggestedTitle: z.string().min(1).max(120),
  sourceLocations: z.array(SourceLocationSchema).min(1).max(1000),
});
const WorkerFailureSchema = z.strictObject({
  ok: z.literal(false), code: z.enum(["UPLOAD_INVALID", "UPLOAD_RESOURCE_LIMIT", "UPLOAD_OCR_REQUIRED"]),
});
const WorkerResponseSchema = z.discriminatedUnion("ok", [WorkerSuccessSchema, WorkerFailureSchema]);

type WorkerFactory = (url: URL, options: ConstructorParameters<typeof Worker>[1]) => Pick<Worker, "once" | "removeAllListeners" | "terminate">;

function decode(raw: unknown) {
  try {
    const file = UploadFileSchema.parse(raw);
    const extension = file.fileName.match(/\.([^.]+)$/u)?.[1]?.toLowerCase();
    const format = UploadFormatSchema.parse(extension);
    const buffer = Buffer.from(file.base64, "base64");
    if (buffer.length === 0 || buffer.toString("base64") !== file.base64) throw new Error();
    const limit = format === "md" || format === "txt" ? TEXT_UPLOAD_MAX_BYTES : BINARY_UPLOAD_MAX_BYTES;
    if (buffer.length > limit) throw new DocumentLibraryError("UPLOAD_RESOURCE_LIMIT");
    if (format === "pdf" && !buffer.subarray(0, 5).equals(Buffer.from("%PDF-"))) throw new Error();
    if (format === "docx" && !(buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04)) throw new Error();
    return { file, format, buffer };
  } catch (error) {
    if (error instanceof DocumentLibraryError) throw error;
    throw new DocumentLibraryError("UPLOAD_INVALID");
  }
}

function textExtraction(file: z.infer<typeof UploadFileSchema>, buffer: Buffer): ExtractedUpload {
  try {
    const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(buffer)
      .replace(/^\uFEFF/u, "").replace(/\r\n?/gu, "\n");
    if (!text.trim() || !text.isWellFormed() || text.includes("\0") || text.length > 64000) throw new Error();
    return { file, text, bytes: buffer.length, sourceLocations: [{ kind: "document", label: "Document", start: 0, end: text.length }] };
  } catch { throw new DocumentLibraryError("UPLOAD_INVALID"); }
}

export class BoundedDocumentExtractor implements DocumentExtractionPort {
  readonly #workerFactory: WorkerFactory;
  readonly #timeoutMs: number;

  constructor(options: { workerFactory?: WorkerFactory; timeoutMs?: number } = {}) {
    this.#workerFactory = options.workerFactory ?? ((url, workerOptions) => new Worker(url, workerOptions));
    this.#timeoutMs = z.number().int().min(1).max(EXTRACTION_TIMEOUT_MS).parse(options.timeoutMs ?? EXTRACTION_TIMEOUT_MS);
  }

  async extract(raw: unknown, signal: AbortSignal): Promise<ExtractedUpload> {
    signal.throwIfAborted();
    const { file, format, buffer } = decode(raw);
    if (format === "md" || format === "txt") return textExtraction(file, buffer);

    const bytes = Uint8Array.from(buffer);
    const worker = this.#workerFactory(new URL("./document-extraction-worker.js", import.meta.url), {
      workerData: { format, fileName: file.fileName, bytes }, transferList: [bytes.buffer],
      resourceLimits: { maxOldGenerationSizeMb: 96, maxYoungGenerationSizeMb: 16, stackSizeMb: 4 },
    });
    return new Promise<ExtractedUpload>((resolve, reject) => {
      let settled = false;
      const finish = (work: () => void) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        signal.removeEventListener("abort", abort);
        worker.removeAllListeners();
        void worker.terminate();
        work();
      };
      const abort = () => finish(() => reject(signal.reason));
      const timer = setTimeout(() => finish(() => reject(new DocumentLibraryError("UPLOAD_EXTRACTION_TIMEOUT"))), this.#timeoutMs);
      signal.addEventListener("abort", abort, { once: true });
      worker.once("message", (message: unknown) => {
        const parsed = WorkerResponseSchema.safeParse(message);
        if (!parsed.success) return finish(() => reject(new DocumentLibraryError("UPLOAD_INVALID")));
        const data = parsed.data;
        if (data.ok === false) return finish(() => reject(new DocumentLibraryError(data.code)));
        finish(() => resolve({ file, bytes: buffer.length, text: data.text,
          suggestedTitle: data.suggestedTitle, sourceLocations: data.sourceLocations }));
      });
      worker.once("error", () => finish(() => reject(new DocumentLibraryError("UPLOAD_RESOURCE_LIMIT"))));
      worker.once("exit", (code) => { if (code !== 0) finish(() => reject(new DocumentLibraryError("UPLOAD_RESOURCE_LIMIT"))); });
    });
  }
}
