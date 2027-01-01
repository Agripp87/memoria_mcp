import { describe, it, expect, beforeAll, beforeEach, afterEach, afterAll } from "vitest";
import os from "os";
import path from "path";
import fs from "fs";

// Each client starts its own server, and they share one store. When one of
// them rebuilds the index, the others search the same cleared index. Until
// 2026-12 only the process doing the rebuild knew, so a second session went
// from results to "No matching memories found." and then to partial results
// with no reason given. Two stores open on one database file stand in for
// the two servers.

// tools.ts reads MEMORIA_DIR at import time, so set it before importing.
const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "memoria-rebuild-note-"));
process.env.MEMORIA_DIR = ROOT;
const MEM = path.join(ROOT, "memories");

const LOG = "daily/2026-12-01.md";
const FILES: Record<string, string> = {
  "project/a.md": "---\nname: A\n---\n\nThe walrus census starts in March.\n",
  "project/b.md": "---\nname: B\n---\n\nThe walrus census needs two boats.\n",
  [LOG]:
    "---\nname: Daily log\n---\n\n## 09:00 UTC — note\n\nBooked the first boat.\n\n" +
    "## 09:30 UTC — email\n\nWalrus photos arrived.\n",
};

type Store = import("../store.js").MemoryStore;
let MemoryStore: typeof import("../store.js").MemoryStore;
let tools: typeof import("../tools.js");

let db: string;
let dbCount = 0;
const open: Store[] = [];
function openStore(): Store {
  const s = new MemoryStore(db, { shared: true });
  open.push(s);
  return s;
}

/** What a client of the server on `store` gets back from a tool. */
async function ask(store: Store, tool: string, args: Record<string, unknown> = {}) {
  let call: any;
  const server = {
    tool: (name: string, _description: string, _schema: unknown, handler: unknown) => {
      if (name === tool) call = handler;
    },
  };
  tools.registerTools(server as any, store);
  const r: { content: Array<{ text: string }> } = await call(args);
  return r.content.map((c) => c.text).join("\n");
}
const search = (store: Store) =>
  ask(store, "memory_search", { query: "walrus census", max_results: 10 });

const note = (done: number, total: number) =>
  `Note: the search index is being rebuilt (${done} of ${total} files done); ` +
  `results may be incomplete until it finishes.`;

/** The files whose index row has no content hash. */
const unhashed = (store: Store): string[] =>
  (store as any).db
    .prepare("SELECT file FROM file_meta WHERE content_hash IS NULL")
    .all()
    .map((r: { file: string }) => r.file);

/**
 * The primary exits and a server that has to rebuild the index takes its
 * place, as after a provider switch or an upgrade: an index with no version
 * is an outdated one.
 */
function replacePrimary(): Store {
  (primary as any).db.prepare("DELETE FROM store_meta WHERE key = 'index_version'").run();
  primary.close();
  const next = openStore();
  expect(next.isPrimary).toBe(true);
  expect(next.getStats().totalChunks).toBe(0);
  return next;
}

let primary: Store;
let second: Store;

beforeAll(async () => {
  tools = await import("../tools.js");
  ({ MemoryStore } = await import("../store.js"));
});

beforeEach(async () => {
  fs.rmSync(MEM, { recursive: true, force: true });
  for (const [rel, text] of Object.entries(FILES)) {
    fs.mkdirSync(path.dirname(path.join(MEM, rel)), { recursive: true });
    fs.writeFileSync(path.join(MEM, rel), text);
  }
  db = path.join(ROOT, "data", `note-${++dbCount}.sqlite`);
  primary = openStore();
  second = openStore();
  expect(second.isPrimary).toBe(false);
  await tools.reindexAll(primary);
});

afterEach(() => {
  for (const s of open.splice(0)) s.close();
});

afterAll(() => {
  try {
    fs.rmSync(ROOT, { recursive: true, force: true });
  } catch {}
});

