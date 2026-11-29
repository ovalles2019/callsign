import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";

import { fetchMcp } from "@/lib/gateway";
import type { ToolCallReport } from "@/lib/types";

export async function withClient<T>(
  sessionId: string,
  run: (client: Client) => Promise<T>,
  authorization?: string,
): Promise<T> {
  const transport = new StreamableHTTPClientTransport(new URL(`http://lab.local/mcp/${sessionId}`), {
    fetch: (url, init) => fetchMcp(new Request(url, init), sessionId),
    requestInit: authorization ? { headers: { authorization } } : undefined,
  });
  const client = new Client(
    { name: "callsign-console", version: "1.0.0" },
    { versionNegotiation: { mode: "auto" } },
  );
  try {
    await client.connect(transport);
    return await run(client);
  } finally {
    await client.close().catch(() => undefined);
  }
}

export async function callTool(
  sessionId: string,
  name: string,
  args: Record<string, unknown>,
  authorization?: string,
): Promise<ToolCallReport> {
  try {
    return await withClient(
      sessionId,
      async (client) => {
        const result = await client.callTool({ name, arguments: args });
        return {
          ok: result.isError !== true,
          isError: result.isError === true,
          text: textOf(result.content),
          structured: result.structuredContent,
        };
      },
      authorization,
    );
  } catch (error) {
    return {
      ok: false,
      isError: true,
      text: "",
      structured: undefined,
      error: error instanceof Error ? error.message : "Tool call failed",
    };
  }
}

export function textOf(content: ReadonlyArray<{ type: string; text?: string }> | undefined): string {
  return (content ?? [])
    .map((block) => (block.type === "text" ? (block.text ?? "") : ""))
    .filter(Boolean)
    .join("\n");
}
