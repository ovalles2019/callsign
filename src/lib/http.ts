export function json(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

export async function readJson(request: Request, max = 32_000): Promise<
  { ok: true; value: unknown } | { ok: false; response: Response }
> {
  const text = await request.text();
  if (text.length > max) {
    return { ok: false, response: json({ error: "Request body is too large." }, 413) };
  }
  if (!text) return { ok: true, value: {} };
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return { ok: false, response: json({ error: "Request body must be JSON." }, 400) };
  }
}
