import { describe, it, expect, vi } from "vitest";
import os from "os";
import path from "path";
import fs from "fs";
import net from "node:net";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

// The built servers (CI builds before testing) on a store with a folder they
// really may not read; unreadable_folder.test.ts emulates that and covers the
// details. Before the fix the stdio server exited before it answered
// initialize, and died when a folder lost its permission while it ran.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.resolve(__dirname, "..", "..", "dist");

// Root reads any folder, unless it gives up the capabilities it does that with.
const CAPS = "-dac_override,-dac_read_search";
const DROP_CAPS =
  process.getuid?.() === 0 ? ["setpriv", `--bounding-set=${CAPS}`, `--inh-caps=${CAPS}`] : [];
const [COMMAND, ...ARGS] = [...DROP_CAPS, process.execPath];

/** Whether mode 000 keeps such a process out: not on Windows, or without setpriv. */
function modesBind(): boolean {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "memoria-mode-"));
  try {
    fs.chmodSync(dir, 0o000);
    const script = `require("fs").readdirSync(${JSON.stringify(dir)})`;
    const { stderr } = spawnSync(COMMAND, [...ARGS, "-e", script], { encoding: "utf-8" });
    return /EACCES/.test(stderr ?? "");
  } finally {
    fs.chmodSync(dir, 0o755);
    fs.rmSync(dir, { recursive: true });
  }
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = net.createServer().on("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address() as net.AddressInfo;
      probe.close(() => resolve(port));
    });
  });
}

function note(dir: string, rel: string, body: string): void {
  const file = path.join(dir, "memories", rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(
    file,
    `---\nname: ${path.basename(rel, ".md")}\ntype: project\n---\n\n${body}\n`,
  );
}

/** Start a server on `dir`, connect to it and wait for its startup sweep. */
async function startServer(kind: "stdio" | "http", dir: string) {
  const env = { ...process.env, MEMORIA_DIR: dir, MEMORIA_EMBEDDINGS: "hash" } as Record<
    string,
    string
  >;
  const client = new Client({ name: "test", version: "1" });
  let log = "";
  const logged = (pattern: RegExp) =>
    vi.waitFor(() => expect(log).toMatch(pattern), { timeout: 20_000 });
  let stop = () => client.close();

  try {
    if (kind === "stdio") {
      const args = [...ARGS, path.join(DIST, "index.js")];
      const transport = new StdioClientTransport({ command: COMMAND, args, env, stderr: "pipe" });
      transport.stderr!.on("data", (d) => (log += String(d)));
      await client.connect(transport);
    } else {
      const port = await freePort();
      const child = spawn(COMMAND, [...ARGS, path.join(DIST, "http.js")], {
        env: { ...env, PORT: String(port), MEMORIA_API_KEY: "test-key" },
        stdio: ["ignore", "ignore", "pipe"],
      });
      child.stderr.on("data", (d) => (log += String(d)));
      const exited = new Promise((resolve) => child.on("exit", resolve));
      stop = async () => {
        await client.close();
        child.kill();
        await exited;
      };
      await logged(/listening on/);
      const headers = { Authorization: "Bearer test-key" };
      const url = new URL(`http://127.0.0.1:${port}/mcp`);
      await client.connect(new StreamableHTTPClientTransport(url, { requestInit: { headers } }));
    }
    await logged(/indexed \d+ memory files/);
  } catch (err) {
    await stop(); // or a server that did not come up properly stays behind
    throw err;
  }

  const call = async (name: string, args: Record<string, unknown> = {}): Promise<string> => {
    const result = await client.callTool({ name, arguments: args });
    const [{ text }] = result.content as Array<{ text: string }>;
    expect(result.isError ?? false, text).toBe(false);
    return text;
  };
  return { call, stop, log: () => log };
}

describe.skipIf(!fs.existsSync(path.join(DIST, "http.js")) || !modesBind())(
  "a built server and a folder it may not read",
  () => {
    async function withStore(run: (dir: string, locked: string) => Promise<void>) {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), "memoria-locked-"));
      const locked = path.join(dir, "memories", "locked");
      note(dir, "decisions/alpha.md", "The zebrafish project uses SQLite.");
      note(dir, "locked/deep/inner.md", "The narwhal budget was approved.");
      note(dir, "user/profile.md", "The capybara fan is called Alex.");
      try {
        await run(dir, locked);
      } finally {
        for (const entry of fs.readdirSync(path.join(dir, "memories"), { withFileTypes: true })) {
          if (entry.isDirectory()) fs.chmodSync(path.join(entry.parentPath, entry.name), 0o755);
        }
        fs.rmSync(dir, { recursive: true, force: true });
      }
    }

    it.concurrent.each([
      ["stdio", "listed", 0o000],
      ["http", "listed", 0o000],
      ["stdio", "entered", 0o644], // what chmod -R 644 leaves behind
    ] as const)(
      "%s: starts, and indexes and searches the rest, if one cannot be %s",
      (kind, _cannot, mode) =>
        withStore(async (dir, locked) => {
          // An earlier session indexed everything, and read a file in the folder.
          let server = await startServer("stdio", dir);
          await server.call("memory_read", { file: "locked/deep/inner.md" });
          await server.stop();

          fs.chmodSync(locked, mode);
          note(dir, "user/later.md", "The ocelot arrived later.");
          server = await startServer(kind, dir);
          try {
            // One more sweep: nothing is dropped, and nothing logged again. The
            // access count is read first, since a search adds to it.
            await server.call("memory_index");
            expect(await server.call("memory_stats")).toContain(
              "locked/deep/inner.md (1 accesses)",
            );
            expect(await server.call("memory_search", { query: "narwhal budget" })).toContain(
              "locked/deep/inner.md",
            );
            expect(await server.call("memory_search", { query: "ocelot arrived" })).toContain(
              "user/later.md",
            );
            expect(server.log().match(/listing memories\/locked failed.*EACCES/g)).toHaveLength(1);
          } finally {
            await server.stop();
          }
        }),
      60_000,
    );

    it.concurrent(
      "keeps running, and watching the rest, when folders become unreadable",
      () =>
        withStore(async (dir, locked) => {
          const server = await startServer("stdio", dir);
          const inner = fs.openSync(path.join(locked, "deep", "inner.md"), "a");
          try {
            await server.call("memory_stats"); // answered once the watcher is set up
            fs.chmodSync(locked, 0o000);
            fs.mkdirSync(path.join(dir, "memories", "arrived"), { mode: 0o000 });
            // A change in the folder, by someone who still has the file open.
            fs.writeSync(inner, "The narwhal is mentioned again.\n");
            // The watcher finds this one: the next sweep is minutes away.
            note(dir, "user/later.md", "The ocelot arrived later.");
            await vi.waitFor(
              async () => {
                const query = "ocelot arrived";
                expect(await server.call("memory_search", { query })).toContain("user/later.md");
              },
              { timeout: 20_000, interval: 250 },
            );
            expect(await server.call("memory_search", { query: "narwhal budget" })).toContain(
              "locked/deep/inner.md",
            );
          } finally {
            fs.closeSync(inner);
            await server.stop();
          }
        }),
      60_000,
    );
  },
);