describe("while another server rebuilds the index", () => {
  it("memory_search says so with no results and with partial ones, and stops once it is done", async () => {
    expect(await search(second)).not.toContain("being rebuilt");

    const rebuilder = replacePrimary();
    expect(await search(second)).toBe(`No matching memories found.\n\n${note(0, 3)}`);

    await tools.reindexFile(rebuilder, path.join(MEM, "project", "a.md"));
    const partial = await search(second);
    expect(partial).toContain("project/a.md");
    expect(partial).not.toContain("project/b.md");
    expect(partial.endsWith(`\n\n*${note(1, 3)}*`)).toBe(true);

    await tools.reindexAll(rebuilder);
    const full = await search(second);
    for (const file of Object.keys(FILES)) expect(full).toContain(file);
    expect(full).not.toContain("being rebuilt");
  });

  it("memory_stats says so too", async () => {
    const rebuilder = replacePrimary();
    expect(await ask(second, "memory_stats")).toContain(note(0, 3));
    await tools.reindexAll(rebuilder);
    expect(await ask(second, "memory_stats")).not.toContain("being rebuilt");
  });

  // The first index of a store counts as a rebuild, and its files have no
  // index row before they are done, so rows alone would never show it.
  it("both servers say so during a first index", async () => {
    db = path.join(ROOT, "data", "first.sqlite");
    const servers = [openStore(), openStore()];
    for (const s of servers) expect(await search(s)).toContain(note(0, 3));
    await tools.reindexFile(servers[0], path.join(MEM, "project", "a.md"));
    for (const s of servers) expect(await search(s)).toContain(note(1, 3));
    await tools.reindexAll(servers[0]);
    for (const s of servers) expect(await search(s)).not.toContain("being rebuilt");
  });

  it("the note outlives a server that exits halfway, until another one finishes", async () => {
    const rebuilder = replacePrimary();
    await tools.reindexFile(rebuilder, path.join(MEM, "project", "a.md"));
    rebuilder.close();
    // The restarted server finds the index in its own format: nothing to clear.
    const restarted = openStore();
    expect(restarted.needsReindex).toBe(false);
    for (const s of [second, restarted]) expect(await search(s)).toContain(note(1, 3));
    await tools.reindexAll(second);
    for (const s of [second, restarted]) expect(await search(s)).not.toContain("being rebuilt");
  });

  // Also what a server older than this note leaves behind when it finishes
  // the job: it does not know the store_meta key.
  it("the note goes with the last file, even if the pass never got to end the rebuild", async () => {
    const rebuilder = replacePrimary();
    for (const file of Object.keys(FILES)) {
      expect(await search(second)).toContain("being rebuilt");
      await tools.reindexFile(rebuilder, path.join(MEM, file));
    }
    rebuilder.close();
    expect(await search(second)).not.toContain("being rebuilt");
  });

  it("the note stays while a file has failed, until its retry succeeds", async () => {
    const rebuilder = replacePrimary();
    const index = rebuilder.indexChunks.bind(rebuilder);
    rebuilder.indexChunks = async (chunks, ...rest) => {
      if (chunks[0].file === "project/b.md") throw new Error("embeddings unreachable");
      return index(chunks, ...rest);
    };
    expect((await tools.reindexAll(rebuilder)).failed).toEqual(["project/b.md"]);
    expect(await search(second)).toContain(note(2, 3));
    rebuilder.indexChunks = index;
    await tools.reindexAll(rebuilder);
    expect(await search(second)).not.toContain("being rebuilt");
  });

  it("a pass that began before the index was cleared does not end the rebuild", async () => {
    // The second server's periodic pass finds one file unchanged; then the
    // index is cleared under it, that file included.
    let rebuilder: Store | undefined;
    let checked = 0;
    const changed = second.hasContentChanged.bind(second);
    second.hasContentChanged = (file, content) => {
      if (++checked === 2) rebuilder = replacePrimary();
      return changed(file, content);
    };
    expect((await tools.reindexAll(second)).failed).toEqual([]);
    expect(await search(second)).toContain(note(2, 3));
    await tools.reindexAll(rebuilder!);
    expect(await search(second)).not.toContain("being rebuilt");
  });

  it("a forced re-embed during the rebuild does not set the count back", async () => {
    const rebuilder = replacePrimary();
    await tools.reindexFile(rebuilder, path.join(MEM, "project", "a.md"));
    rebuilder.forgetContentHashes(); // a.md stays searchable
    expect(await search(second)).toContain(note(1, 3));
  });

  // At startup a failed pass exits the stdio server.
  it("a store locked just as the rebuild ends does not fail the pass", async () => {
    const rebuilder = replacePrimary();
    const other = (second as any).db;
    (rebuilder as any).db.pragma("busy_timeout = 0");
    const retain = rebuilder.retainFiles.bind(rebuilder);
    rebuilder.retainFiles = (...args) => {
      other.exec("BEGIN IMMEDIATE"); // every file is indexed by now
      return retain(...args);
    };
    expect((await tools.reindexAll(rebuilder)).failed).toEqual([]);
    other.exec("ROLLBACK");
    expect(second.pendingRebuild()).toBeDefined();
    expect(await search(second)).not.toContain("being rebuilt");

    rebuilder.retainFiles = retain;
    await tools.reindexAll(rebuilder);
    expect(second.pendingRebuild()).toBeUndefined();
  });

  it("a folder that cannot be listed does not fail the search", async () => {
    const rebuilder = replacePrimary();
    await tools.reindexFile(rebuilder, path.join(MEM, "project", "a.md"));
    const list = fs.readdirSync;
    (fs as any).readdirSync = () => {
      throw new Error("EACCES");
    };
    try {
      const out = await search(second);
      expect(out).toContain("project/a.md");
      expect(out).toContain(note(1, 3));
    } finally {
      (fs as any).readdirSync = list;
    }
  });
});

