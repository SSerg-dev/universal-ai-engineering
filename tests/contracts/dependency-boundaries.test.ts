import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const coreRoots = ["server/src/domain", "server/src/application"] as const;
const universalModules = new Set([
  "capability-contracts.ts",
  "domain-definition-contracts.ts",
  "prepare-domain.ts",
  "capability-catalog.ts",
  "compatibility-contracts.ts",
  "analyze-domain-compatibility.ts",
  "universal-engine.ts",
]);
const forbiddenImports = [
  "fastify",
  "@angular",
  "pg",
  "postgres",
  "@modelcontextprotocol",
  "openai",
  "@anthropic-ai",
  "fs",
  "fs/promises",
  "node:fs",
  "node:process",
] as const;

function importedModules(source: string): string[] {
  return [...source.matchAll(/(?:from\s+|import\b\s*\(?|require\s*\()\s*["']([^"']+)["']/gu)]
    .map((match) => match[1])
    .filter((moduleName): moduleName is string => moduleName !== undefined);
}

function sourceFiles(root: string): string[] {
  return readdirSync(root).flatMap((entry) => {
    const path = join(root, entry);
    return statSync(path).isDirectory()
      ? sourceFiles(path)
      : path.endsWith(".ts")
        ? [path]
        : [];
  });
}

describe("core dependency boundaries", () => {
  it("keeps domain and application imports independent of adapters and vendors", () => {
    for (const file of coreRoots.flatMap(sourceFiles)) {
      const source = readFileSync(file, "utf8");

      const modules = importedModules(source);
      for (const moduleName of modules.filter((name) => name.startsWith("."))) {
        const target = relative(resolve("server/src"), resolve(dirname(file), moduleName)).replaceAll("\\", "/");
        expect(target, `${file} imports ${moduleName}`).not.toMatch(
          /^(?:adapters|composition|domains|examples)(?:\/|$)/u,
        );
      }
      for (const forbiddenImport of forbiddenImports) {
        expect(
          modules.some(
            (moduleName) =>
              moduleName === forbiddenImport ||
              moduleName.startsWith(`${forbiddenImport}/`),
          ),
          `${file} imports ${forbiddenImport}`,
        ).toBe(false);
      }

      expect(source, `${file} accesses the Node process global`).not.toMatch(
        /\bprocess\s*\./u,
      );

      if (universalModules.has(file.split(/[/\\]/u).at(-1) ?? "")) {
        expect(source, `${file} embeds a legacy domain or selector`).not.toMatch(
          /["'`](?:internal-docs|grounded|lexical|UAOS_ITERATION)["'`]|\b(?:createIterationRuntime|IterationId)\b/u,
        );
      }
    }
  });

  it("defines a strict, no-emit, core-only TypeScript project", () => {
    expect(
      existsSync("tsconfig.core.json"),
      "tsconfig.core.json must make the domain/application compilation boundary executable",
    ).toBe(true);
    const config = JSON.parse(readFileSync("tsconfig.core.json", "utf8")) as {
      compilerOptions?: { noEmit?: boolean; strict?: boolean };
      include?: string[];
    };

    expect(config.compilerOptions).toMatchObject({ noEmit: true, strict: true });
    expect(config.include).toEqual(
      expect.arrayContaining(["server/src/domain/**/*.ts", "server/src/application/**/*.ts"]),
    );
    expect(config.include).not.toEqual(
      expect.arrayContaining([expect.stringContaining("adapters")]),
    );
  });

  it("compiles the core through the dedicated project without emitting files", () => {
    expect(() =>
      execFileSync(
        process.execPath,
        ["node_modules/typescript/bin/tsc", "-p", "tsconfig.core.json", "--noEmit"],
        { encoding: "utf8", stdio: "pipe" },
      ),
    ).not.toThrow();
  });
});
