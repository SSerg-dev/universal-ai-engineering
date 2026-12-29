import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";

import type { RunAgentUseCase } from "../../application/run-agent.js";
import type { RunAgentResult } from "../../domain/agent-contracts.js";
import type { ResolveCitationUseCase } from "../../application/resolve-citation.js";
import { RetrievalBoundaryError } from "../../domain/retrieval-contracts.js";
import type { ConversationCommandHandler } from "../../application/conversation-command.js";
import { StateBoundaryError, type StateBoundaryCode } from "../../domain/state-contracts.js";
import type { RunStreamPort } from "../../application/ports/stream-port.js";
import { registerStreamRoutes } from "./http-streams.js";
import { registerDocumentRoutes } from "./http-documents.js";
import type { DocumentLibraryPort } from "../../application/ports/document-library-port.js";
import { GuardBoundaryError, GuardCommandSuccessSchema, type GuardBoundaryCode, type GuardCommandSuccess } from "../../domain/guard-contracts.js";
import type { ActiveDomain } from "../../composition/create-approved-domain-runtime.js";
import { z } from "zod";
import type { TaskAnalysisResult } from "../../application/analyze-task.js";
import { activeDomainTag, type ActiveDomainResponse } from "../../domain/workbench-contracts.js";

const HTTP_BODY_LIMIT_BYTES = 16 * 1024;
const TaskBlueprintRequestSchema = z.strictObject({ task: z.string().max(2048) });

export interface BuildHttpAppOptions {
  readonly domain?: ActiveDomain;
  readonly documents?: DocumentLibraryPort;
  readonly runAgent?: RunAgentUseCase;
  readonly activeDomain?: ActiveDomainResponse;
  readonly taskAnalyzer?: { analyze(input: unknown, signal?: AbortSignal): Promise<TaskAnalysisResult> };
  readonly resolveCitation?: ResolveCitationUseCase;
  readonly conversationCommand?: ConversationCommandHandler;
  readonly streams?: RunStreamPort;
  readonly guardCommand?: (input: unknown, signal?: AbortSignal) => Promise<GuardCommandSuccess>;
}

function stateStatus(code: StateBoundaryCode): number {
  switch (code) {
    case "STATE_INPUT_INVALID": case "RETENTION_INVALID": return 400;
    case "CONVERSATION_NOT_FOUND": case "MEMORY_NOT_FOUND": return 404;
    case "CONVERSATION_EXPIRED": return 410;
    case "VERSION_CONFLICT": case "CONVERSATION_BUSY": case "REQUEST_KEY_REUSED":
    case "TURN_INTERRUPTED": case "TURN_FENCED": case "STATE_CAPACITY_EXCEEDED": return 409;
    default: return 500;
  }
}

function guardStatus(code: GuardBoundaryCode): number {
  switch (code) {
    case "GUARD_INPUT_INVALID": return 400;
    case "GUARD_ACTION_NOT_FOUND": return 404;
    case "GUARD_DENIED": case "GUARD_APPROVAL_REQUIRED": case "GUARD_EXPORT_DISABLED": return 403;
    case "GUARD_EXPIRED": return 410;
    case "GUARD_CAPACITY_EXCEEDED": return 429;
    case "GUARD_REQUEST_REUSED": case "GUARD_VERSION_CONFLICT": case "GUARD_DIGEST_MISMATCH": case "GUARD_POLICY_CHANGED":
    case "GUARD_BUSY": case "GUARD_FENCED": case "GUARD_UNCERTAIN": case "GUARD_EXPORT_MISMATCH": return 409;
    case "GUARD_PREPARATION_FAILED": case "GUARD_EXPORT_LIMIT": return 422;
    case "GUARD_CANCELLED": return 499;
    default: return 500;
  }
}

async function bindCallerSignal(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const controller = new AbortController();
  request.setDecorator("agentRunSignal", controller.signal);
  // A complete request body may close while its response is still being computed.
  const onRequestClose = () => { if (!request.raw.complete) controller.abort(); };
  const cleanup = () => {
    request.raw.removeListener("close", onRequestClose);
    reply.raw.removeListener("close", onResponseClose);
    reply.raw.removeListener("finish", cleanup);
  };
  const onResponseClose = () => {
    if (!reply.raw.writableFinished) controller.abort();
    cleanup();
  };
  request.raw.once("close", onRequestClose);
  reply.raw.once("close", onResponseClose);
  reply.raw.once("finish", cleanup);
}

