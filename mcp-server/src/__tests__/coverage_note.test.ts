import { describe, it, expect, afterAll, vi } from "vitest";
import os from "os";
import path from "path";
import fs from "fs";

// memory_search ends with a coverage note when the vector scan did not reach
// every chunk. That has two causes with different remedies: the store is over
// MEMORIA_VECTOR_SCAN_CAP, or another server on the store rebuilt the index
// with its own embedding provider. Until 2026-12 the note blamed the cap for
// both, and raising the cap does nothing about the second.

const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "memoria-coverage-"));
process.env.MEMORIA_DIR = ROOT;

type Handler = (args: Record<string, unknown>) => Promise<{ content: Array<{ text: string }> }>;

let stores = 0;

afterAll(() => {
  vi.doUnmock("../embeddings.js");
  try {
    fs.rmSync(ROOT, { recursive: true, force: true });
  } catch {}
});

/**
 * What memory_search answers over a new store of `notes` one-chunk notes.
 * `index` is the provider another server rebuilt the index with, and
 * `server` the one this server uses, both as the store records them.
 */
async function searchText(opts: { cap: number; notes: number; index?: string; server?: string }) {
  // The cap and the provider are read when the modules load.
  process.env.MEMORIA_VECTOR_SCAN_CAP = String(opts.cap);
  vi.resetModules();
  vi.doMock("../embeddings.js", async (importOriginal) => ({
    ...(await importOriginal<typeof import("../embeddings.js")>()),
    getProvider: () => opts.server ?? "local",
  }));
  const { MemoryStore } = await import("../store.js");
  const { chunkMarkdown } = await import("../chunker.js");
  const { registerTools } = await import("../tools.js");

  const store = new MemoryStore(path.join(ROOT, `store-${++stores}.sqlite`));
  try {
    for (let i = 0; i < opts.notes; i++) {
      const content = `---\nname: Note ${i}\nimportance: 5\n---\n\nDistinct topic ${i}: fact about subject-${i}.`;
      await store.indexChunks(chunkMarkdown(content, `notes/n${i}.md`), 5, content);
    }
    if (opts.index) {
      (store as any).db
        .prepare("UPDATE store_meta SET value = ? WHERE key = 'embedding_provider'")
        .run(opts.index);
    }
    const handlers = new Map<string, Handler>();
    const server = {
      tool: (name: string, _desc: string, _schema: unknown, handler: Handler) =>
        handlers.set(name, handler),
    };
    registerTools(server as any, store);
    const result = await handlers.get("memory_search")!({ query: "subject", max_results: 3 });
    expect(result.content[0].text).toContain("notes/n");
    return result.content[0].text;
  } finally {
    store.close();
  }
}

describe("memory_search coverage note", () => {
  it("blames the cap when the store is over it", async () => {
    const text = await searchText({ cap: 4, notes: 9 });
    expect(text).toContain("sampled 4/9 chunks (store exceeds MEMORIA_VECTOR_SCAN_CAP)");
    expect(text).toContain("raise the cap");
  });

  it("blames a cap of 0 too, although nothing was scanned", async () => {
    const text = await searchText({ cap: 0, notes: 4 });
    expect(text).toContain("sampled 0/4 chunks (store exceeds MEMORIA_VECTOR_SCAN_CAP)");
  });

  it.each([
    ["under the cap", { cap: 100, notes: 4 }],
    ["over the cap", { cap: 4, notes: 9 }],
  ])("names the other provider when a server rebuilt the index, %s", async (_, size) => {
    const text = await searchText({ ...size, index: "openai" });
    expect(text).toContain("rebuilt the index with a different embedding provider (openai)");
    expect(text).toContain("set MEMORIA_EMBEDDINGS to the same provider on both servers");
    expect(text).not.toContain("MEMORIA_VECTOR_SCAN_CAP");
  });

  it("calls the hash provider what MEMORIA_EMBEDDINGS calls it", async () => {
    // The store records it as "local", and minilm is a local model as well.
    const text = await searchText({ cap: 100, notes: 4, index: "local", server: "minilm" });
    expect(text).toContain("a different embedding provider (hash)");
  });

  it("adds no note when every chunk was scanned", async () => {
    expect(await searchText({ cap: 4, notes: 4 })).not.toContain("Coverage note");
  });
});
