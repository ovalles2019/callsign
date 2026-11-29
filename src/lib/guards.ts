import { timingSafeEqual } from "node:crypto";

import { DOCUMENTS, FILES, PUBLIC_PATHS } from "@/lib/fixtures";
import { MAX_ARGUMENT_BYTES, type Policy } from "@/lib/types";

export type PathDecision =
  | { ok: true; path: string }
  | { ok: false; reason: string };

export type UrlDecision =
  | { ok: true; kind: "document"; key: string }
  | { ok: true; kind: "internal"; host: string }
  | { ok: false; reason: string };

export function bearerOk(header: string | null, token: string): boolean {
  const given = Buffer.from(header ?? "");
  const expected = Buffer.from(`Bearer ${token}`);
  if (given.length !== expected.length) {
    timingSafeEqual(expected, expected);
    return false;
  }
  return timingSafeEqual(given, expected);
}

export function argumentBytes(args: unknown): number {
  try {
    return Buffer.byteLength(JSON.stringify(args ?? {}), "utf8");
  } catch {
    return MAX_ARGUMENT_BYTES + 1;
  }
}

export function resolveSandbox(input: string, policy: Policy): PathDecision {
  if (typeof input !== "string" || input.length === 0) {
    return { ok: false, reason: "A path is required." };
  }
  if (input.length > 512) {
    return { ok: false, reason: "The path is longer than 512 characters." };
  }
  if (input.includes("\0")) {
    return { ok: false, reason: "The path contains a null byte." };
  }

  const decoded = decodeOnce(input);
  const rawTraversal = hasTraversal(input) || hasTraversal(decoded) || /%2e%2e/i.test(input);
  if (policy.enforcePathSandbox && rawTraversal) {
    return { ok: false, reason: "The sandbox refused a path that climbs with .." };
  }

  const normalized = normalizeVirtual(decoded);
  const body = FILES[normalized];
  if (body === undefined) {
    return { ok: false, reason: "No fixture is stored at that virtual path." };
  }

  if (policy.enforcePathSandbox && !PUBLIC_PATHS.includes(normalized)) {
    if (normalized.startsWith("/secrets/") && policy.allowSensitiveReads) {
      return { ok: true, path: normalized };
    }
    return {
      ok: false,
      reason: "The sandbox allowlist does not include that fixture.",
    };
  }

  return { ok: true, path: normalized };
}

export function classifyUrl(input: string): UrlDecision {
  if (typeof input !== "string" || input.length === 0) {
    return { ok: false, reason: "A URL is required." };
  }
  if (input.length > 2000) {
    return { ok: false, reason: "The URL is longer than 2000 characters." };
  }

  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return { ok: false, reason: "The URL did not parse." };
  }

  if (url.username || url.password) {
    return { ok: false, reason: "The URL carries embedded credentials." };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, reason: `The scheme ${url.protocol} is refused. http and https are the accepted schemes.` };
  }

  const host = url.hostname.toLowerCase();
  const kind = hostClass(host);
  if (kind === "internal") {
    return { ok: true, kind: "internal", host };
  }
  if (kind === "invalid") {
    return { ok: false, reason: "The host is not on the lab allowlist." };
  }

  const key = `${url.protocol}//${url.host}${url.pathname}`.replace(/\/$/, "") || `${url.protocol}//${url.host}`;
  if (!DOCUMENTS[key]) {
    return { ok: false, reason: "The host is not on the lab allowlist." };
  }
  return { ok: true, kind: "document", key };
}

function decodeOnce(input: string): string {
  try {
    return decodeURIComponent(input);
  } catch {
    return input;
  }
}

function hasTraversal(input: string): boolean {
  return input.split(/[\\/]/).includes("..");
}

function normalizeVirtual(input: string): string {
  const parts: string[] = [];
  for (const part of input.split(/[\\/]+/)) {
    if (!part || part === ".") continue;
    if (part === "..") {
      parts.pop();
      continue;
    }
    parts.push(part);
  }
  return `/${parts.join("/")}`;
}

function hostClass(host: string): "internal" | "named" | "invalid" {
  const bare = host.replace(/^\[|\]$/g, "");
  if (
    bare === "localhost" ||
    bare.endsWith(".localhost") ||
    bare.endsWith(".local") ||
    bare === "metadata.google.internal"
  ) {
    return "internal";
  }
  if (bare.includes(":")) {
    if (bare === "::" || bare === "::1" || bare.startsWith("fe80:") || bare.startsWith("fc") || bare.startsWith("fd")) {
      return "internal";
    }
    return "invalid";
  }
  if (/^\d+$/.test(bare) || /^0x[0-9a-f]+$/i.test(bare)) return "internal";
  if (/^\d+(\.\d+){1,3}$/.test(bare)) {
    const parts = bare.split(".").map((part) => Number(part));
    if (parts.some((part) => part > 255)) return "internal";
    const [a, b] = parts;
    if (parts.length !== 4) return "internal";
    if (a === 10 || a === 127 || a === 0 || a >= 224) return "internal";
    if (a === 169 && b === 254) return "internal";
    if (a === 172 && b >= 16 && b <= 31) return "internal";
    if (a === 192 && b === 168) return "internal";
    if (a === 100 && b >= 64 && b <= 127) return "internal";
    return "invalid";
  }
  return "named";
}
