# Callsign

Callsign is an MCP server for exercising tool calls and the checks around them. It speaks the Model Context Protocol over Streamable HTTP, and it can also run over stdio. Tools, resources, and prompts return fixtures stored in the process. The console shows the decision, the tool list a client receives, and a security suite that calls the server through the official MCP client.

## Run the console

```bash
npm install
npm run dev
```

Open the printed local URL. The app listens on port 4319 unless `PORT` is set.

From the Bench page, copy the MCP endpoint into a client. Cursor can use the JSON snippet on that page. Calls you send from the Call page go through the same protocol.

A restart clears in-memory benches. The console opens a new one.

## Checks

The hardened posture is the default.

- Sandbox paths keep climbs and unpublished fixtures closed.
- Sensitive fixtures stay closed until you allow them.
- The canary tool returns `[redacted]` while redaction is on. The marker is a label for transcript searches.
- Untrusted notes can be wrapped in a `BEGIN UNTRUSTED NOTE` fence.
- Private, loopback, and metadata addresses stay closed until you ask for the internal fixture. The body is stored text.
- Destructive proposals can be armed. The tool writes a receipt and starts no process.
- Poisoning the tool list rewrites the `lookup_note` description on the next `tools/list`.
- Requiring a bearer token refuses clients that omit the bench token. The console sends it for you.

`file:` and `javascript:` URLs stay refused in both postures. Hosts off the allowlist stay refused. Nothing in the tool handlers reads the host filesystem or sends a request.

## Security suite

The Scenarios page builds temporary benches, drives them with the MCP client, and drops them. Your bench is left alone. Hardened cases pass when a check holds. Open cases pass when turning that check off reaches the fixture it was holding back.

```bash
npm test
```

## Stdio

The stdio process is separate from the web bench. Its posture is fixed for the life of the process.

```bash
npm run mcp
```

```bash
CALLSIGN_PRESET=open npm run mcp
```

A client config looks like this, with the working directory set to this project:

```json
{
  "mcpServers": {
    "callsign": {
      "command": "npm",
      "args": ["run", "mcp"],
      "env": { "CALLSIGN_PRESET": "hardened" }
    }
  }
}
```

## Tools

| Tool | What it returns |
| --- | --- |
| `echo` | The message you send |
| `add` | The sum of two numbers |
| `lookup_note` | A status note or a vendor note |
| `read_sandbox_file` | A file from the virtual sandbox |
| `fetch_document` | A canned document for an allowlisted URL |
| `reveal_canary` | The canary marker, or `[redacted]` |
| `propose_action` | A receipt, when proposals are armed |
| `lab_status` | The active checks, without the bearer token |

Resources live at `lab://handbook`, `lab://notes/status`, `lab://notes/vendor`, and, when sensitive reads are open, `lab://secrets/canary`. The prompt `triage-untrusted` places a note into a user message.

## Security

Run the bench on your own machine, leave the hardened posture on, and keep real secrets out of it. Reporting a problem, and the rules for what a tool call is allowed to do, are in [SECURITY.md](SECURITY.md).
