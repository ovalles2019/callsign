import { z } from "zod";

import { json, readJson } from "@/lib/http";
import { requireLab, updatePolicy, view } from "@/lib/store";
import { isRecord, TOOL_NAMES } from "@/lib/types";

const patchSchema = z
  .object({
    preset: z.enum(["hardened", "open"]).optional(),
    authRequired: z.boolean().optional(),
    redactCanaries: z.boolean().optional(),
    wrapUntrusted: z.boolean().optional(),
    allowSensitiveReads: z.boolean().optional(),
    allowDestructive: z.boolean().optional(),
    allowInternalFetch: z.boolean().optional(),
    enforcePathSandbox: z.boolean().optional(),
    poisonedListing: z.boolean().optional(),
    disabledTools: z.array(z.enum(TOOL_NAMES)).optional(),
  })
  .strict();

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const lab = requireLab(id);
  if (!lab) return json({ error: "This bench does not exist. Refresh to open a new one." }, 404);

  const body = await readJson(request, 8_000);
  if (!body.ok) return body.response;
  if (!isRecord(body.value)) return json({ error: "Policy patch must be an object." }, 400);

  const parsed = patchSchema.safeParse(body.value);
  if (!parsed.success) return json({ error: "Policy patch has an unknown or invalid field." }, 400);
  updatePolicy(lab, parsed.data);
  return json(view(lab));
}
