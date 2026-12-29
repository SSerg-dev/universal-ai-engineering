import { createPrivateKey, generateKeyPairSync, sign } from "node:crypto";
import { mkdir, readFile, realpath, writeFile } from "node:fs/promises";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { DomainApprovalBodySchema, encodeDomainApprovalBody } from "../dist/server/src/composition/domain-approval.js";
import { reviewSelectedDomain } from "../dist/server/src/composition/select-approved-domain.js";

const root = await realpath(resolve(fileURLToPath(new URL("../", import.meta.url))));
function ensureOutsideRepo(path) {
  const source = relative(root, path);
  if (!source || (!isAbsolute(source) && source !== ".." && !source.startsWith(".." + sep))) {
    throw new Error("Private approval material must be outside the repository.");
  }
}
async function main(args) {
  const [command, ...values] = args;
  if (command === "review" && values.length === 1) {
    console.log(JSON.stringify(await reviewSelectedDomain(values[0]), null, 2));
    return;
  }
  if (command === "keygen" && values.length === 1) {
    // The directory must be newly created under a real, operator-controlled parent.
    const target = resolve(values[0]);
    const parent = await realpath(resolve(target, ".."));
    const directory = join(parent, relative(resolve(target, ".."), target));
    ensureOutsideRepo(directory);
    await mkdir(directory, { mode: 0o700 });
    const keys = generateKeyPairSync("ed25519");
    await writeFile(join(directory, "operator-private.pem"), keys.privateKey.export({ type: "pkcs8", format: "pem" }), { flag: "wx", mode: 0o600 });
    await writeFile(join(directory, "operator-public.pem"), keys.publicKey.export({ type: "spki", format: "pem" }), { flag: "wx", mode: 0o644 });
    console.log("Operator key pair created in the selected private directory. Keep the private key out of the analyzer and Git.");
    return;
  }
  if (command === "sign" && values.length === 6 && values[5] === "--confirm") {
    const [domainId, revision, manifestRevision, approvedBy, privateKeyFile] = values;
    const body = DomainApprovalBodySchema.parse({ schemaVersion: "domain-approval-2.0", domainId, revision, manifestRevision, approvedBy });
    const reviewed = await reviewSelectedDomain(domainId);
    if (reviewed.definition.revision !== body.revision || reviewed.manifestRevision !== body.manifestRevision) {
      throw new Error("Review the current domain and manifest before signing.");
    }
    const privatePath = await realpath(resolve(privateKeyFile));
    ensureOutsideRepo(privatePath);
    const key = createPrivateKey(await readFile(privatePath, "utf8"));
    if (key.asymmetricKeyType !== "ed25519") throw new Error("Expected an Ed25519 private key.");
    const signature = sign(null, encodeDomainApprovalBody(body), key).toString("base64url");
    // This command emits an approval record only. It does not start a runtime.
    console.log(JSON.stringify({ ...body, signature }));
    return;
  }
  throw new Error("Use review <domain>, keygen <new-private-directory>, or sign <domain> <domain-revision> <manifest-revision> <operator-id> <private-key-file> --confirm.");
}
main(process.argv.slice(2)).catch(() => {
  console.error("Approval operation rejected. Check the command, reviewed revisions, confirmation and private key path.");
  process.exitCode = 1;
});
