import { describe, it, expect } from "vitest";
import os from "os";
import path from "path";
import fs from "fs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

// Memoria is used from clients other than Claude (Codex and Gemini CLI were
// run against it in 2026-11). Two things those runs turned up are pinned here:
//
//   * the guidance for the model must travel in the MCP `instructions` field,
//     the only one clients show a model, and must not address one vendor;
//   * tool schemas must avoid keywords that model APIs reject. Gemini CLI
//     forwards schemas unchanged, so one bad declaration fails every request.
//
// Runs the built server (CI builds before testing).
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENTRY = path.resolve(__dirname, "..", "..", "dist", "index.js");

// Keywords outside the subset every provider accepts. `additionalProperties`,
// `enum`, `items`, `default` and the numeric and length bounds are fine.
const UNPORTABLE = [
  "propertyNames",
  "patternProperties",
  "anyOf",
  "oneOf",
  "allOf",
  "not",
  "$ref",
  "$defs",
  "definitions",
  "if",
  "then",
  "else",
  "const",
];

function keywordsIn(node: unknown, found = new Set<string>()): Set<string> {
  if (Array.isArray(node)) {
    for (const item of node) keywordsIn(item, found);
  } else if (node && typeof node === "object") {
    for (const [key, value] of Object.entries(node)) {
      // A property may be NAMED like a keyword; only schema positions count.
      if (key === "properties" && value && typeof value === "object") {
        for (const sub of Object.values(value)) keywordsIn(sub, found);
        continue;
      }
      found.add(key);
      keywordsIn(value, found);
    }
  }
  return found;
}

interface Rpc {
  id?: number;
  result?: Record<string, unknown>;
}

describe("clients other than Claude", () => {
  it.skipIf(!fs.existsSync(ENTRY))(
    "gets instructions and portable tool schemas",
    async () => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), "memoria-compat-"));
      const child = spawn(process.execPath, [ENTRY], {
        env: { ...process.env, MEMORIA_DIR: dir, MEMORIA_EMBEDDINGS: "hash" },
      });
      try {
        let buffer = "";
        const waiting = new Map<number, (m: Rpc) => void>();
        child.stdout.on("data", (d) => {
          buffer += String(d);
          let nl: number;
          while ((nl = buffer.indexOf("\n")) >= 0) {
            const line = buffer.slice(0, nl);
            buffer = buffer.slice(nl + 1);
            if (!line.trim()) continue;
            const message = JSON.parse(line) as Rpc;
            if (message.id !== undefined) waiting.get(message.id)?.(message);
          }
        });
        let nextId = 0;
        const rpc = (method: string, params: unknown) =>
          new Promise<Rpc>((resolve, reject) => {
            const id = ++nextId;
            const timer = setTimeout(() => reject(new Error(`no answer to ${method}`)), 30_000);
            waiting.set(id, (m) => {
              clearTimeout(timer);
              resolve(m);
            });
            child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
          });

        // The oldest protocol version still in use by clients.
        const init = await rpc("initialize", {
          protocolVersion: "2024-11-05",
          capabilities: {},
          clientInfo: { name: "not-claude", version: "1" },
        });
        expect(init.result?.protocolVersion).toBe("2024-11-05");

        const instructions = init.result?.instructions;
        expect(typeof instructions).toBe("string");
        expect(instructions as string).toMatch(/memory_search/);
        expect(instructions as string).toMatch(/memory_daily/);
        expect(instructions as string).not.toMatch(/Claude|GPT|Gemini|Codex/i);
        const serverInfo = init.result?.serverInfo as { description?: string };
        expect(serverInfo.description ?? "").not.toMatch(/Claude/);

        child.stdin.write(
          JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n",
        );
        const listed = await rpc("tools/list", {});
        const tools = listed.result?.tools as {
          name: string;
          description?: string;
          inputSchema: Record<string, unknown>;
        }[];
        expect(tools.length).toBeGreaterThanOrEqual(17);

        for (const tool of tools) {
          // OpenAI's and Gemini's limit on function names.
          expect(tool.name).toMatch(/^[A-Za-z0-9_-]{1,64}$/);
          expect(tool.inputSchema.type).toBe("object");
          const used = keywordsIn(tool.inputSchema);
          const offending = UNPORTABLE.filter((k) => used.has(k));
          expect(offending, `${tool.name} uses ${offending.join(", ")}`).toEqual([]);
        }
      } finally {
        // As in startup_handshake.test.ts: on Windows the index cannot be
        // unlinked while the server still has it open, so wait for the exit.
        if (child.exitCode === null && child.signalCode === null) {
          const exited = new Promise<void>((resolve) => child.once("exit", () => resolve()));
          child.kill();
          await exited;
        }
        fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
      }
    },
    60_000,
  );
});
