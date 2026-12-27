import { z } from "zod";
import { CompatibilityReportSchema } from "./compatibility-contracts.js";
import { DomainDefinitionBodySchema, DomainRevisionSchema } from "./domain-definition-contracts.js";

const text = (max: number) => z.string().max(max)
  .refine((value) => /\S/u.test(value) && value.isWellFormed());
const notes = z.array(text(320)).max(12);
const fields = {
  proposal: DomainDefinitionBodySchema,
  goals: notes.min(1),
  confidence: z.enum(["low", "medium", "high"]),
  assumptions: notes,
  evaluationIdeas: notes,
  unsupportedNeeds: notes,
  openDecisions: notes,
};

export const TaskDescriptionSchema = text(2048).transform((value) => value.trim());
export const TaskProposalSchema = z.strictObject(fields);
const AssessmentSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("reference-match"),
    manifestRevision: DomainRevisionSchema,
    report: CompatibilityReportSchema,
  }),
  z.strictObject({
    kind: z.literal("unavailable"),
    code: z.literal("NO_EXACT_PROFILE_MATCH"),
  }),
]);
export const TaskBlueprintSchema = z.strictObject({
  schemaVersion: z.literal("task-blueprint-1.0"),
  status: z.literal("draft"),
  revision: DomainRevisionSchema,
  ...fields,
  compatibility: AssessmentSchema,
}).refine(({ proposal, revision, compatibility, confidence, unsupportedNeeds }) => {
  if (compatibility.kind === "reference-match"
    && (compatibility.report.domainId !== proposal.id || compatibility.report.revision !== revision)) return false;
  return (compatibility.kind === "reference-match" && compatibility.report.compatible && unsupportedNeeds.length === 0)
    || confidence === "low";
});

export type TaskBlueprint = z.infer<typeof TaskBlueprintSchema>;
export type TaskProposal = z.infer<typeof TaskProposalSchema>;
