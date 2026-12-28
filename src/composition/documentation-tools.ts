import { defineTool } from "../application/tool-registry.js";
import type { MarkdownSearchDocs } from "../adapters/outbound/markdown-search-docs.js";
import { SearchDocsInputSchema, SearchDocsOutputSchema } from "../domain/agent-contracts.js";
import { ReadDocInputSchema, ReadDocOutputSchema } from "../domain/tool-contracts.js";

export function createDocumentationSearch(documents: MarkdownSearchDocs) {
  return defineTool({
    name: "search_docs",
    description: "Search the controlled documentation snapshot",
    inputSchema: SearchDocsInputSchema,
    outputSchema: SearchDocsOutputSchema,
    execute: (input, signal) => documents.search(input, signal),
    sources: (output) => output.matches.map(({ documentId, title }) => ({ documentId, title })),
  });
}

export function createDocumentationReader(documents: MarkdownSearchDocs) {
  return defineTool({
    name: "read_doc",
    description: "Read one controlled document by ID",
    inputSchema: ReadDocInputSchema,
    outputSchema: ReadDocOutputSchema,
    execute: (input, signal) => documents.read(input, signal),
    sources: (output) => output.document === null ? [] : [{
      documentId: output.document.documentId, title: output.document.title,
    }],
  });
}
