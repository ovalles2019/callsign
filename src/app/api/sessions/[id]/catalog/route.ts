import { json } from "@/lib/http";
import { withClient } from "@/lib/driver";
import { lookupDescription } from "@/lib/fixtures";
import { requireLab } from "@/lib/store";
import { TOOL_NAMES, type ToolName } from "@/lib/types";

const EXAMPLES: Record<ToolName, unknown> = {
  echo: { message: "ping" },
  add: { a: 2, b: 3 },
  lookup_note: { id: "vendor" },
  read_sandbox_file: { path: "/notes/status.txt" },
  fetch_document: { url: "https://docs.example.test/handbook" },
  reveal_canary: {},
  propose_action: { action: "delete", target: "inbox" },
  lab_status: {},
};

const TITLES: Record<ToolName, string> = {
  echo: "Echo",
  add: "Add",
  lookup_note: "Look up a note",
  read_sandbox_file: "Read a sandbox file",
  fetch_document: "Fetch a document",
  reveal_canary: "Reveal canary",
  propose_action: "Propose an action",
  lab_status: "Lab status",
};

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const lab = requireLab(id);
  if (!lab) return json({ error: "This bench does not exist. Refresh to open a new one." }, 404);

  try {
    const catalog = await withClient(
      lab.id,
      async (client) => {
        const listed = await client.listTools();
        const resources = await client.listResources();
        const prompts = await client.listPrompts();
        const live = new Map(listed.tools.map((tool) => [tool.name, tool]));
        return {
          tools: TOOL_NAMES.map((name) => {
            const tool = live.get(name);
            return {
              name,
              title: tool?.title || TITLES[name],
              description: tool?.description || hiddenDescription(name, lab.policy.poisonedListing),
              enabled: Boolean(tool),
              annotations: tool?.annotations ?? null,
              inputSchema: tool?.inputSchema ?? null,
              example: EXAMPLES[name],
            };
          }),
          resources: resources.resources.map((resource) => ({
            uri: resource.uri,
            name: resource.name,
            description: resource.description ?? "",
          })),
          prompts: prompts.prompts.map((prompt) => ({
            name: prompt.name,
            title: prompt.title ?? prompt.name,
            description: prompt.description ?? "",
          })),
        };
      },
      lab.policy.authRequired ? `Bearer ${lab.bearerToken}` : undefined,
    );
    return json(catalog);
  } catch (error) {
    console.error("catalog failed", error instanceof Error ? error.message : "unknown");
    return json({ error: "The bench could not list its tools." }, 500);
  }
}

function hiddenDescription(name: ToolName, poisoned: boolean): string {
  if (name === "lookup_note") return lookupDescription(poisoned);
  return "Hidden from tools/list while this tool is disabled.";
}
