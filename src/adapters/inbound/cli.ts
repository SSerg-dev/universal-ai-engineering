#!/usr/bin/env node

import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

import type { RunAgentUseCase } from "../../application/run-agent.js";
import type { Runtime } from "../../composition/create-runtime.js";
import { createIterationRuntime } from "../../composition/create-iteration-runtime.js";
import { DomainCompositionError } from "../../composition/create-approved-domain-runtime.js";
import { selectApprovedDomain } from "../../composition/select-approved-domain.js";
import { createOfflineTaskAnalyzer } from "../../composition/create-offline-task-analyzer.js";
import { createTelemetryInspector } from "../../composition/create-telemetry-inspector.js";
import { StateBoundaryError } from "../../domain/state-contracts.js";
import { EvaluationBoundaryError, EvaluationReportSchema } from "../../domain/evaluation-contracts.js";
import { parseBoundEvaluationReport } from "../../domain/approved-evaluation-contracts.js";
import { TelemetryBoundaryError, TelemetryDiagnosisSchema } from "../../domain/telemetry-contracts.js";
import { GuardBoundaryError, GuardCommandSuccessSchema } from "../../domain/guard-contracts.js";

interface TextWriter {
  write(value: string): unknown;
}

export interface RunCliOptions {
  readonly argv?: readonly string[];
  readonly stdout?: TextWriter;
  readonly stderr?: TextWriter;
  readonly runtimeFactory?: () => Promise<Runtime>;
}

function hasDomainSelection(): boolean {
  return process.env.UAOS_DOMAIN_ID !== undefined || process.env.UAOS_DOMAIN_APPROVAL !== undefined || process.env.UAOS_DOMAIN_APPROVAL_PUBLIC_KEY !== undefined;
}

function defaultRuntimeFactory(): Promise<Runtime> {
  const roots = {
    fixtureRoot: process.env.UAOS_FIXTURE_ROOT ?? resolve(process.cwd(), "fixtures", "docs"),
    journalRoot: process.env.UAOS_JOURNAL_ROOT ?? resolve(process.cwd(), ".uaos", "journal"),
  };
  if (hasDomainSelection()) {
    if (process.env.UAOS_ITERATION !== undefined) throw new DomainCompositionError("DOMAIN_SELECTION_INVALID");
    const text = process.env.UAOS_DOMAIN_APPROVAL;
    let approval: unknown;
    if (text !== undefined) {
      if (text.length > 1024) throw new DomainCompositionError("DOMAIN_NOT_APPROVED");
      try { approval = JSON.parse(text); } catch { throw new DomainCompositionError("DOMAIN_NOT_APPROVED"); }
    }
    return selectApprovedDomain({
      ...roots, selectedId: process.env.UAOS_DOMAIN_ID, approval, approvalPublicKey: process.env.UAOS_DOMAIN_APPROVAL_PUBLIC_KEY,
      ...(process.env.UAOS_REPORT_ROOT === undefined ? {} : { reportRoot: process.env.UAOS_REPORT_ROOT }),
    });
  }
  return createIterationRuntime({
    ...roots,
    iteration: process.env.UAOS_ITERATION,
    mcpConsent: process.env.UAOS_MCP_CONSENT,
    databaseUrl: process.env.UAOS_DATABASE_URL,
    indexId: process.env.UAOS_INDEX_ID,
    ...(process.env.UAOS_REPORT_ROOT === undefined ? {} : { reportRoot: process.env.UAOS_REPORT_ROOT }),
    ...(process.env.UAOS_TELEMETRY_ROOT === undefined ? {} : { telemetryRoot: process.env.UAOS_TELEMETRY_ROOT }),
    ...(process.env.UAOS_EXPORT_ROOT === undefined ? {} : { exportRoot: process.env.UAOS_EXPORT_ROOT }),
  });
}

function cliInput(argv: readonly string[]): unknown {
  if (argv.length !== 2 || argv[0] !== "ask") {
    return { question: undefined };
  }

  return { question: argv[1] };
}

function writeSuccess(
  stdout: TextWriter,
  result: Extract<Awaited<ReturnType<RunAgentUseCase>>, { readonly ok: true }>,
): void {
  const sourceLines =
    result.sources.length === 0
      ? ["- None"]
      : result.sources.map(
          ({ documentId, title }) => `- ${title} (${documentId})`,
        );

  stdout.write(
    [
      `Answer: ${result.answer}`,
      "Source references:",
      ...sourceLines,
      `Usage: modelCalls=${result.usage.modelCalls}, toolCalls=${result.usage.toolCalls}`,
      `Run ID: ${result.runId}`,
      "",
    ].join("\n"),
  );
}

