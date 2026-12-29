import { resolve } from "node:path";

import type { FastifyInstance } from "fastify";

import { buildHttpApp } from "../adapters/inbound/http.js";
import { createIterationRuntime } from "./create-iteration-runtime.js";
import { DomainCompositionError } from "./create-approved-domain-runtime.js";
import { selectApprovedDomain } from "./select-approved-domain.js";
import { createOfflineTaskAnalyzer } from "./create-offline-task-analyzer.js";

export interface StartServerOptions {
  readonly documentLibrary?: boolean;
  readonly fixtureRoot?: string;
  readonly host?: string;
  readonly journalRoot?: string;
  readonly port?: number;
  readonly iteration?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  readonly domainId?: string;
  readonly domainApproval?: unknown;
  readonly domainApprovalPublicKey?: string;
  readonly mcpConsent?: "read_doc";
  readonly databaseUrl?: string;
  readonly indexId?: string;
  readonly telemetryRoot?: string;
  readonly reportRoot?: string;
  readonly exportRoot?: string;
}

export async function startTaskAnalyzerServer(port = 3_000): Promise<FastifyInstance> {
  const app = buildHttpApp({ taskAnalyzer: await createOfflineTaskAnalyzer() });
  await app.listen({ host: "127.0.0.1", port });
  return app;
}

export async function startServer(
  options: StartServerOptions = {},
): Promise<FastifyInstance> {
  const roots = {
    fixtureRoot: options.fixtureRoot ?? resolve(process.cwd(), "fixtures", "docs"),
    journalRoot: options.journalRoot ?? resolve(process.cwd(), ".uaos", "journal"),
  };
  const useDomain = options.domainId !== undefined || options.domainApproval !== undefined || options.domainApprovalPublicKey !== undefined;
  if (useDomain && options.iteration !== undefined) throw new DomainCompositionError("DOMAIN_SELECTION_INVALID");
  const runtime = useDomain
    ? await selectApprovedDomain({ ...roots, selectedId: options.domainId, approval: options.domainApproval, approvalPublicKey: options.domainApprovalPublicKey })
    : await createIterationRuntime({
      ...roots,
      ...(options.documentLibrary === undefined ? {} : { documentLibrary: options.documentLibrary }),
      iteration: options.iteration,
      mcpConsent: options.mcpConsent,
      databaseUrl: options.databaseUrl,
      indexId: options.indexId,
      ...(options.telemetryRoot === undefined ? {} : { telemetryRoot: options.telemetryRoot }),
      ...(options.reportRoot === undefined ? {} : { reportRoot: options.reportRoot }),
      ...(options.exportRoot === undefined ? {} : { exportRoot: options.exportRoot }),
    });
  const app = buildHttpApp({ ...runtime, taskAnalyzer: await createOfflineTaskAnalyzer() });

  await app.listen({
    host: options.host ?? "127.0.0.1",
    port: options.port ?? 3_000,
  });
  return app;
}
