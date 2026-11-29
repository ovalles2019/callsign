import { z } from "zod";

import { json, readJson } from "@/lib/http";
import { withClient } from "@/lib/driver";
import { requireLab, view } from "@/lib/store";
import { isRecord } from "@/lib/types";

const bodySchema = z.object({ uri: z.string().min(1).max(200) }).strict();

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const lab = requireLab(id);
  if (!lab) return json({ error: "This bench does not exist. Refresh to open a new one." }, 404);

  const body = await readJson(request, 2_000);
  if (!body.ok) return body.response;
  if (!isRecord(body.value)) return json({ error: "Send a resource URI." }, 400);
  const parsed = bodySchema.safeParse(body.value);
  if (!parsed.success) return json({ error: "Send a resource URI." }, 400);

  try {
    const text = await withClient(
      lab.id,
      async (client) => {
        const result = await client.readResource({ uri: parsed.data.uri });
        return result.contents
          .map((item) => ("text" in item && typeof item.text === "string" ? item.text : ""))
          .filter(Boolean)
          .join("\n");
      },
      lab.policy.authRequired ? `Bearer ${lab.bearerToken}` : undefined,
    );
    return json({ text, session: view(lab) });
  } catch (error) {
    return json({
      text: "",
      error: error instanceof Error ? error.message : "Resource read failed",
      session: view(lab),
    });
  }
}
