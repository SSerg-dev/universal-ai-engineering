import { OfflineTaskAnalysisProvider } from "../adapters/outbound/offline-task-analysis-provider.js";
import { Sha256ContentIdentity } from "../adapters/outbound/sha256-content-identity.js";
import { createTaskAnalyzer } from "../application/analyze-task.js";
import { reviewSelectedDomain } from "./select-approved-domain.js";

export async function createOfflineTaskAnalyzer() {
  const profiles = await Promise.all([reviewSelectedDomain("internal-docs"), reviewSelectedDomain("qa-report")]);
  return createTaskAnalyzer({
    identity: new Sha256ContentIdentity(),
    profiles,
    provider: new OfflineTaskAnalysisProvider(),
  });
}
