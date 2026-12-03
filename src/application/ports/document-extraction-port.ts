import type { SourceLocation } from "../../domain/document-library-contracts.js";
import type { UploadFile } from "./document-library-port.js";

export interface ExtractedUpload {
  readonly file: UploadFile;
  readonly text: string;
  readonly bytes: number;
  readonly suggestedTitle?: string;
  readonly sourceLocations: readonly SourceLocation[];
}

export interface DocumentExtractionPort {
  extract(raw: unknown, signal: AbortSignal): Promise<ExtractedUpload>;
}