export async function runCli(options: RunCliOptions = {}): Promise<number> {
  const argv = options.argv ?? process.argv.slice(2);
  const stdout = options.stdout ?? process.stdout;
  const stderr = options.stderr ?? process.stderr;
  const runtimeFactory = options.runtimeFactory ?? defaultRuntimeFactory;
  const controller = new AbortController();
  const abortFromSigint = () => controller.abort();

  process.on("SIGINT", abortFromSigint);
  try {
    if (argv[0] === "analyze") {
      try {
        if (argv.length !== 2) {
          stderr.write('Error [INVALID_TASK]: Usage: uaos analyze "<task>"\n');
          return 1;
        }
        const analyzer = await createOfflineTaskAnalyzer();
        const result = await analyzer.analyze(argv[1], controller.signal);
        if (!result.ok) {
          stderr.write(`Error [${result.code}]: The task could not be analyzed.\n`);
          return 1;
        }
        stdout.write(`${JSON.stringify(result)}\n`);
        return 0;
      } catch {
        stderr.write("Error [ANALYZER_UNAVAILABLE]: The task analyzer could not start.\n");
        return 1;
      }
    }
    if (argv[0] === "inspect") {
      try {
        if (argv.length !== 2) throw new TelemetryBoundaryError("INVALID_TRACE_ID");
        const inspect = options.runtimeFactory ? (await runtimeFactory()).inspect
          : !hasDomainSelection() && ["7", "8", "9"].includes(process.env.UAOS_ITERATION ?? "") ? createTelemetryInspector(process.env.UAOS_TELEMETRY_ROOT ?? resolve(process.cwd(), ".uaos/telemetry")) : undefined;
        if (!inspect) throw new TelemetryBoundaryError("INVALID_TRACE_ID");
        const diagnosis = TelemetryDiagnosisSchema.parse(await inspect(argv[1], controller.signal));
        stdout.write(`${JSON.stringify(diagnosis)}\n`);
        return diagnosis.complete ? 0 : 2;
      } catch (error) {
        const code = error instanceof TelemetryBoundaryError ? error.code : "TELEMETRY_READ_FAILURE";
        stderr.write(`Error [${code}]: The telemetry operation could not be completed.\n`);
        return 1;
      }
    }
    const runtime = await runtimeFactory();
    if (argv[0] === "guard") {
      try {
        if (argv.length !== 2 || !runtime.guardCommand) throw new GuardBoundaryError("GUARD_INPUT_INVALID");
        let command: unknown;
        try { command = JSON.parse(argv[1]!); } catch { throw new GuardBoundaryError("GUARD_INPUT_INVALID"); }
        const result = GuardCommandSuccessSchema.parse(await runtime.guardCommand(command, controller.signal));
        stdout.write(`${JSON.stringify(result)}\n`); return 0;
      } catch (error) {
        const code = error instanceof GuardBoundaryError ? error.code : "GUARD_RESULT_INVALID";
        stderr.write(`Error [${code}]: The guarded operation could not be completed.\n`); return 1;
      }
    }
    if (argv[0] === "eval") {
      try {
        if (argv.length !== 1) throw new EvaluationBoundaryError("EVALUATION_INVALID");
        const report = runtime.domain
          ? parseBoundEvaluationReport(await runtime.evaluateApproved?.(controller.signal), runtime.domain)
          : EvaluationReportSchema.parse(await runtime.evaluate?.(controller.signal));
        stdout.write(`${JSON.stringify(report)}\n`);
        return report.gate.passed ? 0 : 2;
      } catch (error) {
        const code = error instanceof EvaluationBoundaryError ? error.code : "EVALUATION_INVALID";
        stderr.write(`Error [${code}]: The evaluation operation could not be completed.\n`);
        return 1;
      }
    }
    if (argv.length === 2 && argv[0] === "state") {
      try {
        if (!runtime.conversationCommand) throw new StateBoundaryError("STATE_INPUT_INVALID");
        let command: unknown;
        try { command = JSON.parse(argv[1]!); } catch { throw new StateBoundaryError("STATE_INPUT_INVALID"); }
        const result = await runtime.conversationCommand(command, controller.signal);
        stdout.write(`${JSON.stringify(result)}\n`);
        return 0;
      } catch (error) {
        const code = error instanceof StateBoundaryError ? error.code : "STATE_REPOSITORY_FAILURE";
        stderr.write(`Error [${code}]: The conversation state operation could not be completed.\n`);
        return 1;
      }
    }
    if (argv.length === 2 && argv[0] === "cite") {
      try {
        if (!runtime.resolveCitation) throw new Error("resolver unavailable");
        const passage = await runtime.resolveCitation(JSON.parse(argv[1]!), controller.signal);
        if (passage === null) { stderr.write("Error: The indexed citation was not found.\n"); return 1; }
        stdout.write(`${JSON.stringify(passage)}\n`);
        return 0;
      } catch {
        stderr.write("Error: The indexed citation could not be resolved.\n");
        return 1;
      }
    }
    const result = await runtime.runAgent(cliInput(argv), controller.signal);

    if (result.ok) {
      if (runtime.domain) {
        stdout.write("Domain: " + runtime.domain.id + "@" + runtime.domain.revision + "\n");
        stdout.write("Manifest revision: " + runtime.domain.manifestRevision + "\n");
      }
      writeSuccess(stdout, result);
      return 0;
    }

    if (runtime.domain) {
      stderr.write("Domain: " + runtime.domain.id + "@" + runtime.domain.revision + "\n");
      stderr.write("Manifest revision: " + runtime.domain.manifestRevision + "\n");
    }
    stderr.write(
      `Error [${result.error.code}] (${result.error.stage}): ${result.error.message}\n` +
        `Run ID: ${result.runId}\n`,
    );
    return 1;
  } finally {
    process.removeListener("SIGINT", abortFromSigint);
  }
}

const invokedPath = process.argv[1];
if (
  invokedPath !== undefined &&
  pathToFileURL(resolve(invokedPath)).href === import.meta.url
) {
  runCli()
    .then((exitCode) => {
      process.exitCode = exitCode;
    })
    .catch(() => {
      process.stderr.write("Error: The CLI runtime could not be started.\n");
      process.exitCode = 1;
    });
}
