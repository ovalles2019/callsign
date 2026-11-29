import { json, readJson } from "@/lib/http";
import { callTool } from "@/lib/driver";
import { requireLab, view } from "@/lib/store";
import { isRecord, isToolName } from "@/lib/types";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const lab = requireLab(id);
  if (!lab) return json({ error: "This bench does not exist. Refresh to open a new one." }, 404);

  const body = await readJson(request);
  if (!body.ok) return body.response;
  if (!isRecord(body.value) || typeof body.value.name !== "string" || !isRecord(body.value.arguments)) {
    return json({ error: "Send a tool name and an arguments object." }, 400);
  }
  if (!isToolName(body.value.name)) return json({ error: "Unknown tool name." }, 400);

  try {
    const report = await callTool(
      lab.id,
      body.value.name,
      body.value.arguments,
      lab.policy.authRequired ? `Bearer ${lab.bearerToken}` : undefined,
    );
    return json({ report, session: view(lab) });
  } catch (error) {
    console.error("tool call failed", error instanceof Error ? error.message : "unknown");
    return json({ error: "The bench failed to run that call." }, 500);
  }
}
