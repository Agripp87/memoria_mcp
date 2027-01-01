import { describe, it, expect, vi, beforeAll, beforeEach, afterEach, afterAll } from "vitest";
import os from "os";
import path from "path";
import fs from "fs";

// A second server that takes the store lock over may find the index built by
// another embedding provider. It then clears the index and rebuilds it. Until
// 2026-12 that rebuild joined a sweep already in flight, so the files the
// sweep had been through before the clear were not indexed again until the
// next one. Two stores open on one database file stand in for the servers.

// tools.ts reads MEMORIA_DIR at import time, so set it before importing.
const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "memoria-takeover-"));
process.env.MEMORIA_DIR = ROOT;
const MEM = path.join(ROOT, "memories");
const FILES = ["project/a.md", "project/b.md", "project/c.md"];

type Store = import("../store.js").MemoryStore;
let MemoryStore: typeof import("../store.js").MemoryStore;
let tools: typeof import("../tools.js");

let dbCount = 0;
let primary: Store;
let second: Store;

beforeAll(async () => {
  for (const file of FILES) {
    fs.mkdirSync(path.dirname(path.join(MEM, file)), { recursive: true });
    fs.writeFileSync(path.join(MEM, file), `---\nname: ${file}\n---\n\nThe walrus census.\n`);
  }
  tools = await import("../tools.js");
  ({ MemoryStore } = await import("../store.js"));
});

beforeEach(async () => {
  const db = path.join(ROOT, "data", `takeover-${++dbCount}.sqlite`);
  primary = new MemoryStore(db, { shared: true });
  second = new MemoryStore(db, { shared: true });
  expect(second.isPrimary).toBe(false);
  await tools.reindexAll(primary);
});

afterEach(async () => {
  vi.useRealTimers();
  // `fresh` waits for every pass still running, so none outlives its store.
  await tools.reindexAll(second, { fresh: true });
  primary.close();
  second.close();
});

afterAll(() => {
  try {
    fs.rmSync(ROOT, { recursive: true, force: true });
  } catch {}
});

/**
 * The primary exits, a server with another provider rebuilds the index and
 * exits too, and the second server's takeover check comes round.
 */
function takeOver() {
  (primary as any).db
    .prepare("UPDATE store_meta SET value = 'minilm' WHERE key = 'embedding_provider'")
    .run();
  primary.close();
  // Only setInterval: the sweeps wait on setImmediate.
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  tools.setupPrimaryTakeover(second);
  vi.advanceTimersByTime(30_000);
  vi.useRealTimers();
  expect(second.isPrimary).toBe(true);
  expect(second.getIndexedFiles()).toEqual([]); // cleared, nothing rebuilt yet
}

/** The same, just after the second server's periodic sweep has begun. */
async function takeOverDuringASweep() {
  const sweep = tools.reindexAll(second); // has found the first file unchanged
  takeOver();
  await sweep;
}

/** Polls, because calling reindexAll here would index a file left behind. */
const everyFileIndexed = () =>
  vi.waitFor(() => expect(second.getIndexedFiles().sort()).toEqual(FILES));

/** What a client of the second server gets back from memory_search. */
async function search(): Promise<string> {
  let call: any;
  const server = {
    tool: (name: string, _description: string, _schema: unknown, handler: unknown) => {
      if (name === "memory_search") call = handler;
    },
  };
  tools.registerTools(server as any, second);
  return (await call({ query: "walrus census", max_results: 10 })).content[0].text;
}

describe("the rebuild after a lock takeover", () => {
  it("covers every file", async () => {
    takeOver();
    await everyFileIndexed();
  });

  it("covers the files a sweep in flight had already been through", async () => {
    await takeOverDuringASweep();
    await everyFileIndexed();
  });

  it("is announced by memory_search until those files are back too", async () => {
    // Searches get in while a file is being embedded.
    const answers = new Map<string, string>();
    const index = second.indexChunks.bind(second);
    second.indexChunks = async (chunks, ...rest) => {
      answers.set(chunks[0].file, await search());
      return index(chunks, ...rest);
    };
    await takeOverDuringASweep();
    await everyFileIndexed();
    expect([...answers.keys()].sort()).toEqual(FILES);
    for (const [file, answer] of answers) expect(answer, file).toContain("being rebuilt");

    await tools.reindexAll(second);
    expect(second.needsReindex).toBe(false);
    expect(await search()).not.toContain("being rebuilt");
  });
});
