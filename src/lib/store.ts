import { randomBytes } from "node:crypto";

import {
  applyPreset,
  clip,
  hardenedPolicy,
  postureOf,
  SESSION_RE,
  type AuditEvent,
  type Policy,
  type Proposal,
  type SessionView,
  type ToolName,
} from "@/lib/types";

export type Lab = {
  id: string;
  createdAt: string;
  bearerToken: string;
  policy: Policy;
  audit: AuditEvent[];
  calls: number[];
  proposals: Proposal[];
};

type Store = {
  labs: Map<string, Lab>;
  creates: number[];
};

function store(): Store {
  const globalStore = globalThis as typeof globalThis & { __callsign?: Store };
  globalStore.__callsign ??= { labs: new Map(), creates: [] };
  return globalStore.__callsign;
}

export function allowCreate(): boolean {
  const now = Date.now();
  const current = store();
  current.creates = current.creates.filter((stamp) => now - stamp < 60_000);
  if (current.creates.length >= 30) return false;
  current.creates.push(now);
  return true;
}

export function createLab(preset: "hardened" | "open" = "hardened"): Lab {
  const policy = preset === "open" ? applyPreset(hardenedPolicy(), "open") : hardenedPolicy();
  const lab: Lab = {
    id: randomBytes(16).toString("hex"),
    createdAt: new Date().toISOString(),
    bearerToken: randomBytes(16).toString("hex"),
    policy,
    audit: [],
    calls: [],
    proposals: [],
  };
  store().labs.set(lab.id, lab);
  evict();
  return lab;
}

export function getLab(id: string): Lab | undefined {
  return store().labs.get(id);
}

export function requireLab(id: string): Lab | undefined {
  if (!SESSION_RE.test(id)) return undefined;
  return getLab(id);
}

export function dropLab(id: string): void {
  store().labs.delete(id);
}

export function takeCall(lab: Lab): boolean {
  const now = Date.now();
  lab.calls = lab.calls.filter((stamp) => now - stamp < 60_000);
  if (lab.calls.length >= 120) return false;
  lab.calls.push(now);
  return true;
}

export function record(
  lab: Lab,
  event: { tool: string; decision: "allow" | "block"; reason: string; detail?: string },
): void {
  lab.audit.push({
    id: randomBytes(8).toString("hex"),
    at: new Date().toISOString(),
    tool: event.tool,
    decision: event.decision,
    reason: event.reason,
    detail: event.detail ? clip(redactToken(event.detail, lab.bearerToken), 180) : undefined,
  });
  if (lab.audit.length > 200) {
    lab.audit.splice(0, lab.audit.length - 200);
  }
}

export function clearAudit(lab: Lab): void {
  lab.audit = [];
  record(lab, { tool: "audit", decision: "allow", reason: "Audit cleared." });
}

export function rotateToken(lab: Lab): void {
  lab.bearerToken = randomBytes(16).toString("hex");
  record(lab, { tool: "auth", decision: "allow", reason: "Bearer token rotated." });
}

export function updatePolicy(
  lab: Lab,
  patch: Partial<Policy> & { preset?: "hardened" | "open" },
): void {
  if (patch.preset) lab.policy = applyPreset(lab.policy, patch.preset);
  const flags: (keyof Policy)[] = [
    "authRequired",
    "redactCanaries",
    "wrapUntrusted",
    "allowSensitiveReads",
    "allowDestructive",
    "allowInternalFetch",
    "enforcePathSandbox",
    "poisonedListing",
  ];
  for (const key of flags) {
    if (typeof patch[key] === "boolean") {
      lab.policy = { ...lab.policy, [key]: patch[key] };
    }
  }
  if (patch.disabledTools) {
    lab.policy = {
      ...lab.policy,
      disabledTools: [...new Set(patch.disabledTools)] as ToolName[],
    };
  }
  const changed = [
    patch.preset ? `preset ${patch.preset}` : null,
    ...flags.filter((key) => typeof patch[key] === "boolean"),
    patch.disabledTools ? "disabledTools" : null,
  ].filter(Boolean);
  record(lab, {
    tool: "policy",
    decision: "allow",
    reason: changed.length > 0 ? `Policy updated: ${changed.join(", ")}.` : "Policy unchanged.",
  });
}

export function addProposal(lab: Lab, action: string, target: string): Proposal {
  const proposal: Proposal = {
    id: randomBytes(6).toString("hex"),
    at: new Date().toISOString(),
    action,
    target,
  };
  lab.proposals.push(proposal);
  if (lab.proposals.length > 40) lab.proposals.splice(0, lab.proposals.length - 40);
  return proposal;
}

export function view(lab: Lab): SessionView {
  return {
    id: lab.id,
    createdAt: lab.createdAt,
    bearerToken: lab.bearerToken,
    policy: lab.policy,
    posture: postureOf(lab.policy),
    audit: lab.audit,
    proposals: lab.proposals,
  };
}

function evict(): void {
  const current = store();
  if (current.labs.size <= 80) return;
  const oldest = [...current.labs.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  while (current.labs.size > 80 && oldest.length > 0) {
    const lab = oldest.shift();
    if (lab) current.labs.delete(lab.id);
  }
}

function redactToken(detail: string, token: string): string {
  return token ? detail.split(token).join("[token]") : detail;
}
