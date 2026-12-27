import type { DomainDefinitionBody } from "../../domain/domain-definition-contracts.js";
import type { DeepReadonly } from "../prepare-domain.js";

export interface TaskAnalysisRequest {
  readonly task: string;
  readonly referenceDefinitions: readonly DeepReadonly<DomainDefinitionBody>[];
}

export interface TaskAnalysisPort {
  analyze(request: TaskAnalysisRequest, signal: AbortSignal): Promise<string>;
}
