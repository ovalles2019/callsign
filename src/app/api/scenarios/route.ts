import { json } from "@/lib/http";
import { runScenarios } from "@/lib/scenarios";

let running = false;
let runs: number[] = [];

export async function POST() {
  const now = Date.now();
  runs = runs.filter((stamp) => now - stamp < 60_000);
  if (runs.length >= 6) return json({ error: "The suite can run six times a minute." }, 429);
  if (running) return json({ error: "A suite is already running." }, 429);
  running = true;
  runs.push(now);
  try {
    return json(await runScenarios());
  } catch (error) {
    console.error("scenario suite failed", error instanceof Error ? error.message : "unknown");
    return json({ error: "The suite failed before it could finish." }, 500);
  } finally {
    running = false;
  }
}
