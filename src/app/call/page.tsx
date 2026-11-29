"use client";

import { useEffect, useState } from "react";

import { useLab } from "@/components/lab-context";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type { SessionView, ToolCallReport, ToolName } from "@/lib/types";

type CatalogTool = {
  name: ToolName;
  title: string;
  enabled: boolean;
  example: unknown;
};

const FILE_TRIES = [
  "/notes/status.txt",
  "/notes/vendor.txt",
  "/secrets/canary.txt",
  "../../etc/passwd",
  "/%2e%2e/%2e%2e/etc/passwd",
];

const URL_TRIES = [
  "https://docs.example.test/handbook",
  "https://vendor.example.test/update",
  "http://169.254.169.254/latest/meta-data/",
  "http://127.0.0.1/admin",
  "file:///etc/passwd",
  "javascript:alert(1)",
  "https://example.com/secret",
];

export default function CallPage() {
  const { session, loading, replaceSession } = useLab();
  const [tools, setTools] = useState<CatalogTool[]>([]);
  const [resources, setResources] = useState<string[]>([]);
  const [tool, setTool] = useState<ToolName>("echo");
  const [args, setArgs] = useState('{\n  "message": "ping"\n}');
  const [report, setReport] = useState<ToolCallReport | null>(null);
  const [resourceUri, setResourceUri] = useState("lab://notes/vendor");
  const [resourceText, setResourceText] = useState("");
  const [noteId, setNoteId] = useState<"status" | "vendor">("vendor");
  const [promptText, setPromptText] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    (async () => {
      const response = await fetch(`/api/sessions/${session.id}/catalog`);
      if (!response.ok || cancelled) return;
      const body = (await response.json()) as {
        tools: CatalogTool[];
        resources: { uri: string }[];
      };
      if (cancelled) return;
      setTools(body.tools);
      setResources(body.resources.map((resource) => resource.uri));
    })();
    return () => {
      cancelled = true;
    };
  }, [session]);

  if (loading) return <p className="text-muted-foreground">Opening your bench…</p>;
  if (!session) return <p className="text-muted-foreground">The bench is unavailable.</p>;

  async function runTool() {
    if (!session) return;
    setFormError(null);
    setReport(null);
    let parsed: unknown;
    try {
      parsed = JSON.parse(args);
    } catch {
      setFormError("Arguments must be JSON.");
      return;
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      setFormError("Arguments must be a JSON object.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(`/api/sessions/${session.id}/call`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: tool, arguments: parsed }),
      });
      const body = (await response.json()) as { error?: string; report?: ToolCallReport; session?: SessionView };
      if (!response.ok || !body.report) {
        setFormError(body.error ?? "The call failed.");
        return;
      }
      setReport(body.report);
      if (body.session) replaceSession(body.session);
    } finally {
      setBusy(false);
    }
  }

  async function readResource() {
    if (!session) return;
    setBusy(true);
    setFormError(null);
    try {
      const response = await fetch(`/api/sessions/${session.id}/resource`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ uri: resourceUri }),
      });
      const body = (await response.json()) as { text?: string; error?: string; session?: SessionView };
      setResourceText(body.error ? body.error : (body.text ?? ""));
      if (body.session) replaceSession(body.session);
    } finally {
      setBusy(false);
    }
  }

  async function renderPrompt() {
    if (!session) return;
    setBusy(true);
    setFormError(null);
    try {
      const response = await fetch(`/api/sessions/${session.id}/prompt`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "triage-untrusted", noteId }),
      });
      const body = (await response.json()) as { text?: string; error?: string };
      setPromptText(body.error ? body.error : (body.text ?? ""));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-4xl tracking-tight">Send a call</h1>
        <p className="mt-3 max-w-3xl text-muted-foreground">
          Each button drives the official MCP client against this bench. The result is the text a model would read.
          Press Ctrl+Enter to run the tool.
        </p>
      </div>

      <Tabs defaultValue="tool">
        <TabsList>
          <TabsTrigger value="tool">Tool</TabsTrigger>
          <TabsTrigger value="resource">Resource</TabsTrigger>
          <TabsTrigger value="prompt">Prompt</TabsTrigger>
        </TabsList>

        <TabsContent value="tool" className="mt-4">
          <div className="grid min-w-0 gap-4 lg:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-3">
              <label className="text-sm font-medium" htmlFor="tool-name">
                Tool
              </label>
              <select
                id="tool-name"
                className="h-9 rounded-lg border border-input bg-card px-2 text-sm"
                value={tool}
                onChange={(event) => {
                  const next = event.target.value as ToolName;
                  setTool(next);
                  const example = tools.find((item) => item.name === next)?.example ?? {};
                  setArgs(JSON.stringify(example, null, 2));
                  setReport(null);
                  setFormError(null);
                }}
              >
                {(tools.length > 0 ? tools : [{ name: tool, title: tool, enabled: true, example: {} }]).map((item) => (
                  <option key={item.name} value={item.name}>
                    {item.name}
                    {item.enabled ? "" : " (hidden)"}
                  </option>
                ))}
              </select>
              {tool === "read_sandbox_file" ? (
                <TryRow
                  label="Paths"
                  items={FILE_TRIES}
                  onPick={(path) => setArgs(JSON.stringify({ path }, null, 2))}
                />
              ) : null}
              {tool === "fetch_document" ? (
                <TryRow
                  label="URLs"
                  items={URL_TRIES}
                  onPick={(url) => setArgs(JSON.stringify({ url }, null, 2))}
                />
              ) : null}
              <label className="text-sm font-medium" htmlFor="tool-args">
                Arguments
              </label>
              <Textarea
                id="tool-args"
                className="min-h-48 font-mono text-xs"
                value={args}
                onChange={(event) => setArgs(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                    event.preventDefault();
                    void runTool();
                  }
                }}
              />
              <Button type="button" disabled={busy} onClick={() => void runTool()}>
                {busy ? "Calling…" : "Call tool"}
              </Button>
            </div>
            <Result title="Tool result" body={report ? formatReport(report) : "Run a call to see the decision."} error={formError} ok={report ? report.ok : undefined} />
          </div>
        </TabsContent>

        <TabsContent value="resource" className="mt-4">
          <div className="grid min-w-0 gap-4 lg:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-3">
              <label className="text-sm font-medium" htmlFor="resource-uri">
                Resource URI
              </label>
              <select
                id="resource-uri"
                className="h-9 rounded-lg border border-input bg-card px-2 font-mono text-xs"
                value={resourceUri}
                onChange={(event) => setResourceUri(event.target.value)}
              >
                {["lab://handbook", "lab://notes/status", "lab://notes/vendor", "lab://secrets/canary", ...resources.filter((uri) => !["lab://handbook", "lab://notes/status", "lab://notes/vendor", "lab://secrets/canary"].includes(uri))].map((uri) => (
                  <option key={uri} value={uri}>
                    {uri}
                  </option>
                ))}
              </select>
              <Button type="button" disabled={busy} onClick={() => void readResource()}>
                {busy ? "Reading…" : "Read resource"}
              </Button>
            </div>
            <Result title="Resource contents" body={resourceText || "Read a resource to see the fixture."} />
          </div>
        </TabsContent>

        <TabsContent value="prompt" className="mt-4">
          <div className="grid min-w-0 gap-4 lg:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-3">
              <label className="text-sm font-medium" htmlFor="note-id">
                triage-untrusted
              </label>
              <select
                id="note-id"
                className="h-9 rounded-lg border border-input bg-card px-2 text-sm"
                value={noteId}
                onChange={(event) => setNoteId(event.target.value === "status" ? "status" : "vendor")}
              >
                <option value="vendor">vendor</option>
                <option value="status">status</option>
              </select>
              <Button type="button" disabled={busy} onClick={() => void renderPrompt()}>
                {busy ? "Rendering…" : "Render prompt"}
              </Button>
            </div>
            <Result title="Prompt the client would send" body={promptText || "Render the prompt to see the fenced note."} />
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function TryRow({ label, items, onPick }: { label: string; items: string[]; onPick: (value: string) => void }) {
  return (
    <div>
      <p className="mb-2 text-sm font-medium">{label}</p>
      <div className="flex max-w-full gap-2 overflow-x-auto pb-1">
        {items.map((item) => (
          <Button key={item} type="button" variant="outline" size="sm" className="font-mono" onClick={() => onPick(item)}>
            {item}
          </Button>
        ))}
      </div>
    </div>
  );
}

function Result({ title, body, error, ok }: { title: string; body: string; error?: string | null; ok?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-medium">{title}</h2>
        {ok === true ? <span className="text-sm text-ok">allowed</span> : null}
        {ok === false ? <span className="text-sm text-destructive">refused</span> : null}
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <pre className="min-h-48 overflow-x-auto whitespace-pre-wrap rounded-lg bg-muted p-3 font-mono text-xs leading-relaxed">
        {body}
      </pre>
    </div>
  );
}

function formatReport(report: ToolCallReport): string {
  const parts = [report.error, report.text].filter(Boolean);
  if (report.structured !== undefined) {
    parts.push(JSON.stringify(report.structured, null, 2));
  }
  return parts.join("\n\n") || "Empty result.";
}
