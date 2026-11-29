import { serveStdio } from "@modelcontextprotocol/server/stdio";

import { buildServer } from "@/lib/mcp";
import { createLab } from "@/lib/store";

const preset = process.env.CALLSIGN_PRESET === "open" ? "open" : "hardened";
const lab = createLab(preset);

console.error(`Callsign stdio server ready. Preset: ${preset}.`);
serveStdio(() => buildServer(lab));
