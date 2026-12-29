import { generateKeyPairSync, sign } from "node:crypto";
import { encodeDomainApprovalBody, type DomainApprovalBody } from "../../server/src/composition/domain-approval.js";

export function createTestDomainSigner() {
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  return {
    publicKey: publicKey.export({ type: "spki", format: "pem" }).toString(),
    sign(domainId: string, revision: string, manifestRevision: string, approvedBy = "test-operator") {
      const body: DomainApprovalBody = { schemaVersion: "domain-approval-2.0", domainId, revision, manifestRevision, approvedBy };
      return { ...body, signature: sign(null, encodeDomainApprovalBody(body), privateKey).toString("base64url") };
    },
  };
}
export const testDomainSigner = createTestDomainSigner();
