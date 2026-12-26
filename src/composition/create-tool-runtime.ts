import { JsonlJournal } from "../adapters/outbound/jsonl-journal.js";
import { MarkdownSearchDocs } from "../adapters/outbound/markdown-search-docs.js";
import { RegisteredTeachingModel } from "../adapters/outbound/registered-teaching-model.js";
import { SystemClock } from "../adapters/outbound/system-clock.js";
import { SystemIdGenerator } from "../adapters/outbound/system-id-generator.js";
import { createRegisteredRunAgentUseCase } from "../application/run-registered-agent.js";
import { ToolRegistry } from "../application/tool-registry.js";
import { createDocumentationReader, createDocumentationSearch } from "./documentation-tools.js";
import type { CreateRuntimeOptions, Runtime } from "./create-runtime.js";

export async function createToolRuntime(options: CreateRuntimeOptions): Promise<Runtime> {
  const documents = await MarkdownSearchDocs.load({ root: options.fixtureRoot });
  const tools = new ToolRegistry([
    createDocumentationSearch(documents),
    createDocumentationReader(documents),
  ]);
  return {
    runAgent: createRegisteredRunAgentUseCase({
      model: new RegisteredTeachingModel(), tools,
      journal: new JsonlJournal({ root: options.journalRoot }),
      clock: new SystemClock(), ids: new SystemIdGenerator(),
      policy: { timeoutMs: 5_000, terminalEvidenceTimeoutMs: 250, maxModelCalls: 2, maxToolCalls: 1 },
      toolPolicy: { allowedTools: new Set(["search_docs", "read_doc"]), timeoutMs: 1_000 },
    }),
  };
}
