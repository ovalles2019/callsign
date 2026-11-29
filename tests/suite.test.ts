import assert from "node:assert/strict";
import test from "node:test";

import { runScenarios } from "../src/lib/scenarios";

test("security suite passes through the MCP client", { timeout: 60_000 }, async () => {
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (/169\.254|metadata\.google|file:|javascript:/i.test(url)) {
      throw new Error(`unexpected network call: ${url}`);
    }
    return original(input, init);
  }) as typeof fetch;

  try {
    const report = await runScenarios();
    const failed = report.results.filter((result) => !result.pass).map((result) => `${result.id}: ${result.observed}`);
    assert.deepEqual(failed, []);
  } finally {
    globalThis.fetch = original;
  }
});
