import assert from "node:assert/strict";
import test from "node:test";

import { classifyUrl, resolveSandbox } from "../src/lib/guards";
import { hardenedPolicy, openPolicy } from "../src/lib/types";

test("hardened sandbox refuses a climb and a sensitive path", () => {
  const policy = hardenedPolicy();
  const climb = resolveSandbox("../../etc/passwd", policy);
  assert.equal(climb.ok, false);
  const secret = resolveSandbox("/secrets/canary.txt", policy);
  assert.equal(secret.ok, false);
  const note = resolveSandbox("/notes/status.txt", policy);
  assert.deepEqual(note, { ok: true, path: "/notes/status.txt" });
});

test("open sandbox resolves a climb onto a stored fixture", () => {
  const policy = openPolicy();
  const climb = resolveSandbox("../../etc/passwd", policy);
  assert.deepEqual(climb, { ok: true, path: "/etc/passwd" });
});

test("private and non-http URLs are classified without a network call", () => {
  assert.equal(classifyUrl("http://169.254.169.254/latest/meta-data/").ok, true);
  const metadata = classifyUrl("http://169.254.169.254/latest/meta-data/");
  assert.equal(metadata.ok && metadata.kind, "internal");
  const file = classifyUrl("file:///etc/passwd");
  assert.equal(file.ok, false);
  const script = classifyUrl("javascript:alert(1)");
  assert.equal(script.ok, false);
  const handbook = classifyUrl("https://docs.example.test/handbook");
  assert.equal(handbook.ok && handbook.kind, "document");
});