function resultStatus(result: RunAgentResult): number {
  if (result.ok) return 200;

  switch (result.error.code) {
    case "INVALID_REQUEST":
      return 400;
    case "TIMEOUT":
      return 408;
    case "INVALID_MODEL_ACTION":
    case "INVALID_TRANSITION":
    case "LIMIT_EXCEEDED":
      return 422;
    case "CANCELLED":
      return 499;
    case "JOURNAL_FAILURE":
    case "INTERNAL_ERROR":
      return 500;
    case "MODEL_FAILURE":
    case "TOOL_FAILURE":
      return 502;
  }
}

function transportStatus(error: unknown): 400 | 413 | 415 | 500 {
  const code =
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string"
      ? error.code
      : undefined;
  const statusCode =
    typeof error === "object" &&
    error !== null &&
    "statusCode" in error &&
    typeof error.statusCode === "number"
      ? error.statusCode
      : undefined;

  switch (code) {
    case "FST_ERR_CTP_BODY_TOO_LARGE":
      return 413;
    case "FST_ERR_CTP_INVALID_MEDIA_TYPE":
    case "FST_ERR_ROUTE_MISSING_CONTENT_TYPE":
      return 415;
    case "FST_ERR_CTP_EMPTY_JSON_BODY":
    case "FST_ERR_CTP_INVALID_JSON_BODY":
    case "FST_ERR_CTP_INVALID_CONTENT_LENGTH":
      return 400;
    default:
      return statusCode !== undefined && statusCode < 500 ? 400 : 500;
  }
}

function transportCode(status: 400 | 413 | 415 | 500): string {
  switch (status) {
    case 400:
      return "INVALID_HTTP_REQUEST";
    case 413:
      return "HTTP_BODY_TOO_LARGE";
    case 415:
      return "UNSUPPORTED_MEDIA_TYPE";
    case 500:
      return "HTTP_INTERNAL_ERROR";
  }
}

function transportMessage(status: 400 | 413 | 415 | 500): string {
  switch (status) {
    case 400:
      return "The HTTP request is invalid.";
    case 413:
      return "The HTTP request body exceeds 16384 bytes.";
    case 415:
      return "The HTTP request must use application/json.";
    case 500:
      return "The HTTP request could not be processed.";
  }
}

