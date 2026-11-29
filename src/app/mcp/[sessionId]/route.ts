import { fetchMcp } from "@/lib/gateway";

async function handle(request: Request, context: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await context.params;
  return fetchMcp(request, sessionId);
}

export const GET = handle;
export const POST = handle;
export const DELETE = handle;
