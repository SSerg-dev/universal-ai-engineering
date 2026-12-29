import { CompatibilityReportSchema } from "../domain/compatibility-contracts.js";
import { DomainRevisionSchema } from "../domain/domain-definition-contracts.js";
import { TaskBlueprintSchema, TaskDescriptionSchema, TaskProposalSchema, type TaskBlueprint } from "../domain/task-blueprint-contracts.js";
import { parseUniqueKeyJson } from "../domain/unique-json.js";
import type { ContentIdentityPort } from "./ports/content-identity-port.js";
import type { TaskAnalysisPort } from "./ports/task-analysis-port.js";
import { createPrepareDomain, deepFreeze, type DeepReadonly } from "./prepare-domain.js";

export interface TaskAnalysisReference {
  readonly definition: unknown;
  readonly compatibility: unknown;
  readonly manifestRevision: unknown;
}

export type TaskAnalysisResult =
  | { readonly ok: true; readonly blueprint: DeepReadonly<TaskBlueprint> }
  | { readonly ok: false; readonly code: "INVALID_TASK" | "PROVIDER_FAILURE" | "INVALID_PROVIDER_OUTPUT" | "CANCELLED" | "IDENTITY_FAILURE" };

const MAX_PROPOSAL_LENGTH = 49_152;

export function createTaskAnalyzer({ identity, profiles, provider }: {
  readonly identity: ContentIdentityPort;
  readonly profiles: readonly TaskAnalysisReference[];
  readonly provider: TaskAnalysisPort;
}) {
  const prepare = createPrepareDomain({ identity });
  const references = new Map(profiles.map((profile) => {
    const prepared = prepare(profile.definition);
    const report = CompatibilityReportSchema.parse(profile.compatibility);
    if (!prepared.ok || report.domainId !== prepared.definition.id || report.revision !== prepared.definition.revision) {
      throw new Error("Invalid task analysis reference.");
    }
    const { revision, ...definition } = prepared.definition;
    return [definition.id, {
      definition: deepFreeze(definition), revision, report,
      manifestRevision: DomainRevisionSchema.parse(profile.manifestRevision),
    }] as const;
  }));
  if (references.size !== profiles.length) throw new Error("Duplicate task analysis reference.");
  const referenceDefinitions = Object.freeze([...references.keys()].sort().map((id) => references.get(id)!.definition));

  return Object.freeze({
    async analyze(input: unknown, signal = new AbortController().signal): Promise<TaskAnalysisResult> {
      const task = TaskDescriptionSchema.safeParse(input);
      if (!task.success) return { ok: false, code: "INVALID_TASK" };
      if (signal.aborted) return { ok: false, code: "CANCELLED" };

      let output: string;
      try { output = await provider.analyze(Object.freeze({ task: task.data, referenceDefinitions }), signal); }
      catch { return { ok: false, code: signal.aborted ? "CANCELLED" : "PROVIDER_FAILURE" }; }
      if (signal.aborted) return { ok: false, code: "CANCELLED" };
      if (typeof output !== "string" || output.length > MAX_PROPOSAL_LENGTH) {
        return { ok: false, code: "INVALID_PROVIDER_OUTPUT" };
      }

      let suggestion;
      try { suggestion = TaskProposalSchema.parse(parseUniqueKeyJson(output)); }
      catch { return { ok: false, code: "INVALID_PROVIDER_OUTPUT" }; }
      const prepared = prepare(suggestion.proposal);
      if (!prepared.ok) {
        return { ok: false, code: prepared.code === "IDENTITY_FAILURE" ? "IDENTITY_FAILURE" : "INVALID_PROVIDER_OUTPUT" };
      }

      const { revision, ...proposal } = prepared.definition;
      const reference = references.get(proposal.id);
      const compatibility = reference?.revision === revision
        ? { kind: "reference-match" as const, manifestRevision: reference.manifestRevision, report: reference.report }
        : { kind: "unavailable" as const, code: "NO_EXACT_PROFILE_MATCH" as const };
      const confidence = compatibility.kind === "reference-match" && compatibility.report.compatible
        && suggestion.unsupportedNeeds.length === 0 ? suggestion.confidence : "low";
      const blueprint = TaskBlueprintSchema.parse({
        ...suggestion, proposal, revision, compatibility, confidence, schemaVersion: "task-blueprint-1.0", status: "draft",
      });
      return Object.freeze({ ok: true, blueprint: deepFreeze(blueprint) });
    },
  });
}
