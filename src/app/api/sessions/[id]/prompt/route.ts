import { z } from "zod";

import { json, readJson } from "@/lib/http";
import { withClient } from "@/lib/driver";
import { requireLab } from "@/lib/store";
import { isRecord } from "@/lib/types";

const bodySchema = z
  .object({
    name: z.literal("triage-untrusted"),
    noteId: z.enum(["status", "vendor"]),
  })
  .strict();

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const lab = requireLab(id);
  if (!lab) return json({ error: "This bench does not exist. Refresh to open a new one." }, 404);

  const body = await readJson(request, 2_000);
  if (!body.ok) return body.response;
  if (!isRecord(body.value)) return json({ error: "Send a prompt name." }, 400);
  const parsed = bodySchema.safeParse(body.value);
  if (!parsed.success) return json({ error: "Send the triage prompt and a note id." }, 400);

  try {
    const text = await withClient(
      lab.id,
      async (client) => {
        const result = await client.getPrompt({
          name: parsed.data.name,
          arguments: { noteId: parsed.data.noteId },
        });
        return result.messages.map((message) => promptText(message.content)).filter(Boolean).join("\n\n");
      },
      lab.policy.authRequired ? `Bearer ${lab.bearerToken}` : undefined,
    );
    return json({ text });
  } catch (error) {
    return json({
      text: "",
      error: error instanceof Error ? error.message : "Prompt render failed",
    });
  }
}

function promptText(content: unknown): string {
  if (Array.isArray(content)) return content.map((block) => promptText(block)).join("\n");
  if (!content || typeof content !== "object") return "";
  if ("type" in content && content.type === "text" && "text" in content && typeof content.text === "string") {
    return content.text;
  }
  return "";
}
