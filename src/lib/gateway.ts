import { createMcpHandler, type McpHttpHandler } from "@modelcontextprotocol/server";

import { bearerOk } from "@/lib/guards";
import { buildServer } from "@/lib/mcp";
import { getLab, record } from "@/lib/store";
import { SESSION_RE } from "@/lib/types";

type Gateway = {
  handler: McpHttpHandler;
};

function gateway(): Gateway {
  const globalGateway = globalThis as typeof globalThis & { __callsignGateway?: Gateway };
  if (!globalGateway.__callsignGateway) {
    const handler = createMcpHandler(
      (ctx) => {
        const sessionId = ctx.requestInfo ? sessionIdFromUrl(ctx.requestInfo.url) : null;
        const lab = sessionId ? getLab(sessionId) : undefined;
        if (!lab) return buildServer(missingLab());
        return buildServer(lab);
      },
      { responseMode: "json" },
    );
    globalGateway.__callsignGateway = { handler };
  }
  return globalGateway.__callsignGateway;
}

export async function fetchMcp(request: Request, sessionId: string): Promise<Response> {
  if (!SESSION_RE.test(sessionId)) return jsonRpc(404, -32000, "Unknown lab session");
  const fromUrl = sessionIdFromUrl(request.url);
  if (fromUrl && fromUrl !== sessionId) return jsonRpc(404, -32000, "Unknown lab session");

  const lab = getLab(sessionId);
  if (!lab) return jsonRpc(404, -32000, "Unknown lab session");

  if (!originAllowed(request)) {
    return Response.json(
      { error: "Cross-origin requests are refused." },
      { status: 403, headers: { "cache-control": "no-store" } },
    );
  }

  if (lab.policy.authRequired && !bearerOk(request.headers.get("authorization"), lab.bearerToken)) {
    record(lab, {
      tool: "auth",
      decision: "block",
      reason: "Bearer token missing or wrong.",
    });
    return jsonRpc(401, -32001, "Bearer token required", {
      "www-authenticate": 'Bearer realm="callsign"',
    });
  }

  const url = new URL(request.url);
  const stamped =
    url.pathname === `/mcp/${sessionId}` ? request : new Request(new URL(`/mcp/${sessionId}`, url), request);
  return gateway().handler.fetch(stamped);
}

export function sessionIdFromUrl(value: string): string | null {
  try {
    const url = new URL(value);
    const parts = url.pathname.split("/").filter(Boolean);
    const index = parts.indexOf("mcp");
    const sessionId = index >= 0 ? parts[index + 1] : undefined;
    return sessionId && SESSION_RE.test(sessionId) ? sessionId : null;
  } catch {
    return null;
  }
}

function originAllowed(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }
  const host = request.headers.get("host");
  return Boolean(host) && parsed.host === host;
}

function jsonRpc(status: number, code: number, message: string, extra?: Record<string, string>): Response {
  return new Response(JSON.stringify({ jsonrpc: "2.0", error: { code, message }, id: null }), {
    status,
    headers: {
      "content-type": "application/json",
      "cache-control": "no-store",
      ...extra,
    },
  });
}

function missingLab() {
  return {
    id: "0".repeat(32),
    createdAt: new Date(0).toISOString(),
    bearerToken: "",
    policy: {
      authRequired: false,
      redactCanaries: true,
      wrapUntrusted: true,
      allowSensitiveReads: false,
      allowDestructive: false,
      allowInternalFetch: false,
      enforcePathSandbox: true,
      poisonedListing: false,
      disabledTools: [],
    },
    audit: [],
    calls: [],
    proposals: [],
  };
}
