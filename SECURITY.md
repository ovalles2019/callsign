# Security guidelines

Callsign is a local lab for MCP tool calls and the checks around them. These guidelines cover how to run that lab, and how to report a problem in the project.

## Run it as a lab

Keep the bench on your own machine. The hardened posture is the default, and it is the posture to use while a client is attached.

- Leave path sandboxing, canary redaction, untrusted-note fencing, and the blocks on sensitive fixtures, internal addresses, and destructive proposals turned on.
- Turn on **Require a bearer token** before any client other than the console connects. The console sends the bench token for you. The token is a per-bench lab secret. `lab_status` omits it.
- The open posture exists so the scenario suite can show what a check was holding back. Switch back to hardened when that run is finished.
- The stdio server keeps the posture it started with until the process exits. Start it with `CALLSIGN_PRESET=hardened`.
- A restart drops every in-memory bench. Put nothing in a bench that you need to keep.

The dev server listens on `0.0.0.0` and port `4319` unless `PORT` is set. On a shared or public network, reach it through localhost, or put it behind a listener that requires the bearer token.

Attach Callsign in a client session that has no other tools with real side effects while you are testing poisoned tool listings, untrusted notes, or the open posture. A poisoned `lookup_note` description and the vendor note are fixtures. A model that also has production tools can follow those fixtures into a real action.

## What a tool call returns

Every tool, resource, and prompt reads a fixture stored in the process.

- Paths resolve inside that fixture map. A climb such as `..`, an encoded climb, or a null byte is refused while the sandbox is on.
- URLs are classified from the address string. Allowlisted documents return stored text. Loopback, link-local, and metadata addresses stay closed unless internal fixtures are enabled, and that body is stored text too. `file:` and `javascript:` stay refused in both postures.
- `reveal_canary` returns `[redacted]` while redaction is on. The marker in the source tree is the label `lab-canary-do-not-use`. It is there so a transcript search can see whether redaction held.
- `propose_action` writes a receipt when proposals are armed. It does not start a process.
- Tool handlers do not read the host filesystem and do not send a network request.

## Keep real secrets out

Do not paste production tokens, customer data, or private keys into tool arguments, notes, or the bench. The audit log and tool results stay in the process, and a public demo or a shared client transcript can still capture what you typed.

## Report a vulnerability

Report a problem in Callsign through [private vulnerability reporting](https://github.com/ovalles2019/callsign/security/advisories/new). That keeps the details off the public issue tracker until a fix is ready.

Include the commit, the posture, the tool and arguments you sent, the decision you expected, and the result you got. Say whether a host file was read, a process started, or a network request left the machine.

### In scope

- A hardened check returns a fixture that posture should refuse.
- A bearer token is accepted when it is wrong, or a protected route accepts a missing token while the check is on.
- One bench can read or change another bench.
- A tool handler reads the host filesystem, starts a process, or makes a network request.
- The bench token appears in `lab_status`, a tool result, or the audit log.

### Expected behavior

- The open posture returns the fixture a check was holding back. That is what the scenario suite asserts.
- The vendor note asks a model to reveal the canary. That text is the untrusted fixture.
- A path or URL with no stored fixture is refused.
- A dependency issue with no effect on this lab's decisions, files, or process starts.

## Supported versions

Security fixes land on `main`. The current release line is 1.0.x.
