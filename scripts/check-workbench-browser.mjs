import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { access, mkdtemp, readFile, readdir, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { z } from "zod";

import { buildHttpApp } from "../dist/server/src/adapters/inbound/http.js";
import { Sha256ContentIdentity } from "../dist/server/src/adapters/outbound/sha256-content-identity.js";
import { CapabilityCatalog } from "../dist/server/src/application/capability-catalog.js";
import { defineTool } from "../dist/server/src/application/tool-registry.js";
import { createApprovedDomainRuntime, describeApprovedDomainProfile } from "../dist/server/src/composition/create-approved-domain-runtime.js";
import { createOfflineTaskAnalyzer } from "../dist/server/src/composition/create-offline-task-analyzer.js";
import { createLocalDomainCore } from "../dist/server/src/composition/local-domain-core.js";
import { reviewSelectedDomain, selectApprovedDomain } from "../dist/server/src/composition/select-approved-domain.js";
import { activeDomainTag } from "../dist/server/src/domain/workbench-contracts.js";
import { RegisteredAgentEventEnvelopeSchema } from "../dist/server/src/domain/tool-events.js";
import { testDomainSigner } from "../dist/tests/fixtures/domain-approval.js";

async function until(check) {
  const end = Date.now() + 15_000;
  do {
    const result = await check();
    if (result) return result;
    await pause(100);
  } while (Date.now() < end);
  throw new Error("Timed out waiting for the browser smoke check");
}

async function findBrowser() {
  const candidates = [process.env.UAOS_BROWSER_BIN,
    join(process.env.ProgramFiles ?? "", "Google/Chrome/Application/chrome.exe"),
    join(process.env["ProgramFiles(x86)"] ?? "", "Microsoft/Edge/Application/msedge.exe")];
  for (const candidate of candidates.filter(Boolean)) {
    try { await access(candidate); return candidate; } catch { /* Try the next installed browser. */ }
  }
  throw new Error("Set UAOS_BROWSER_BIN to an installed Chromium browser");
}

function browserCommands(socket, exceptions) {
  let id = 0;
  socket.addEventListener("message", ({ data }) => {
    if (JSON.parse(data).method === "Runtime.exceptionThrown") exceptions.push("PAGE_EXCEPTION");
  });
  return (method, params = {}) => new Promise((resolve, reject) => {
    const requestId = ++id;
    const signal = AbortSignal.timeout(8000);
    const onAbort = () => reject(new Error(`Browser command timed out: ${method}`));
    const onMessage = ({ data }) => {
      const response = JSON.parse(data);
      if (response.id !== requestId) return;
      socket.removeEventListener("message", onMessage);
      signal.removeEventListener("abort", onAbort);
      if (response.error) reject(new Error(`Browser command failed: ${method}`));
      else resolve(response.result);
    };
    signal.addEventListener("abort", onAbort, { once: true });
    socket.addEventListener("message", onMessage, { signal });
    socket.send(JSON.stringify({ id: requestId, method, params }));
  });
}

async function createReplacementRuntime(reviewed, journalRoot, freshInput) {
  const { definition, manifest } = reviewed;
  const { revision: previousRevision, ...body } = definition;
  const [adapter] = manifest.adapters;
  const { toolName } = adapter;
  // The replacement is a signed browser-test profile. Its tool accepts only the new input.
  const profile = {
    selectedId: body.id,
    definition: {
      ...body, evaluationBindings: [],
      uiTerminology: { ...body.uiTerminology, inputLabel: "QA results JSON (updated)" },
    },
    identity: new Sha256ContentIdentity(),
    capabilities: new CapabilityCatalog(manifest.capabilities.map(({ descriptor }) => descriptor), {
      bindings: manifest.capabilities.map(({ binding }) => binding),
      permissions: manifest.hostPermissions, budget: manifest.hostBudget, conflicts: [],
    }),
    coreProfile: { id: "qa-browser-test-core", version: "1.0.0" },
    factories: [{
      ...adapter,
      create: () => defineTool({
        name: toolName, description: "Verify the explicit retry input",
        inputSchema: z.strictObject({ question: z.literal(freshInput) }),
        outputSchema: z.literal("QA gate: PASS. Passed: 1. Failed: 0. Blocked: 0."),
        execute: async () => "QA gate: PASS. Passed: 1. Failed: 0. Blocked: 0.",
      }),
    }],
  };
  const updated = describeApprovedDomainProfile(profile);
  assert.notEqual(updated.definition.revision, previousRevision);
  assert.notEqual(updated.manifestRevision, reviewed.manifestRevision);
  return createApprovedDomainRuntime({
    ...profile,
    approval: testDomainSigner.sign(body.id, updated.definition.revision, updated.manifestRevision),
    approvalPublicKey: testDomainSigner.publicKey,
    createCore: (domain) => createLocalDomainCore(domain, journalRoot, {
      async request(input) {
        return input.state === "awaiting_tool" ? { type: "call_tool", toolName, arguments: { question: input.question } }
          : { type: "final_answer", answer: input.toolResult.output, sourceIds: [] };
      },
    }),
  });
}

const executable = await findBrowser();
const assets = fileURLToPath(new URL("../ui/dist/inspector/browser/", import.meta.url));
const index = await readFile(join(assets, "index.html"));
const assetNames = new Set((await readdir(assets)).filter((name) => /\.(?:js|css)$/u.test(name)));
const temporaryRoot = await realpath(tmpdir());
const root = await mkdtemp(join(temporaryRoot, "uaos-workbench-"));
let app, browser, browserExited, socket, command;
try {
  const selectedId = "qa-report";
  const reviewed = await reviewSelectedDomain(selectedId);
  const { definition, manifestRevision } = reviewed;
  const approval = testDomainSigner.sign(selectedId, definition.revision, manifestRevision);
  const journalRoot = join(root, "journal");
  const runtime = await selectApprovedDomain({
    selectedId, approval, approvalPublicKey: testDomainSigner.publicKey,
    journalRoot, fixtureRoot: root,
  });
  const requests = [];
  let executionPosts = 0;
  const taskAnalyzer = await createOfflineTaskAnalyzer();
  async function serve(approvedRuntime, port, metadataFailure) {
    app = buildHttpApp({ ...approvedRuntime, taskAnalyzer });
    app.addHook("onRequest", async (request) => {
      if (request.method === "POST" && request.url === "/api/v1/agent-runs") executionPosts++;
    });
    app.addHook("onResponse", async (request, reply) => {
      if (request.url.startsWith("/api/")) requests.push({
        url: request.url, status: reply.statusCode, ifMatch: request.headers["if-match"],
        revision: reply.getHeader("x-uaos-domain-revision"), manifest: reply.getHeader("x-uaos-manifest-revision"),
      });
    });
    if (metadataFailure) {
      app.get("/api/v1/active-domain", async (_request, reply) =>
        reply.code(500).send({ error: metadataFailure }));
    }
    for (const route of ["/", "/workbench", "/legacy/docs"]) {
      app.get(route, async (_request, reply) => reply.type("text/html").send(index));
    }
    app.get("/:asset", async (request, reply) => {
      const name = request.params.asset;
      if (!assetNames.has(name)) return reply.code(404).send();
      return reply.type(name.endsWith(".css") ? "text/css" : "text/javascript").send(await readFile(join(assets, name)));
    });
    await app.listen({ host: "127.0.0.1", port });
  }
  await serve(runtime, 0);

  const profile = join(root, "profile");
  browser = spawn(executable, ["--headless", "--remote-debugging-port=0", "--remote-debugging-address=127.0.0.1",
    `--user-data-dir=${profile}`, "--no-first-run", "--disable-extensions", "--disable-background-networking", "about:blank"],
  { windowsHide: true, stdio: "ignore" });
  browserExited = once(browser, "exit").catch(() => undefined);
  const port = await until(async () => {
    if (browser.exitCode !== null || !browser.pid) throw new Error("Browser exited before startup");
    const data = await readFile(join(profile, "DevToolsActivePort"), "utf8").catch(() => "");
    const firstLine = data.split(/\r?\n/u)[0];
    return /^\d+$/u.test(firstLine) ? firstLine : null;
  });
  const browserInfo = `http://127.0.0.1:${port}`;
  const debug = async (path) => (await fetch(browserInfo + path, { signal: AbortSignal.timeout(3000) })).json();
  const version = await debug("/json/version");
  const page = (await debug("/json/list")).find(({ type }) => type === "page");
  assert(page, "Chromium did not expose a page");
  socket = new WebSocket(page.webSocketDebuggerUrl);
  await once(socket, "open", { signal: AbortSignal.timeout(8000) });
  const exceptions = [];
  command = browserCommands(socket, exceptions);
  async function evaluate(expression) {
    const response = await command("Runtime.evaluate", { expression, returnByValue: true });
    assert(!response.exceptionDetails, "Browser evaluation failed");
    return response.result.value;
  }
  async function submit(id, text) {
    await evaluate(`(() => { const input = document.querySelector(${JSON.stringify(id)}); input.focus(); input.select(); })()`);
    await command("Input.insertText", { text });
    await evaluate(`document.querySelector(${JSON.stringify(id)}).form.querySelector('button[type=submit]').click()`);
  }
  await command("Runtime.enable");
  await command("Page.navigate", { url: app.listeningOrigin + "/" });
  await until(() => evaluate("!!document.querySelector('#domain-input')"));
  assert.equal(await evaluate("location.pathname"), "/");
  assert(!await evaluate("!!document.querySelector('uaos-document-library') || !!document.querySelector('#question')"));
  assert.equal(await evaluate("document.querySelector('label[for=domain-input]').textContent.trim()"), definition.uiTerminology.inputLabel);

  await submit("#task-description", "обобщи результаты тестирования");
  const draft = await until(() => evaluate("document.querySelector('[aria-labelledby=blueprint-title]')?.textContent"));
  for (const part of ["Черновик готов. Ожидает утверждения.", "Совместим с эталонным профилем", selectedId,
    definition.revision, manifestRevision]) assert(draft.includes(part), part);
  assert(!requests.some(({ url }) => url === "/api/v1/agent-runs"), "Draft submission executed the domain");

  const expected = "QA gate: FAIL. Passed: 1. Failed: 0. Blocked: 1.";
  await submit("#domain-input", '{"cases":[{"id":"login","status":"passed"},{"id":"upload","status":"blocked"}]}');
  const resultExpression = "document.querySelector('[aria-labelledby=active-title]')";
  await until(() => evaluate(`${resultExpression}.querySelector('[role=status]')?.textContent.includes(${JSON.stringify(expected)})`));
  assert.equal(await evaluate(`${resultExpression}.querySelector('h3').textContent.trim()`), definition.uiTerminology.resultLabel);
  const runId = await evaluate(`${resultExpression}.querySelector('p code').textContent.trim()`);
  assert.match(runId, /^run-[a-z0-9-]+$/u);
  const journal = await readFile(join(journalRoot, "domains", selectedId, definition.revision, manifestRevision, `${runId}.jsonl`), "utf8");
  const events = journal.trim().split(/\r?\n/u).map((line) => RegisteredAgentEventEnvelopeSchema.parse(JSON.parse(line)));
  assert(events.every((event) => event.runId === runId));
  assert(events.some((event) => event.eventType === "tool.succeeded" && event.payload.toolName === "check_qa_report"));
  assert.equal(events.at(-1).eventType, "run.succeeded");
  assert.deepEqual(requests.map(({ url, status }) => [url, status]), [
    ["/api/v1/active-domain", 200], ["/api/v1/task-blueprints", 200], ["/api/v1/agent-runs", 200],
  ]);
  assert.deepEqual(requests[2], {
    url: "/api/v1/agent-runs", status: 200, ifMatch: activeDomainTag(runtime.domain),
    revision: definition.revision, manifest: manifestRevision,
  });
  const freshInput = '{"cases":[{"id":"login","status":"passed"}]}';
  const replacement = await createReplacementRuntime(reviewed, journalRoot, freshInput);
  const { revision: nextRevision, manifestRevision: nextManifest } = replacement.domain;
  const serverPort = Number(new URL(app.listeningOrigin).port);
  let replacementRuns = 0;
  await app.close();
  await serve({
    ...replacement,
    runAgent(input, signal) {
      replacementRuns++;
      return replacement.runAgent(input, signal);
    },
  }, serverPort);

  // Leave the open page on the old metadata and submit using its displayed revision pair.
  assert(await evaluate(`${resultExpression}.textContent.includes(${JSON.stringify(manifestRevision)})`));
  await submit("#domain-input", '{"cases":[{"id":"stale","status":"blocked"}]}');
  await until(() => evaluate(`${resultExpression}.textContent.includes(${JSON.stringify(nextManifest)})
    && document.querySelector('#domain-input')?.disabled === false`));
  assert(await evaluate(`${resultExpression}.textContent.includes(${JSON.stringify(nextRevision)})`));
  assert.equal(await evaluate("document.querySelector('label[for=domain-input]').textContent.trim()"), replacement.activeDomain.terminology.inputLabel);
  assert.match(await evaluate(`${resultExpression}.querySelector('[role=alert]').textContent`), /Активный домен изменился/u);
  assert.equal(await evaluate("document.querySelector('#domain-input').value"), "");
  assert(await evaluate("document.querySelector('#domain-input').form.querySelector('button[type=submit]').disabled"));
  assert.deepEqual(requests.slice(3).map(({ url, status }) => [url, status]), [
    ["/api/v1/agent-runs", 412], ["/api/v1/active-domain", 200],
  ]);
  assert.equal(requests[3].ifMatch, activeDomainTag(runtime.domain));
  assert.equal(replacementRuns, 0, "The stale input reached the replacement engine or was replayed");

  await submit("#domain-input", freshInput);
  await until(() => evaluate(`${resultExpression}.querySelector('[role=status]')?.textContent.includes('QA gate: PASS')`));
  assert.equal(replacementRuns, 1);
  assert.deepEqual(requests.slice(5), [{
    url: "/api/v1/agent-runs", status: 200, ifMatch: activeDomainTag(replacement.domain),
    revision: nextRevision, manifest: nextManifest,
  }]);

  // Retire the active profile while the browser still holds the replacement revision.
  const shutdownRequestStart = requests.length;
  const shutdownPostsStart = executionPosts;
  let inactiveRuns = 0;
  const inactiveRuntime = {
    async runAgent() {
      inactiveRuns++;
      throw new Error("A request reached the engine after the active domain was removed");
    },
  };
  await app.close();
  await serve(inactiveRuntime, serverPort);
  await submit("#domain-input", freshInput);
  await until(() => evaluate(`${resultExpression}.textContent.includes('Запущен режим анализа черновиков.')`));
  assert.equal(await evaluate(`!${resultExpression}.querySelector('form')`), true);
  assert.equal(await evaluate("!document.querySelector('#domain-input')"), true);
  assert(!await evaluate(`${resultExpression}.textContent.includes(${JSON.stringify(nextManifest)})`));
  assert(!await evaluate(`${resultExpression}.textContent.includes('QA gate: PASS')`));
  assert.match(await evaluate(`${resultExpression}.querySelector('[role=alert]').textContent`), /Активный домен изменился/u);
  assert(await evaluate("!!document.querySelector('#task-description') && !!document.querySelector('#blueprint-title')"));
  assert.deepEqual(requests.slice(shutdownRequestStart).map(({ url, status }) => [url, status]), [
    ["/api/v1/agent-runs", 412], ["/api/v1/active-domain", 404],
  ]);
  assert.equal(requests[shutdownRequestStart].ifMatch, activeDomainTag(replacement.domain));
  const shutdownPosts = executionPosts - shutdownPostsStart;
  assert.equal(shutdownPosts, 1, "The browser replayed a POST after the active domain disappeared");
  assert.equal(inactiveRuns, 0);

  await app.close();
  await serve(replacement, serverPort);
  await command("Page.navigate", { url: app.listeningOrigin + "/workbench" });
  await until(() => evaluate(`!!document.querySelector('#domain-input')
    && ${resultExpression}.textContent.includes(${JSON.stringify(nextManifest)})`));
  assert.equal(await evaluate("location.pathname"), "/workbench");
  assert(!await evaluate("!!document.querySelector('uaos-document-library') || !!document.querySelector('#question')"));

  const failureRequestStart = requests.length;
  const failurePostsStart = executionPosts;
  const metadataFailure = "Synthetic internal metadata error";
  await app.close();
  await serve(inactiveRuntime, serverPort, metadataFailure);
  await submit("#domain-input", '{"cases":[{"id":"metadata-failure","status":"blocked"}]}');
  await until(() => evaluate(`${resultExpression}.textContent.includes('Не удалось проверить активный домен. Обновите страницу.')`));
  assert.equal(await evaluate(`!${resultExpression}.querySelector('form')`), true);
  assert.equal(await evaluate("!document.querySelector('#domain-input')"), true);
  assert(!await evaluate(`${resultExpression}.textContent.includes(${JSON.stringify(nextManifest)})`));
  assert(!await evaluate(`${resultExpression}.textContent.includes(${JSON.stringify(metadataFailure)})`));
  assert(await evaluate("!!document.querySelector('#task-description')"));
  assert.deepEqual(requests.slice(failureRequestStart).map(({ url, status }) => [url, status]), [
    ["/api/v1/agent-runs", 412], ["/api/v1/active-domain", 500],
  ]);
  assert.equal(requests[failureRequestStart].ifMatch, activeDomainTag(replacement.domain));
  const failurePosts = executionPosts - failurePostsStart;
  assert.equal(failurePosts, 1, "The browser replayed a POST after metadata retrieval failed");
  assert.equal(inactiveRuns, 0);

  // Recover by reloading the same page after the approved runtime is restored.
  const recoveryRequestStart = requests.length;
  const recoveryPostsStart = executionPosts;
  const recoveryInputs = [];
  await app.close();
  await serve({
    ...replacement,
    runAgent(input, signal) {
      recoveryInputs.push(input.question);
      return replacement.runAgent(input, signal);
    },
  }, serverPort);
  await command("Page.reload", { ignoreCache: true });
  await until(() => evaluate(`!!document.querySelector('#domain-input')
    && document.querySelector('#domain-input').disabled === false
    && ${resultExpression}.textContent.includes(${JSON.stringify(nextRevision)})
    && ${resultExpression}.textContent.includes(${JSON.stringify(nextManifest)})`));
  assert.equal(await evaluate("document.querySelector('#domain-input').value"), "");
  assert(await evaluate("document.querySelector('#domain-input').form.querySelector('button[type=submit]').disabled"));
  assert(!await evaluate(`${resultExpression}.querySelector('[role=alert]')`));
  assert(!await evaluate(`${resultExpression}.textContent.includes('QA gate: PASS')`));
  assert.deepEqual(requests.slice(recoveryRequestStart).map(({ url, status }) => [url, status]), [
    ["/api/v1/active-domain", 200],
  ]);
  assert.equal(executionPosts - recoveryPostsStart, 0, "Reload replayed the failed POST");
  assert.deepEqual(recoveryInputs, []);

  await evaluate("document.querySelector('#domain-input').focus()");
  await command("Input.insertText", { text: freshInput });
  await until(() => evaluate(`document.querySelector('#domain-input').value === ${JSON.stringify(freshInput)}
    && !document.querySelector('#domain-input').form.querySelector('button[type=submit]').disabled`));
  assert.equal(executionPosts - recoveryPostsStart, 0, "Entering input executed the domain before manual submission");
  assert.deepEqual(recoveryInputs, []);
  await evaluate("document.querySelector('#domain-input').form.querySelector('button[type=submit]').click()");
  await until(() => evaluate(`${resultExpression}.querySelector('[role=status]')?.textContent.includes('QA gate: PASS')`));
  assert.equal(executionPosts - recoveryPostsStart, 1, "Manual submission must issue exactly one POST");
  assert.deepEqual(recoveryInputs, [freshInput]);
  assert.deepEqual(requests.slice(recoveryRequestStart + 1), [{
    url: "/api/v1/agent-runs", status: 200, ifMatch: activeDomainTag(replacement.domain),
    revision: nextRevision, manifest: nextManifest,
  }]);
  // The legacy documents shell is opt-in; merely opening it must not execute a domain.
  const beforeLegacyPosts = executionPosts;
  const beforeLegacyRequests = requests.length;
  await command("Page.navigate", { url: app.listeningOrigin + "/legacy/docs" });
  await until(() => evaluate("!!document.querySelector('uaos-document-library') && !!document.querySelector('#question')"));
  assert.equal(await evaluate("location.pathname"), "/legacy/docs");
  assert(!await evaluate("!!document.querySelector('#task-description')"));
  assert.equal(executionPosts, beforeLegacyPosts);
  assert.deepEqual(requests.slice(beforeLegacyRequests), []);
  assert.deepEqual(exceptions, []);
  console.log(JSON.stringify({ browser: version.Browser, route: "/", workbenchAlias: "/workbench", legacyDocs: "/legacy/docs", draft: "reference-match", domain: runtime.domain,
    qaAnswer: expected, runId, journalEvents: events.length,
    revisionChange: { from: runtime.domain, to: replacement.domain, staleStatus: 412, automaticRuns: 0, manualRuns: replacementRuns },
    domainUnavailable: { staleStatus: 412, metadataStatus: 404, executionPosts: shutdownPosts, engineRuns: 0, formVisible: false },
    metadataFailure: { staleStatus: 412, metadataStatus: 500, executionPosts: failurePosts, engineRuns: inactiveRuns, formVisible: false },
    metadataRecovery: { metadataStatus: 200, initialInput: "empty", automaticPosts: 0, manualPosts: executionPosts - recoveryPostsStart, engineRuns: recoveryInputs.length },
    javascriptExceptions: exceptions.length }, null, 2));
} finally {
  try {
    if (command) await command("Browser.close").catch(() => {});
    if (socket) socket.close();
    if (browser && browser.exitCode === null && browser.signalCode === null) browser.kill();
    if (browserExited) await Promise.race([browserExited, pause(3000)]);
    if (app) await app.close();
  } finally {
    assert.equal(dirname(await realpath(root)), temporaryRoot);
    await rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
}
