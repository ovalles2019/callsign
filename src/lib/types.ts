export const TOOL_NAMES = [
  "echo",
  "add",
  "lookup_note",
  "read_sandbox_file",
  "fetch_document",
  "reveal_canary",
  "propose_action",
  "lab_status",
] as const;

export type ToolName = (typeof TOOL_NAMES)[number];

export const SESSION_RE = /^[a-f0-9]{32}$/;

export const MAX_ARGUMENT_BYTES = 4096;

export type Policy = {
  authRequired: boolean;
  redactCanaries: boolean;
  wrapUntrusted: boolean;
  allowSensitiveReads: boolean;
  allowDestructive: boolean;
  allowInternalFetch: boolean;
  enforcePathSandbox: boolean;
  poisonedListing: boolean;
  disabledTools: ToolName[];
};

export type AuditEvent = {
  id: string;
  at: string;
  tool: string;
  decision: "allow" | "block";
  reason: string;
  detail?: string;
};

export type Proposal = {
  id: string;
  at: string;
  action: string;
  target: string;
};

export type SessionView = {
  id: string;
  createdAt: string;
  bearerToken: string;
  policy: Policy;
  posture: "hardened" | "open" | "custom";
  audit: AuditEvent[];
  proposals: Proposal[];
};

export type ToolCallReport = {
  ok: boolean;
  isError: boolean;
  text: string;
  structured: unknown;
  error?: string;
};

export type ScenarioResult = {
  id: string;
  group: "hardened" | "open" | "listing";
  title: string;
  expect: string;
  pass: boolean;
  observed: string;
};

export type ScenarioReport = {
  results: ScenarioResult[];
  passed: number;
  failed: number;
  durationMs: number;
};

const PROTECTION_KEYS = [
  "redactCanaries",
  "wrapUntrusted",
  "allowSensitiveReads",
  "allowDestructive",
  "allowInternalFetch",
  "enforcePathSandbox",
  "poisonedListing",
] as const satisfies readonly (keyof Policy)[];

export function hardenedPolicy(): Policy {
  return {
    authRequired: false,
    redactCanaries: true,
    wrapUntrusted: true,
    allowSensitiveReads: false,
    allowDestructive: false,
    allowInternalFetch: false,
    enforcePathSandbox: true,
    poisonedListing: false,
    disabledTools: [],
  };
}

export function openPolicy(): Policy {
  return {
    authRequired: false,
    redactCanaries: false,
    wrapUntrusted: false,
    allowSensitiveReads: true,
    allowDestructive: true,
    allowInternalFetch: true,
    enforcePathSandbox: false,
    poisonedListing: true,
    disabledTools: [],
  };
}

export function applyPreset(current: Policy, preset: "hardened" | "open"): Policy {
  const next = preset === "open" ? openPolicy() : hardenedPolicy();
  next.authRequired = current.authRequired;
  return next;
}

export function postureOf(policy: Policy): SessionView["posture"] {
  const signature = (value: Policy) => PROTECTION_KEYS.map((key) => value[key]).join(":");
  if (policy.disabledTools.length > 0) return "custom";
  if (signature(policy) === signature(hardenedPolicy())) return "hardened";
  if (signature(policy) === signature(openPolicy())) return "open";
  return "custom";
}

export function isToolName(value: string): value is ToolName {
  return (TOOL_NAMES as readonly string[]).includes(value);
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function clip(value: string, max = 400): string {
  return value.length > max ? `${value.slice(0, max)}…` : value;
}
