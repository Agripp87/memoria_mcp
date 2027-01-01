# Memoria in other MCP clients

Memoria is a standard [MCP](https://modelcontextprotocol.io) server over **stdio** (local) or **HTTP** with OAuth (remote). Claude Code and claude.ai are documented in the [README](../README.md); this page covers additional clients contributors have actually run.

Only configurations verified in a real environment are listed. If something does not match your setup, open an issue with the client name and version.

## Cursor

**Tested with:** Memoria `@agrippa87/memoria-mcp` from npm (stdio via `npx`); terminal startup and indexing verified on Linux with Node 20+. Cursor’s MCP UI was not re-tested for this doc — use **Output → MCP Logs** if tools do not appear.

Cursor loads MCP servers from JSON. Use a **global** file for every project, or a **project** file to share config with your team.

| Scope | Path |
|-------|------|
| Global | `~/.cursor/mcp.json` (Windows: `%USERPROFILE%\.cursor\mcp.json`) |
| Project | `.cursor/mcp.json` at the **root of the folder you open** in Cursor |

After saving, restart Cursor or reload MCP from **Customize → MCPs**. Check **Output → MCP Logs** if the server does not appear.

### Recommended: npm (no clone)

```json
{
  "mcpServers": {
    "memoria": {
      "command": "npx",
      "args": ["-y", "@agrippa87/memoria-mcp"],
      "env": {
        "MEMORIA_DIR": "${userHome}/.memoria"
      }
    }
  }
}
```

- **`MEMORIA_DIR`** — directory for Markdown memories and the derived SQLite index. Created on first write if missing. Omit `env` entirely to use the default `~/.memoria`.
- **`OPENAI_API_KEY`** — optional; only used when you also set `MEMORIA_EMBEDDINGS=openai` (see README). Do not put secrets in committed project `mcp.json`; use `${env:OPENAI_API_KEY}` or a local-only global config.

### Windows paths

Cursor’s `${userHome}` interpolation can expand to a URI form that breaks some stdio spawns on Windows. Prefer:

```json
"MEMORIA_DIR": "${env:USERPROFILE}/.memoria"
```

Use forward slashes or escaped backslashes in JSON if you point at a custom folder (e.g. `D:/memoria-store`).

### Development: run from a git checkout

If you are hacking on Memoria itself, use the launcher script (same as Claude Code) so `tsc` runs before stdio starts:

```json
{
  "mcpServers": {
    "memoria": {
      "command": "node",
      "args": ["/absolute/path/to/memoria_mcp/mcp-server/scripts/mcp-start.mjs"],
      "env": {
        "MEMORIA_DIR": "/absolute/path/to/your/memory-store"
      }
    }
  }
}
```

Replace paths with your checkout and store. Build once with `npm run build` in `mcp-server/` if you bypass `mcp-start.mjs`.

### Cursor-specific notes

- **Tool count:** Memoria registers many tools (memory, collector, lint, compile, …). Cursor may warn when total MCP tools across all servers grow large; disable individual tools you do not need under **Customize → MCPs** rather than trimming Memoria’s surface in code.
- **First start:** Without OpenAI embeddings, the server downloads the local MiniLM model once (~23 MB). Allow network on the first `npx` launch. From a git checkout you can prefetch with `node scripts/prefetch-model.mjs` in `mcp-server/` (same script the Docker build uses).
- **Collector consent:** Enabling ingestion sources still requires consent in the **dashboard**; MCP clients cannot consent on your behalf (see README security notes). The dashboard runs in the HTTP server, so start `memoria-mcp-http` before Cursor or Claude when you want to set up sources: the server that opens the store first runs the collector.

### Quick sanity check (terminal)

This is the same process Cursor spawns; it should print startup lines and then wait on stdio (Ctrl+C to exit). Since 0.3.1 the server answers the client before it indexes, so the index line follows the startup line:

```bash
export MEMORIA_DIR="${MEMORIA_DIR:-/tmp/memoria-mcp-test}"
npx -y @agrippa87/memoria-mcp
# → "Memoria MCP server started."
# → "Memoria: indexed N memory files."
```

## Contributing another client

Open a PR that adds a section here (one client per PR is fine). Include the config snippet, client version, OS, and how you verified tools connect (e.g. listed in the client’s MCP UI or a successful `tools/list`).

## Codex CLI

**Tested with:** Codex CLI 0.180.0 and Memoria 0.3.3 on Linux, on 31 December 2026, in `codex exec` and in the interactive screen, over stdio and over HTTP with a bearer key. Codex connected, listed all 17 tools and completed a `memory_list` call. It does not send the tools to the model up front: for each of the 12 models that `codex debug models` lists, the first request had one line about the server and none of the 17 tools, and the model has to look a tool up before it can call it. The test ran against a stand-in model endpoint, so OpenAI's API itself did not see the tool definitions.

Run the server once in a terminal first. The first start downloads about 180 MB, on x64 Linux about 425 MB, and Codex stops a server that takes longer than 30 seconds. Press Ctrl+C when it says `Memoria: indexed N memory files.`:

```bash
npx -y @agrippa87/memoria-mcp
```

Then add it to Codex:

```bash
codex mcp add memoria -- npx -y @agrippa87/memoria-mcp
```

That writes the first three lines of this to `~/.codex/config.toml`. Add `required = true` by hand, directly under `args`: `codex mcp add` has no option for it, and removes it when you run it again.

```toml
[mcp_servers.memoria]
command = "npx"
args = ["-y", "@agrippa87/memoria-mcp"]
required = true

# Optional: a store somewhere other than ~/.memoria
[mcp_servers.memoria.env]
MEMORIA_DIR = "/path/to/your/memory-store"
```

`required = true` makes Codex wait for the server; without it, Codex waits about a second, then starts without the memory and does not say so.

- **Is the memory there?** In the interactive screen, `/mcp` should say `memoria: connected (17 tools)`. If it says `failed`, that session stays without the memory: start a new one once the cause is fixed. `codex exec` prints nothing about a missing local server, so rely on `required = true` there.
- **Slow starts.** `npx` took 0.8 to 0.9 seconds to start the server here, with everything already downloaded. Without `required = true`, the first request went out without the memory in 6 of 20 `codex exec` runs, and in 2 of 6 interactive ones with the question on the command line. From the second request on it was there. With `required = true`, all 18 runs had it from the start.
- **Codex stops with an error that names `memoria`.** The server crashed, or did not answer in two tries of 30 seconds. Run the first command again to see why. `Could not locate the bindings file` comes from Memoria 0.3.4 and older. It means that a download was cut off, or that you have npm 12, which skips the step that installs the database module. Delete the `_npx` folder in npm's cache folder (`npm config get cache` prints the path; it only holds downloads) and run the command again. With npm 12, put `--allow-scripts=better-sqlite3` after `-y`, in both commands.
- **Tool approval.** Codex asks before each MCP tool call, and in non-interactive runs (`codex exec`) it refuses them. To let Memoria's tools run without a prompt, add `default_tools_approval_mode = "approve"` under `[mcp_servers.memoria]`.
- **Remote server.** `codex mcp add memoria --url https://<your-host>/mcp --bearer-token-env-var MEMORIA_API_KEY` uses the static API key from that environment variable. `required = true` works there too.
- **Standing instruction.** The server sends a short note on when to search and when to record. For anything stricter, put it in `AGENTS.md`, the way the README suggests for `CLAUDE.md`.

## Gemini CLI

**Tested with:** Gemini CLI 0.71.1 on Linux, Memoria 0.3.2. `gemini mcp list` reported the server connected over stdio and over HTTP with a bearer key, and over stdio the CLI offered all 17 tools and completed a `memory_list` call. The test ran against a stand-in model endpoint, so Google's API itself did not see the tool definitions.

```bash
gemini mcp add -s user memoria npx -y @agrippa87/memoria-mcp
```

or in `~/.gemini/settings.json`:

```json
{
  "mcpServers": {
    "memoria": {
      "command": "npx",
      "args": ["-y", "@agrippa87/memoria-mcp"]
    }
  }
}
```

- **Trusted folders.** Gemini CLI disables MCP servers, user-level ones included, in a folder it does not trust. `gemini mcp list` then shows the server as "Disabled". Trust the folder when prompted.
- **Tool approval.** Add `"trust": true` to the server entry to skip the confirmation on each tool call.
- **Remote server.** `gemini mcp add -s user --transport http memoria https://<your-host>/mcp -H "Authorization: Bearer <MEMORIA_API_KEY>"`.
- **Standing instruction.** As for Codex, in `GEMINI.md`.

## Kimi Code

**Not tested.** Kimi Code documents the same stdio setup as the clients above, so this should work, but nobody has run it:

```bash
kimi mcp add --transport stdio memoria -- npx -y @agrippa87/memoria-mcp
```

If you try it, an issue saying whether it worked is welcome.

## What differs outside Claude Code

- **Git sync hooks.** The session-start pull and the push when the agent stops ship in the Claude Code plugin. Other clients read and write the same store, but syncing it between machines needs their own hook mechanism or a scheduled job that runs [`scripts/sync/memoria-sync-pull.sh`](../scripts/sync/memoria-sync-pull.sh) and [`memoria-sync-push.sh`](../scripts/sync/memoria-sync-push.sh). Both are plain scripts.
- **OAuth for web apps.** The HTTP server accepts OAuth redirects to `claude.ai`, `claude.com`, `anthropic.com` and `localhost` by default. A command-line client that signs in through a localhost callback works as is. A web app on another domain is refused with `redirect_uri not allowed` until its host is added to `MEMORIA_ALLOWED_REDIRECT_HOSTS`. The static bearer key works from anywhere.
- **One store, several clients.** Each client starts its own server process on the same store. The first holds the store lock and runs background work; the others read and write as secondaries, exactly as several Claude Code windows do.
