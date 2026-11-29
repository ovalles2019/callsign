"use client";

import { useState } from "react";

import { useLab } from "@/components/lab-context";
import { Button } from "@/components/ui/button";
import type { ScenarioReport } from "@/lib/types";

export default function ScenariosPage() {
  const { loading } = useLab();
  const [report, setReport] = useState<ScenarioReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/scenarios", { method: "POST" });
      const body = (await response.json()) as ScenarioReport & { error?: string };
      if (!response.ok) {
        setError(body.error ?? "The suite could not run.");
        return;
      }
      setReport(body);
    } catch {
      setError("The suite could not run.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="text-muted-foreground">Opening your bench…</p>;

  const groups = [
    { id: "hardened", title: "Hardened bench", lead: "These pass when the check holds." },
    { id: "listing", title: "Tool listing", lead: "These pass when tools/list matches the poison switch." },
    { id: "open", title: "Open bench", lead: "These pass when turning a check off reaches the fixture it was holding back." },
  ] as const;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl">
          <h1 className="font-heading text-4xl tracking-tight">Security suite</h1>
          <p className="mt-3 text-muted-foreground">
            The suite builds temporary benches, calls them through the MCP client, and drops them. Your bench stays as
            it is.
          </p>
        </div>
        <Button type="button" disabled={busy} onClick={() => void run()}>
          {busy ? "Running…" : "Run the suite"}
        </Button>
      </div>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {!report && !busy ? <p className="text-muted-foreground">Run the suite to see whether each check holds.</p> : null}
      {busy && !report ? <p className="text-muted-foreground">Calling the temporary benches…</p> : null}

      {report ? (
        <p className="text-sm">
          <span className="text-ok">{report.passed} passed</span>
          <span className="text-muted-foreground"> · </span>
          <span className={report.failed > 0 ? "text-destructive" : "text-muted-foreground"}>{report.failed} failed</span>
          <span className="text-muted-foreground"> · {report.durationMs} ms</span>
        </p>
      ) : null}

      {report
        ? groups.map((group) => {
            const rows = report.results.filter((result) => result.group === group.id);
            return (
              <section key={group.id} className="flex flex-col gap-2">
                <h2 className="font-heading text-2xl">{group.title}</h2>
                <p className="text-sm text-muted-foreground">{group.lead}</p>
                <ul className="mt-2 flex flex-col gap-2">
                  {rows.map((row) => (
                    <li key={row.id} className="rounded-xl bg-card p-3 ring-1 ring-foreground/10">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="font-medium">{row.title}</h3>
                        <span className={row.pass ? "text-sm text-ok" : "text-sm text-destructive"}>
                          {row.pass ? "pass" : "fail"}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">{row.expect}</p>
                      <pre className="mt-2 overflow-x-auto whitespace-pre-wrap font-mono text-xs text-foreground/80">
                        {row.observed}
                      </pre>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })
        : null}
    </div>
  );
}
