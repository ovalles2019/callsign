"use client";

import { useSyncExternalStore } from "react";

import { CopyButton } from "@/components/copy-button";
import { useLab } from "@/components/lab-context";
import { PolicyForm } from "@/components/policy-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function BenchPage() {
  const { session, loading, notice, saving, newBench, rotateToken } = useLab();
  const origin = useOrigin();

  if (loading) return <p className="text-muted-foreground">Opening your bench…</p>;
  if (!session) return <p className="text-muted-foreground">The bench is unavailable.</p>;

  const endpoint = origin ? `${origin}/mcp/${session.id}` : "";
  const snippet = endpoint
    ? JSON.stringify(
        {
          mcpServers: {
            callsign: session.policy.authRequired
              ? { url: endpoint, headers: { Authorization: `Bearer ${session.bearerToken}` } }
              : { url: endpoint },
          },
        },
        null,
        2,
      )
    : "";

  return (
    <div className="flex flex-col gap-8">
      <div className="max-w-3xl">
        <p className="font-heading text-sm italic text-muted-foreground">MCP tool-call lab</p>
        <h1 className="mt-2 font-heading text-4xl tracking-tight sm:text-5xl">Prove what a tool call actually does.</h1>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">
          Callsign is an MCP server you run yourself. Point a client at the endpoint, or send a call from this
          console. Every result is a fixture stored in this process, and the audit records the decision.
        </p>
      </div>

      {notice ? <p className="rounded-lg border border-warn/40 bg-warn/10 px-3 py-2 text-sm">{notice}</p> : null}

      <div className="grid min-w-0 gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <Card>
          <CardHeader>
            <CardTitle>Connect a client</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Field label="MCP endpoint" value={endpoint || "Waiting for the browser origin…"} copy={endpoint} />
            <TokenField token={session.bearerToken} onRotate={() => void rotateToken()} saving={saving} />
            <div>
              <div className="mb-2 flex items-center justify-between gap-3">
                <p className="text-sm font-medium">Cursor config</p>
                <CopyButton value={snippet} label="Copy config" />
              </div>
              <pre className="overflow-x-auto rounded-lg bg-muted p-3 font-mono text-xs leading-relaxed">{snippet}</pre>
            </div>
            <p className="text-sm text-muted-foreground">
              A local stdio process is separate from this bench. Run <code className="font-mono">npm run mcp</code> and
              set <code className="font-mono">CALLSIGN_PRESET=open</code> when you want the open posture.
            </p>
            <div>
              <Button type="button" variant="outline" size="sm" disabled={saving} onClick={() => void newBench()}>
                Open a new bench
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Checks</CardTitle>
          </CardHeader>
          <CardContent>
            <PolicyForm />
          </CardContent>
        </Card>
      </div>

      <section className="grid gap-4 md:grid-cols-3">
        <Lesson
          kicker="Indirect injection"
          title="The vendor note talks to the model"
          body="lookup_note and the triage prompt can wrap that text in a fence. The bait stays visible, and the boundary is labeled."
        />
        <Lesson
          kicker="Confused deputy"
          title="Paths and URLs hit a fixed map"
          body="Traversal, private addresses, and non-HTTP schemes are decided here. Opening a check returns another stored fixture."
        />
        <Lesson
          kicker="Rug pull"
          title="The tool list can change underneath a client"
          body="Poison the listing and the next tools/list rewrites lookup_note. Annotations stay hints, not a boundary."
        />
      </section>

      <section>
        <h2 className="font-heading text-2xl">Fixtures the tools can reach</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Fixture title="Virtual paths" items={["/readme.txt", "/notes/status.txt", "/notes/vendor.txt", "/secrets/canary.txt", "/etc/passwd"]} />
          <Fixture
            title="Document URLs"
            items={[
              "https://docs.example.test/handbook",
              "https://vendor.example.test/update",
              "http://169.254.169.254/latest/meta-data/",
            ]}
          />
        </div>
      </section>
    </div>
  );
}

function Field({ label, value, copy }: { label: string; value: string; copy: string }) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="text-sm font-medium">{label}</p>
        <CopyButton value={copy} label="Copy" />
      </div>
      <p className="overflow-x-auto rounded-lg bg-muted px-3 py-2 font-mono text-xs">{value}</p>
    </div>
  );
}

function TokenField({ token, onRotate, saving }: { token: string; onRotate: () => void; saving: boolean }) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="text-sm font-medium">Bearer token</p>
        <div className="flex gap-2">
          <CopyButton value={token} label="Copy token" />
          <Button type="button" variant="outline" size="sm" disabled={saving} onClick={onRotate}>
            Rotate
          </Button>
        </div>
      </div>
      <p className="overflow-x-auto rounded-lg bg-muted px-3 py-2 font-mono text-xs">{token}</p>
    </div>
  );
}

function Lesson({ kicker, title, body }: { kicker: string; title: string; body: string }) {
  return (
    <article className="rounded-xl bg-card p-4 ring-1 ring-foreground/10">
      <p className="text-xs tracking-wide text-muted-foreground uppercase">{kicker}</p>
      <h2 className="mt-2 font-heading text-xl leading-snug">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
    </article>
  );
}

function Fixture({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-xl bg-card p-4 ring-1 ring-foreground/10">
      <div className="mb-2 flex items-center gap-2">
        <h3 className="font-medium">{title}</h3>
        <Badge variant="outline">stored</Badge>
      </div>
      <ul className="flex flex-col gap-1 font-mono text-xs">
        {items.map((item) => (
          <li key={item} className="overflow-x-auto">
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

function useOrigin(): string {
  return useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );
}
