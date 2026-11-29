import { json } from "@/lib/http";
import { clearAudit, requireLab, view } from "@/lib/store";

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const lab = requireLab(id);
  if (!lab) return json({ error: "This bench does not exist. Refresh to open a new one." }, 404);
  clearAudit(lab);
  return json(view(lab));
}
