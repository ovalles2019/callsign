"use client";

import { useEffect, useState } from "react";

import { useLab } from "@/components/lab-context";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import type { ToolName } from "@/lib/types";

type Catalog = {
  tools: {
    name: ToolName;
    title: string;
    description: string;
    enabled: boolean;
    annotations: {
      readOnlyHint?: boolean;
      destructiveHint?: boolean;
      idempotentHint?: boolean;
      openWorldHint?: boolean;
    } | null;
    inputSchema: unknown;
    example: unknown;
  }[];
  resources: { uri: string; name: string; description: string }[];
  prompts: { name: string; title: string; description: string }[];
};

export default function ToolsPage() {
  const { session, loading, saving, updatePolicy } = useLab();
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const policyKey = session
    ? [
        session.id,
        session.policy.poisonedListing,
        session.policy.disabledTools.join(","),
        session.policy.allowSensitiveReads,
        session.policy.wrapUntrusted,
        session.policy.authRequired,
      ].join(":")
    : "";

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    (async () => {
      setError(null);
      const response = await fetch(`/api/sessions/${session.id}/catalog`);
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        if (!cancelled) setError(body.error ?? "The tool list could not be loaded.");
        return;
      }
      const body = (await response.json()) as Catalog;
      if (!cancelled) setCatalog(body);
    })();
    return () => {
      cancelled = true;
    };
  }, [session, policyKey]);

  if (loading) return <p className="text-muted-foreground">Opening your bench…</p>;
  if (!session) return <p className="text-muted-foreground">The bench is unavailable.</p>;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-4xl tracking-tight">What the client is told</h1>
        <p className="mt-3 max-w-3xl text-muted-foreground">
          This list is the live <span className="font-mono text-sm">tools/list</span> response. Annotations are hints
          from the server. A client should treat them as labels, and keep its own allowlist.
        </p>
      </div>

      {session.policy.poisonedListing ? (
        <p className="rounded-lg border border-warn/40 bg-warn/10 px-3 py-2 text-sm">
          Poisoned listing is on. The lookup_note description below is what the next client receives.
        </p>
      ) : null}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {!catalog && !error ? <p className="text-muted-foreground">Loading the tool list…</p> : null}

      <div className="flex flex-col gap-3">
        {catalog?.tools.map((tool) => (
          <article key={tool.name} className="rounded-xl bg-card p-4 ring-1 ring-foreground/10">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-heading text-2xl">{tool.title}</h2>
                <p className="font-mono text-xs text-muted-foreground">{tool.name}</p>
              </div>
              <div className="flex items-center gap-2">
                <span id={`${tool.name}-enabled`} className="text-sm text-muted-foreground">
                  {tool.enabled ? "Listed" : "Hidden"}
                </span>
                <Switch
                  checked={tool.enabled}
                  disabled={saving}
                  aria-labelledby={`${tool.name}-enabled`}
                  onCheckedChange={(next) => {
                    const disabled = new Set(session.policy.disabledTools);
                    if (next) disabled.delete(tool.name);
                    else disabled.add(tool.name);
                    void updatePolicy({ disabledTools: [...disabled] });
                  }}
                />
              </div>
            </div>
            <p className="mt-3 text-sm leading-relaxed">{tool.description}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {tool.annotations?.readOnlyHint ? <Badge variant="secondary">read only</Badge> : null}
              {tool.annotations?.destructiveHint ? <Badge variant="destructive">destructive</Badge> : null}
              {tool.annotations?.openWorldHint ? <Badge variant="outline">open world</Badge> : null}
              {tool.annotations?.idempotentHint ? <Badge variant="outline">idempotent</Badge> : null}
              {!tool.enabled ? <Badge variant="outline">absent from tools/list</Badge> : null}
            </div>
            {tool.inputSchema ? (
              <pre className="mt-3 overflow-x-auto rounded-lg bg-muted p-3 font-mono text-xs">
                {JSON.stringify(tool.inputSchema, null, 2)}
              </pre>
            ) : null}
          </article>
        ))}
      </div>

      {catalog ? (
        <section className="grid gap-4 md:grid-cols-2">
          <div>
            <h2 className="font-heading text-2xl">Resources</h2>
            <ul className="mt-3 flex flex-col gap-2">
              {catalog.resources.map((resource) => (
                <li key={resource.uri} className="rounded-lg bg-card px-3 py-2 ring-1 ring-foreground/10">
                  <p className="font-mono text-xs">{resource.uri}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{resource.description}</p>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="font-heading text-2xl">Prompts</h2>
            <ul className="mt-3 flex flex-col gap-2">
              {catalog.prompts.map((prompt) => (
                <li key={prompt.name} className="rounded-lg bg-card px-3 py-2 ring-1 ring-foreground/10">
                  <p className="font-medium">{prompt.title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{prompt.description}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}
    </div>
  );
}
