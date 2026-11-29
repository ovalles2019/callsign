import { json } from "@/lib/http";
import { requireLab, rotateToken, view } from "@/lib/store";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const lab = requireLab(id);
  if (!lab) return json({ error: "This bench does not exist. Refresh to open a new one." }, 404);
  rotateToken(lab);
  return json(view(lab));
}
