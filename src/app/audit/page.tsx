"use client";

import { useLab } from "@/components/lab-context";
import { Button } from "@/components/ui/button";

export default function AuditPage() {
  const { session, loading, saving, clearAudit } = useLab();

  if (loading) return <p className="text-muted-foreground">Opening your bench…</p>;
  if (!session) return <p className="text-muted-foreground">The bench is unavailable.</p>;

  const events = [...session.audit].reverse();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-4xl tracking-tight">Audit</h1>
          <p className="mt-3 max-w-3xl text-muted-foreground">
            Calls, policy changes, and refused tokens land here. The bearer token is omitted. The log keeps the latest
            200 events for this bench.
          </p>
        </div>
        <Button type="button" variant="outline" disabled={saving || events.length === 0} onClick={() => void clearAudit()}>
          Clear audit
        </Button>
      </div>

      {events.length === 0 ? (
        <p className="text-muted-foreground">No calls yet. Run one from Call, or point a client at the endpoint.</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {events.map((event) => (
            <li key={event.id} className="rounded-xl bg-card px-3 py-3 ring-1 ring-foreground/10">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-mono text-sm">{event.tool}</p>
                <p className="text-xs text-muted-foreground">{formatTime(event.at)}</p>
              </div>
              <p className={event.decision === "allow" ? "mt-1 text-sm text-ok" : "mt-1 text-sm text-destructive"}>
                {event.decision}
              </p>
              <p className="mt-1 text-sm">{event.reason}</p>
              {event.detail ? (
                <p className="mt-2 overflow-x-auto font-mono text-xs text-muted-foreground">{event.detail}</p>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function formatTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "America/Chicago",
    timeZoneName: "short",
  }).format(date);
}
