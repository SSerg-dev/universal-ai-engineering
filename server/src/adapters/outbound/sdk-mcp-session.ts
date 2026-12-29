import { Client, SdkError, SdkErrorCode } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

import type { McpSessionPort } from "../../application/ports/mcp-session-port.js";
import {
  MCP_CALL_META_KEY, MCP_PROTOCOL_VERSION, MCP_RUN_META_KEY, McpBoundaryError,
  type McpReadCall,
} from "../../domain/mcp-contracts.js";

export interface SdkMcpSessionOptions {
  readonly command: string;
  readonly args: readonly string[];
}

// Pinned stdio discovery and tool listing each wait for a cold server process.
// The caller's 4 s tool / 5 s run deadlines remain the authoritative outer bounds.
const MCP_STARTUP_REQUEST_TIMEOUT_MS = 2_000;
const MCP_CALL_TIMEOUT_MS = 1_000;

export class SdkMcpSession implements McpSessionPort {
  readonly #client = new Client({ name: "uaos-host", version: "0.1.0" }, {
    versionNegotiation: { mode: { pin: MCP_PROTOCOL_VERSION }, probe: { timeoutMs: MCP_STARTUP_REQUEST_TIMEOUT_MS, maxRetries: 0 } },
    listMaxPages: 1,
  });
  readonly #transport: StdioClientTransport;

  constructor(options: SdkMcpSessionOptions) {
    this.#transport = new StdioClientTransport({
      command: options.command, args: [...options.args], stderr: "ignore", maxBufferSize: 128 * 1024,
    });
  }

  async connect(signal: AbortSignal): Promise<unknown> {
    try {
      await this.#client.connect(this.#transport, { signal, timeout: MCP_STARTUP_REQUEST_TIMEOUT_MS });
    } catch (error) {
      if (error instanceof SdkError && error.code === SdkErrorCode.EraNegotiationFailed) {
        throw new McpBoundaryError("MCP_NEGOTIATION_FAILED");
      }
      throw error;
    }
    return {
      era: this.#client.getProtocolEra(),
      protocolVersion: this.#client.getNegotiatedProtocolVersion(),
      serverId: this.#client.getServerVersion()?.name,
      serverVersion: this.#client.getServerVersion()?.version,
      supportsTools: this.#client.getServerCapabilities()?.tools !== undefined,
    };
  }

  listTools(signal: AbortSignal): Promise<unknown> {
    return this.#client.listTools(undefined, { signal, timeout: MCP_STARTUP_REQUEST_TIMEOUT_MS });
  }

  callTool(input: McpReadCall, signal: AbortSignal): Promise<unknown> {
    return this.#client.callTool({
      name: input.name,
      arguments: input.arguments,
      _meta: { [MCP_RUN_META_KEY]: input.context.runId, [MCP_CALL_META_KEY]: input.context.callId },
    }, { signal, timeout: MCP_CALL_TIMEOUT_MS });
  }

  close(): Promise<void> {
    return this.#client.close();
  }
}