describe("a file without a content hash is not a rebuild by itself", () => {
  it("daily logs waiting to be re-chunked still answer with their old chunks", async () => {
    (primary as any).db.prepare("DELETE FROM store_meta WHERE key = 'daily_chunking'").run();
    primary.close();
    openStore(); // forgets the hashes of daily logs, and only those
    expect(unhashed(second)).toEqual([LOG]);
    const out = await search(second);
    expect(out).toContain(LOG);
    expect(out).not.toContain("being rebuilt");
  });

  it("memory_index force=true replaces each file's chunks in place", async () => {
    primary.forgetContentHashes();
    expect(unhashed(second)).toHaveLength(3);
    const out = await search(second);
    for (const file of Object.keys(FILES)) expect(out).toContain(file);
    expect(out).not.toContain("being rebuilt");
  });

  it("memory_read of a file that is not in the index records the access only", async () => {
    fs.writeFileSync(path.join(MEM, "todo.txt"), "milk\n");
    expect(await ask(second, "memory_read", { file: "todo.txt" })).toBe("milk\n");
    expect(unhashed(second)).toEqual(["todo.txt"]);
    expect(await search(second)).not.toContain("being rebuilt");
  });

  it("a file that cannot be read does not keep the note up for good", async () => {
    const rebuilder = replacePrimary();
    const read = fs.readFileSync;
    (fs as any).readFileSync = (p: fs.PathOrFileDescriptor, ...rest: any[]) => {
      if (path.basename(String(p)) === "b.md") throw new Error("EACCES");
      return (read as any)(p, ...rest);
    };
    try {
      await tools.reindexAll(rebuilder);
    } finally {
      (fs as any).readFileSync = read;
    }
    expect(unhashed(second)).toEqual(["project/b.md"]);
    expect(await search(second)).not.toContain("being rebuilt");
  });

  it("a folder that cannot be read does not keep the note up for good", async () => {
    const rebuilder = replacePrimary();
    const list = fs.readdirSync;
    (fs as any).readdirSync = (p: fs.PathLike, ...rest: any[]) => {
      if (path.basename(String(p)) === "project") throw new Error("EACCES");
      return (list as any)(p, ...rest);
    };
    try {
      await tools.reindexAll(rebuilder);
      expect(unhashed(second).sort()).toEqual(["project/a.md", "project/b.md"]);
      expect(await search(second)).not.toContain("being rebuilt");
    } finally {
      (fs as any).readdirSync = list;
    }
    await tools.reindexAll(rebuilder); // readable again
    expect(await search(second)).toContain("project/a.md");
  });
});
