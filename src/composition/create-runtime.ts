import { DeterministicTeachingModel } from "../adapters/outbound/deterministic-model.js";
import { JsonlJournal } from "../adapters/outbound/jsonl-journal.js";
import { MarkdownSearchDocs } from "../adapters/outbound/markdown-search-docs.js";
import { SystemClock } from "../adapters/outbound/system-clock.js";
import { SystemIdGenerator } from "../adapters/outbound/system-id-generator.js";
import {
  createRunAgentUseCase,
  type RunAgentUseCase,
} from "../application/run-agent.js";
import type { ResolveCitationUseCase } from "../application/resolve-citation.js";
import type { ConversationCommandHandler } from "../application/conversation-command.js";
import type { EvaluationReport } from "../domain/evaluation-contracts.js";
import type { ApprovedDomainEvaluationReport } from "../domain/approved-evaluation-contracts.js";
import type { TelemetryDiagnosis } from "../domain/telemetry-contracts.js";
import type { RunStreamPort } from "../application/ports/stream-port.js";
import type { GuardCommandSuccess } from "../domain/guard-contracts.js";
import type { ActiveDomain } from "./create-approved-domain-runtime.js";

export interface Runtime {
  readonly domain?: ActiveDomain;
  readonly documents?: import("../application/ports/document-library-port.js").DocumentLibraryPort;
  readonly runAgent: RunAgentUseCase;
  readonly resolveCitation?: ResolveCitationUseCase;
  readonly conversationCommand?: ConversationCommandHandler;
  readonly evaluate?: (signal?: AbortSignal) => Promise<EvaluationReport>;
  readonly evaluateApproved?: (signal?: AbortSignal) => Promise<ApprovedDomainEvaluationReport>;
  readonly inspect?: (traceId: unknown, signal?: AbortSignal) => Promise<TelemetryDiagnosis>;
  readonly streams?: RunStreamPort;
  readonly guardCommand?: (input: unknown, signal?: AbortSignal) => Promise<GuardCommandSuccess>;
}

export interface CreateRuntimeOptions {
  readonly fixtureRoot: string;
  readonly journalRoot: string;
}

export async function createRuntime(
  options: CreateRuntimeOptions,
): Promise<Runtime> {
  const searchDocs = await MarkdownSearchDocs.load({ root: options.fixtureRoot });

  return {
    runAgent: createRunAgentUseCase({
      model: new DeterministicTeachingModel(),
      searchDocs,
      journal: new JsonlJournal({ root: options.journalRoot }),
      clock: new SystemClock(),
      ids: new SystemIdGenerator(),
      policy: {
        timeoutMs: 5_000,
        terminalEvidenceTimeoutMs: 250,
        maxModelCalls: 2,
        maxToolCalls: 1,
      },
    }),
  };
}
