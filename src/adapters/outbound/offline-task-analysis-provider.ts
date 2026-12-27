import type { TaskAnalysisPort, TaskAnalysisRequest } from "../../application/ports/task-analysis-port.js";
import type { DomainDefinitionBody } from "../../domain/domain-definition-contracts.js";

const qaRequests = new Set([
  "summarize qa results", "review qa results", "check a qa report",
  "проверь результаты qa", "обобщи результаты тестирования",
]);
const documentationRequests = new Set([
  "search internal documentation", "search internal docs", "search the documentation",
  "найди ответ во внутренней документации", "поищи во внутренней документации",
]);
const unmatchedProposal: DomainDefinitionBody = {
  schemaVersion: "domain-definition-1.0",
  id: "proposed-task",
  purpose: "Clarify the requested workflow before selecting capabilities.",
  inputs: [{ id: "question", kind: "text", required: true }],
  requiredCapabilities: [],
  toolBindings: [],
  policies: { allowedPermissions: [], budget: { timeoutMs: 1000, maxModelCalls: 0, maxToolCalls: 0 } },
  evaluationBindings: [],
  uiTerminology: { inputLabel: "Task input", resultLabel: "Task result" },
};

export class OfflineTaskAnalysisProvider implements TaskAnalysisPort {
  async analyze({ task, referenceDefinitions }: TaskAnalysisRequest, signal: AbortSignal): Promise<string> {
    signal.throwIfAborted();
    const normalized = task.toLowerCase().replace(/[.!?]+$/u, "").trim();
    const profileId = qaRequests.has(normalized) ? "qa-report"
      : documentationRequests.has(normalized) ? "internal-docs" : undefined;
    const proposal = referenceDefinitions.find(({ id }) => id === profileId);
    if (!proposal) {
      return JSON.stringify({
        proposal: unmatchedProposal, confidence: "low",
        goals: ["Identify the task inputs, required capabilities and acceptance criteria."],
        assumptions: [], evaluationIdeas: [],
        unsupportedNeeds: ["The offline analyzer has no matching reference for the complete task."],
        openDecisions: ["Describe a supported workflow or specify requirements for a new domain."],
      });
    }

    const isQa = profileId === "qa-report";
    return JSON.stringify({
      proposal, confidence: "medium",
      goals: [isQa ? "Summarize supplied QA case results." : "Find relevant internal documentation and report sources."],
      assumptions: [isQa ? "The operator supplies QA results." : "The operator provides a controlled documentation snapshot."],
      evaluationIdeas: [isQa ? "Verify that a failed or blocked case closes the gate." : "Check that returned references match the search results."],
      unsupportedNeeds: [],
      openDecisions: ["Confirm the reference profile fits the requested task."],
    });
  }
}
