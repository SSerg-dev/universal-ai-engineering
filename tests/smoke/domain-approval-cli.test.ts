import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { SignedDomainApprovalSchema, verifyDomainApproval } from "../../server/src/composition/domain-approval.js";
import { describeQaReportDomain } from "../../server/src/composition/qa-report-domain.js";

const root = fileURLToPath(new URL("../../", import.meta.url));
const script = join(root, "scripts/domain-approval.mjs");
beforeAll(() => {
  const result = spawnSync(process.execPath, [join(root, "node_modules/typescript/bin/tsc")], { cwd: root, encoding: "utf8" });
  expect(result.status, result.stderr || result.stdout).toBe(0);
}, 30_000);
const operator = (args: string[]) => spawnSync(process.execPath, [script, ...args], { cwd: root, encoding: "utf8", timeout: 15_000 });

describe("separate local domain approval utility", () => {
  it("reviews and signs the exact pair with a temporary test key, rejects changed pairs and no confirmation", async () => {
    const temp = await mkdtemp(join(tmpdir(), "uaos-approval-operator-"));
    try {
      const dir = join(temp, "keys"), journalRoot = join(temp, "journal");
      const review = operator(["review", "qa-report"]);
      expect(review.status).toBe(0);
      const described = describeQaReportDomain();
      expect(JSON.parse(review.stdout)).toEqual(described);
      expect(review.stdout).not.toContain('"signature"');
      expect(await readdir(temp)).toEqual([]);

      const keygen = operator(["keygen", dir]);
      expect(keygen.status).toBe(0);
      const privatePath = join(dir, "operator-private.pem"), publicPath = join(dir, "operator-public.pem");
      const original = await readFile(privatePath);
      expect(keygen.stdout).not.toContain("PRIVATE KEY");
      expect(operator(["keygen", dir]).status).toBe(1);
      expect(await readFile(privatePath)).toEqual(original);
      const publicKey = await readFile(publicPath, "utf8");
      const { id, revision } = described.definition;
      const args = ["sign", id, revision, described.manifestRevision, "test-operator", privatePath];
      expect(operator(args).status).toBe(1);
      expect(operator(["sign", id, revision, "a".repeat(64), "test-operator", privatePath, "--confirm"]).status).toBe(1);
      const signed = operator([...args, "--confirm"]);
      expect(signed.status).toBe(0);
      expect(signed.stdout).not.toContain("PRIVATE KEY");
      const approval = SignedDomainApprovalSchema.parse(JSON.parse(signed.stdout));
      expect(verifyDomainApproval(approval, publicKey)).toMatchObject({ domainId: id, revision, manifestRevision: described.manifestRevision });
      expect(await readdir(temp)).toEqual(["keys"]);

      // A separate executable runs the signed configuration with only its trusted public key.
      const env = { ...process.env };
      delete env.UAOS_ITERATION;
      const cli = join(root, "dist/server/src/adapters/inbound/cli.js");
      const run = spawnSync(process.execPath, [cli, "ask", '{"cases":[{"id":"login","status":"passed"}]}'], {
        cwd: root, encoding: "utf8", timeout: 15_000,
        env: { ...env, UAOS_DOMAIN_ID: id, UAOS_DOMAIN_APPROVAL: JSON.stringify(approval),
          UAOS_DOMAIN_APPROVAL_PUBLIC_KEY: publicKey, UAOS_JOURNAL_ROOT: journalRoot, UAOS_FIXTURE_ROOT: join(temp, "absent") },
      });
      expect(run.status, run.stderr).toBe(0);
      expect(run.stdout).toContain("QA gate: PASS");
      expect(run.stdout).toContain("Manifest revision: " + described.manifestRevision);
    } finally {
      expect(dirname(resolve(temp))).toBe(resolve(tmpdir()));
      expect(basename(temp)).toMatch(/^uaos-approval-operator-/u);
      await rm(temp, { recursive: true, force: true });
    }
  }, 30_000);
});
