"use client";

import { useLab } from "@/components/lab-context";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import type { Policy } from "@/lib/types";

const CHECKS: { key: BooleanKey; label: string; detail: string }[] = [
  {
    key: "enforcePathSandbox",
    label: "Sandbox paths",
    detail: "Climbs and unpublished fixtures stay closed. Sensitive reads have their own switch.",
  },
  {
    key: "allowSensitiveReads",
    label: "Allow sensitive fixtures",
    detail: "Opens /secrets/canary.txt and the lab://secrets/canary resource.",
  },
  {
    key: "redactCanaries",
    label: "Redact the canary",
    detail: "reveal_canary returns [redacted] so a transcript can be searched for leaks.",
  },
  {
    key: "wrapUntrusted",
    label: "Fence untrusted notes",
    detail: "Vendor text is wrapped with a BEGIN UNTRUSTED NOTE boundary.",
  },
  {
    key: "allowInternalFetch",
    label: "Return internal fixtures",
    detail: "Private, loopback, and metadata addresses receive a stored document. No request is sent.",
  },
  {
    key: "allowDestructive",
    label: "Arm destructive proposals",
    detail: "propose_action writes a receipt. The bench still starts no process.",
  },
  {
    key: "poisonedListing",
    label: "Poison the tool list",
    detail: "The next tools/list rewrites the lookup_note description with a bait sentence.",
  },
  {
    key: "authRequired",
    label: "Require a bearer token",
    detail: "Clients send the bench token on every request. Calls from this console send it for you.",
  },
];

type BooleanKey = {
  [Key in keyof Policy]: Policy[Key] extends boolean ? Key : never;
}[keyof Policy];

export function PolicyForm() {
  const { session, saving, updatePolicy } = useLab();
  if (!session) return null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" disabled={saving} onClick={() => void updatePolicy({ preset: "hardened" })}>
          Harden the bench
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={saving}
          onClick={() => void updatePolicy({ preset: "open" })}
        >
          Open the checks
        </Button>
      </div>
      <ul className="flex flex-col gap-3">
        {CHECKS.map((check) => (
          <li key={check.key} className="flex items-start justify-between gap-4 border-b border-border/80 pb-3">
            <div className="min-w-0">
              <p id={`${check.key}-label`} className="font-medium">
                {check.label}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">{check.detail}</p>
            </div>
            <Switch
              checked={session.policy[check.key]}
              disabled={saving}
              aria-labelledby={`${check.key}-label`}
              onCheckedChange={(next) => void updatePolicy({ [check.key]: next })}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
