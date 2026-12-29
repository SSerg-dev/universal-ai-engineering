import { resolve } from "node:path";
import { JsonlJournal } from "../adapters/outbound/jsonl-journal.js";
import { SystemClock } from "../adapters/outbound/system-clock.js";
import { SystemIdGenerator } from "../adapters/outbound/system-id-generator.js";
import type { ModelPort } from "../application/ports/model-port.js";
import type { ToolObservation } from "../domain/tool-contracts.js";
import type { ActiveDomain } from "./create-approved-domain-runtime.js";

export function createLocalDomainCore(domain: ActiveDomain, journalRoot: string, model: ModelPort<ToolObservation>) {
  return {
    model,
    journal: new JsonlJournal({ root: resolve(journalRoot, "domains", domain.id, domain.revision, domain.manifestRevision) }),
    clock: new SystemClock(),
    ids: new SystemIdGenerator(),
  };
}
