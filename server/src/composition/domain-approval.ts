import { createPublicKey, verify } from "node:crypto";
import { z } from "zod";
import { EngineIdentifierSchema } from "../domain/capability-contracts.js";
import { DomainRevisionSchema } from "../domain/domain-definition-contracts.js";

export const DomainApprovalBodySchema = z.strictObject({
  schemaVersion: z.literal("domain-approval-2.0"),
  domainId: EngineIdentifierSchema,
  revision: DomainRevisionSchema,
  manifestRevision: DomainRevisionSchema,
  approvedBy: EngineIdentifierSchema,
});
export const SignedDomainApprovalSchema = DomainApprovalBodySchema.extend({
  signature: z.string().length(86).regex(/^[A-Za-z0-9_-]+$/u),
});
export type DomainApprovalBody = z.infer<typeof DomainApprovalBodySchema>;

// Only strict, host-validated JSON metadata is canonicalized by this boundary.
export function canonicalHostJson(value: unknown): string {
  const encoded = JSON.stringify(value, (_key, member: unknown) => {
    if (member === null || typeof member !== "object" || Array.isArray(member)) return member;
    return Object.fromEntries(Object.entries(member).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
  });
  if (encoded === undefined) throw new TypeError("Invalid host JSON");
  return encoded;
}
export function encodeDomainApprovalBody(input: unknown): Uint8Array {
  return Buffer.from(canonicalHostJson(DomainApprovalBodySchema.parse(input)), "utf8");
}

// Authority is the trusted host's Ed25519 public key, not a model-supplied operator label.
// The private signing key is never an input to this function or the runtime.
export function verifyDomainApproval(input: unknown, publicKey: unknown): DomainApprovalBody | null {
  try {
    const approval = SignedDomainApprovalSchema.parse(input);
    if (typeof publicKey !== "string" || publicKey.length > 512) return null;
    const pem = publicKey.trim();
    if (!pem.startsWith("-----BEGIN PUBLIC KEY-----") || !pem.endsWith("-----END PUBLIC KEY-----")) return null;
    const key = createPublicKey(pem);
    if (key.asymmetricKeyType !== "ed25519") return null;
    const { signature, ...body } = approval;
    const bytes = Buffer.from(signature, "base64url");
    if (bytes.length !== 64 || bytes.toString("base64url") !== signature) return null;
    return verify(null, encodeDomainApprovalBody(body), key, bytes) ? Object.freeze(body) : null;
  } catch {
    return null;
  }
}