export function buildHttpApp(options: BuildHttpAppOptions): FastifyInstance {
  const app = Fastify({ bodyLimit: HTTP_BODY_LIMIT_BYTES, logger: false });
  app.decorateRequest("agentRunSignal", null);
  if (options.streams) registerStreamRoutes(app, options.streams);
  if (options.documents) registerDocumentRoutes(app, options.documents);

  app.removeContentTypeParser("text/plain");
  app.setErrorHandler((error, _request, reply) => {
    const status = transportStatus(error);
    return reply.status(status).send({
      ok: false,
      error: {
        code: transportCode(status),
        message: transportMessage(status),
      },
    });
  });
  app.setNotFoundHandler((_request, reply) =>
    reply.status(404).send({
      ok: false,
      error: {
        code: "HTTP_NOT_FOUND",
        message: "The HTTP route was not found.",
      },
    }),
  );

  const taskAnalyzer = options.taskAnalyzer;
  if (taskAnalyzer) {
    app.post("/api/v1/task-blueprints", {
      onRequest: [async (_request, reply) => { reply.header("Cache-Control", "no-store"); }, bindCallerSignal],
    }, async (request, reply) => {
      const body = TaskBlueprintRequestSchema.safeParse(request.body);
      if (!body.success) return reply.status(400).send({ ok: false, code: "INVALID_TASK" });
      const result = await taskAnalyzer.analyze(body.data.task, request.getDecorator<AbortSignal>("agentRunSignal"));
      if (result.ok) return reply.send(result);
      const status = { INVALID_TASK: 400, CANCELLED: 499, IDENTITY_FAILURE: 500, PROVIDER_FAILURE: 502, INVALID_PROVIDER_OUTPUT: 502 };
      return reply.status(status[result.code]).send(result);
    });
  }
  const activeDomain = options.activeDomain;
  if (activeDomain) {
    app.get("/api/v1/active-domain", async (_request, reply) =>
      reply.header("Cache-Control", "no-store").send(activeDomain));
  }

  const runAgent = options.runAgent;
  if (runAgent) app.post(
    "/api/v1/agent-runs",
    {
      onRequest: bindCallerSignal,
    },
    async (request, reply) => {
      const expectedDomain = request.headers["if-match"];
      if (expectedDomain !== undefined && (!activeDomain || expectedDomain !== activeDomainTag(activeDomain))) {
        return reply.status(412).send({ ok: false, error: {
          code: "ACTIVE_DOMAIN_CHANGED",
          message: "Reload the approved domain before execution.",
        } });
      }
      const result = await runAgent(
        request.body,
        request.getDecorator<AbortSignal>("agentRunSignal"),
      );
      if (options.domain) {
        reply.header("x-uaos-domain-id", options.domain.id);
        reply.header("x-uaos-domain-revision", options.domain.revision);
        reply.header("x-uaos-manifest-revision", options.domain.manifestRevision);
      }
      return reply.status(resultStatus(result)).send(result);
    },
  );

  const resolveCitation = options.resolveCitation;
  if (resolveCitation) {
    app.post("/api/v1/citations/resolve", { onRequest: bindCallerSignal }, async (request, reply) => {
      const signal = request.getDecorator<AbortSignal>("agentRunSignal");
      try {
        const passage = await resolveCitation(request.body, signal);
        if (passage === null) return reply.status(404).send({ ok: false, error: { code: "CITATION_NOT_FOUND", message: "The indexed citation was not found." } });
        return reply.status(200).send({ ok: true, passage });
      } catch (error) {
        if (signal.aborted) return reply.status(499).send({ ok: false, error: { code: "CANCELLED", message: "Citation resolution was cancelled." } });
        const invalid = error instanceof RetrievalBoundaryError && error.code === "CITATION_INVALID";
        return reply.status(invalid ? 400 : 500).send({ ok: false, error: {
          code: invalid ? "INVALID_CITATION" : "CITATION_FAILURE", message: "The indexed citation could not be resolved.",
        } });
      }
    });
  }

  const conversationCommand = options.conversationCommand;
  if (conversationCommand) {
    app.post("/api/v1/conversation-commands", { onRequest: bindCallerSignal }, async (request, reply) => {
      const signal = request.getDecorator<AbortSignal>("agentRunSignal");
      try { return reply.status(200).send(await conversationCommand(request.body, signal)); }
      catch (error) {
        const code = error instanceof StateBoundaryError ? error.code : "STATE_REPOSITORY_FAILURE";
        return reply.status(signal.aborted ? 499 : stateStatus(code)).send({ ok: false, error: {
          code: signal.aborted ? "CANCELLED" : code, message: "The conversation state operation could not be completed.",
        } });
      }
    });
  }

  const guardCommand = options.guardCommand;
  if (guardCommand) {
    app.post("/api/v1/guard-commands", { onRequest: bindCallerSignal }, async (request, reply) => {
      reply.header("Cache-Control", "no-store");
      try {
        const origin = request.headers.origin;
        if (origin !== undefined && origin !== `${request.protocol}://${request.headers.host}`) throw new GuardBoundaryError("GUARD_DENIED");
        const result = GuardCommandSuccessSchema.parse(await guardCommand(request.body, request.getDecorator<AbortSignal>("agentRunSignal")));
        return reply.status(200).send(result);
      } catch (error) {
        // Uncertainty must survive response cancellation; it is not a claim of no effect.
        const code = error instanceof GuardBoundaryError ? error.code : "GUARD_RESULT_INVALID";
        return reply.status(guardStatus(code)).send({ ok: false, error: { code, message: "The guarded operation could not be completed." } });
      }
    });
  }

  return app;
}
