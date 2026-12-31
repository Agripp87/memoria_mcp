import { describe, it, expect, beforeAll, beforeEach, afterAll, afterEach, vi } from "vitest";
import { EventEmitter } from "node:events";
import os from "os";
import path from "path";
import fs from "fs";
import { watchTree } from "../memory-tree.js";

// A folder under memories/ that the server may not read (put there with sudo,
// a chmod gone wrong) used to fail the startup sweep, which ended the stdio
// server and left the HTTP one without its periodic jobs. It is skipped now,
// and what it holds counts as unknown, not as deleted.
//
// The missing permission is emulated here, because a mode does not bind root
// and means nothing on Windows. The built servers meet a real one in
// unreadable_folder_servers.test.ts.
const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "memoria-unreadable-"));
process.env.MEMORIA_DIR = ROOT;
const MEM = path.join(ROOT, "memories");
const LOCKED = path.join(MEM, "locked");
const INDEX = path.join(MEM, "MEMORY_INDEX.md");

let tools: typeof import("../tools.js");
let runLint: typeof import("../lint.js").runLint;
let MemoryStore: typeof import("../store.js").MemoryStore;
let store: import("../store.js").MemoryStore;
let log: string;

const fsCalls = fs as unknown as Record<string, (...args: unknown[]) => unknown>;

function note(rel: string, body: string, extra = ""): void {
  const file = path.join(MEM, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(
    file,
    `---\nname: ${path.basename(rel, ".md")}\ndescription: d\ntype: project\n${extra}---\n\n${body}\n`,
  );
}

/** Emulate mode 000 on `dir`: it cannot be listed, entered or watched. */
function lock(dir: string): () => void {
  const inside = (p: unknown) => String(p).startsWith(dir + path.sep);
  const names = ["accessSync", "readdirSync", "readFileSync", "watch", "lstatSync", "statSync"];
  const spies = names.map((name) => {
    const real = fsCalls[name];
    const itself = !name.endsWith("statSync"); // stat only needs the parent folder
    return vi.spyOn(fsCalls, name).mockImplementation((p, ...rest) => {
      if (inside(p) || (itself && p === dir)) {
        const message = `EACCES: permission denied, ${name} '${String(p)}'`;
        throw Object.assign(new Error(message), { code: "EACCES" });
      }
      return real(p, ...rest);
    });
  });
  const exists = fsCalls.existsSync;
  spies.push(vi.spyOn(fsCalls, "existsSync").mockImplementation((p) => !inside(p) && exists(p)));
  return () => spies.forEach((spy) => spy.mockRestore());
}

const listed = () => tools.getAllMemoryFiles().map(tools.getRelativePath).sort();
const indexed = () => store.getIndexedFiles().sort();

beforeAll(async () => {
  tools = await import("../tools.js");
  ({ runLint } = await import("../lint.js"));
  ({ MemoryStore } = await import("../store.js"));
});

beforeEach(async () => {
  log = "";
  vi.spyOn(process.stderr, "write").mockImplementation((chunk) => {
    log += String(chunk);
    return true;
  });
  fs.rmSync(MEM, { recursive: true, force: true });
  note("daily/2026-12-30.md", "## 10:00 UTC — note\n\nWorked on the zebrafish project.");
  note(
    "decisions/alpha.md",
    "The zebrafish project uses SQLite.",
    "related: [locked/secret.md, gone/none.md]\n",
  );
  note("locked/deep/inner.md", "The narwhal budget was approved.");
  note("locked/secret.md", "The manatee launch is planned for spring.");
  note("old/plan.md", "The walrus plan was dropped.");
  store = new MemoryStore(path.join(fs.mkdtempSync(path.join(ROOT, "db-")), "memoria.sqlite"));
  await tools.reindexAll(store);
  store.trackAccess("locked/deep/inner.md");
  store.trackAccess("locked/secret.md");
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  store.close();
});

afterAll(() => {
  fs.rmSync(ROOT, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
});

describe("a folder that cannot be read", () => {
  const timesLogged = () => log.match(/listing memories\/locked failed.*EACCES/g)?.length ?? 0;

  it("is skipped, and logged once until it can be read again", () => {
    const rest = ["daily/2026-12-30.md", "decisions/alpha.md", "old/plan.md"];
    const unlock = lock(LOCKED);
    expect(listed()).toEqual(rest);
    expect(listed()).toEqual(rest);
    expect(timesLogged()).toBe(1);

    unlock();
    expect(listed()).toEqual([...rest, "locked/deep/inner.md", "locked/secret.md"].sort());
    lock(LOCKED);
    listed();
    expect(timesLogged()).toBe(2);
  });

  it("keeps its index entries and access history; deleted files still lose theirs", async () => {
    const unlock = lock(LOCKED);
    fs.rmSync(path.join(MEM, "old"), { recursive: true });
    note("user/new.md", "The ocelot is new.");
    const { failed } = await tools.reindexAll(store);

    expect(failed).toEqual([]);
    expect(indexed()).toEqual([
      "daily/2026-12-30.md",
      "decisions/alpha.md",
      "locked/deep/inner.md",
      "locked/secret.md",
      "user/new.md",
    ]);
    expect(store.getAccessCount("locked/deep/inner.md")).toBe(1);
    expect(store.getAccessCount("locked/secret.md")).toBe(1);

    // Deleted for real, once that can be told.
    unlock();
    fs.rmSync(LOCKED, { recursive: true });
    await tools.reindexAll(store);
    expect(indexed()).toEqual(["daily/2026-12-30.md", "decisions/alpha.md", "user/new.md"]);
    expect(store.getAccessCount("locked/secret.md")).toBe(0);
  });

  it("drops nothing when it is memories/ itself", async () => {
    const before = indexed();
    tools.rebuildMarkdownIndex();
    const catalog = fs.readFileSync(INDEX, "utf-8");
    const unlock = lock(MEM);
    await tools.reindexAll(store);
    expect(indexed()).toEqual(before);
    expect(tools.rebuildMarkdownIndex()).toMatch(/^Left MEMORY_INDEX\.md as it is/);
    unlock();
    expect(fs.readFileSync(INDEX, "utf-8")).toBe(catalog);
  });

  it("does not keep the periodic reindex from being set up", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    lock(LOCKED);
    await tools.startBackgroundIndexing(store, { watch: false, shouldStop: () => false });
    note("user/later.md", "The ocelot arrived later.");
    vi.advanceTimersByTime(300_000);
    await vi.waitFor(() => expect(indexed()).toContain("user/later.md"), { timeout: 5_000 });
  });

  it("leaves MEMORY_INDEX.md alone while that links there, and only then", () => {
    tools.rebuildMarkdownIndex();
    const before = fs.readFileSync(INDEX, "utf-8");
    expect(before).toContain("](locked/secret.md)");

    const unlock = lock(LOCKED);
    note("user/new.md", "The ocelot is new.");
    expect(tools.rebuildMarkdownIndex()).toMatch(/^Left MEMORY_INDEX\.md as it is.* locked\//);
    expect(fs.readFileSync(INDEX, "utf-8")).toBe(before);
    unlock();

    // Hand-written links below the sentinel are kept by a rebuild anyway.
    const sentinel = "<!-- MEMORIA:MANUAL — content below is preserved across auto-rebuilds -->";
    fs.appendFileSync(INDEX, `\n${sentinel}\n\n- [other](other/x.md)\n`);
    note("other/x.md", "Never in the catalog.");
    lock(path.join(MEM, "other"));
    expect(tools.rebuildMarkdownIndex()).toMatch(/^Rebuilt/);
    const after = fs.readFileSync(INDEX, "utf-8");
    expect(after).toContain("](user/new.md)");
    expect(after).toContain("](locked/secret.md)");
    expect(after).toContain("- [other](other/x.md)");
  });

  it("does not fail memory_lint, nor make links to its memories look broken", async () => {
    tools.rebuildMarkdownIndex();
    lock(LOCKED);
    const r = await runLint(store, MEM, tools.getAllMemoryFiles, tools.getRelativePath);
    expect(r.staleCrossRefs).toEqual([{ file: "decisions/alpha.md", brokenRef: "gone/none.md" }]);
    expect(r.indexDrift).toEqual({ missingFromIndex: [], staleInIndex: [] });
  });
});

describe("the file watcher", () => {
  // Linux gets a watcher per folder, macOS and Windows one for the whole tree.
  const platforms = ["linux", "win32"] as const;

  function setupWatcherOn(platform: NodeJS.Platform): void {
    const actual = Object.getOwnPropertyDescriptor(process, "platform")!;
    Object.defineProperty(process, "platform", { ...actual, value: platform });
    try {
      tools.setupWatcher(store);
    } finally {
      Object.defineProperty(process, "platform", actual);
    }
  }

  /** Start it with stand-ins for the system's watchers, to emit events by hand. */
  function startWithFakes(platform: NodeJS.Platform) {
    const watchers: Array<{ dir: string; self: EventEmitter; changed: (name: string) => void }> =
      [];
    vi.spyOn(fsCalls, "watch").mockImplementation((dir, ...rest) => {
      const self = Object.assign(new EventEmitter(), { close: () => {} });
      const listener = rest.at(-1) as (event: string, name: string) => void;
      watchers.push({ dir: String(dir), self, changed: (name) => listener("change", name) });
      return self;
    });
    setupWatcherOn(platform);
    const report = (rel: string) => {
      const file = path.join(MEM, rel);
      const nearest = watchers
        .filter((w) => file.startsWith(w.dir + path.sep))
        .sort((a, b) => b.dir.length - a.dir.length)[0];
      nearest.changed(path.relative(nearest.dir, file));
    };
    return { watchers, report };
  }

  it.each(platforms)("outlives an error of its own, and logs it once (%s)", (platform) => {
    const { watchers } = startWithFakes(platform);
    expect(watchers).toHaveLength(platform === "linux" ? 6 : 1);
    // Emitting "error" throws when nobody listens; that ended the process.
    for (const w of [watchers[0], ...watchers]) {
      w.self.emit("error", new Error("EACCES: permission denied, watch 'x'"));
    }
    expect(log.match(/file watcher error.*EACCES/g)).toHaveLength(1);
  });

  it.each(platforms)("is done without if the system refuses it (%s)", (platform) => {
    vi.spyOn(fsCalls, "watch").mockImplementation(() => {
      throw new Error("ENOSPC: System limit for number of file watchers reached");
    });
    setupWatcherOn(platform);
    expect(log.match(/file watcher error.*ENOSPC/g)).toHaveLength(1);
  });

  it.each(platforms)(
    "does not take an unreadable file for a deleted one (%s)",
    async (platform) => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      const { report } = startWithFakes(platform);
      lock(LOCKED);
      fs.rmSync(path.join(MEM, "old", "plan.md"));
      report("locked/secret.md");
      report("locked/deep/inner.md");
      report("old/plan.md");
      await vi.advanceTimersByTimeAsync(1_500);
      expect(indexed()).toEqual([
        "daily/2026-12-30.md",
        "decisions/alpha.md",
        "locked/deep/inner.md",
        "locked/secret.md",
      ]);
      expect(store.getAccessCount("locked/secret.md")).toBe(1);
    },
  );
});

describe.runIf(process.platform === "linux")("watchTree with a watcher per folder", () => {
  let seen: string[];
  let errors: string[];
  let stop: () => void;

  const saw = (rel: string) =>
    vi.waitFor(() => expect(seen).toContain(rel), { timeout: 5_000, interval: 20 });

  function start(): void {
    seen = [];
    errors = [];
    stop = watchTree(
      MEM,
      (changed) => seen.push(tools.getRelativePath(changed)),
      (err) => errors.push(err.message),
    );
  }

  afterEach(() => stop());

  it("follows folders that are created, moved and replaced", async () => {
    start();
    note("new/deep/a.md", "In a folder made together with it.");
    await saw("new/deep/a.md");
    note("new/deep/b.md", "In a folder that is watched by now.");
    await saw("new/deep/b.md");

    fs.renameSync(path.join(MEM, "new"), path.join(MEM, "moved"));
    await saw("moved/deep/a.md");
    seen = [];
    note("moved/deep/c.md", "Under the new name only.");
    await saw("moved/deep/c.md");
    expect(seen.filter((rel) => rel.startsWith("new"))).toEqual([]);

    // The same path and, on ext4, the same inode number, but another folder.
    for (const n of [1, 2, 3]) {
      fs.rmSync(path.join(MEM, "old"), { recursive: true });
      note(`old/first-${n}.md`, "Made together with the replacement.");
      await saw(`old/first-${n}.md`);
      note(`old/second-${n}.md`, "In the replacement, watched by now.");
      await saw(`old/second-${n}.md`);
    }
    expect(errors).toEqual([]);
  });

  it("watches the rest beside a folder it may not read, and that one once it may", async () => {
    const unlock = lock(LOCKED);
    start();
    expect(errors).toEqual([expect.stringMatching(/EACCES.*locked/)]);
    note("old/plan.md", "Sorted after the locked folder.");
    await saw("old/plan.md");

    unlock();
    fs.chmodSync(LOCKED, 0o755);
    await saw("locked/secret.md");
    await saw("locked/deep/inner.md");
    seen = [];
    note("locked/deep/inner.md", "The narwhal budget was cut.");
    await saw("locked/deep/inner.md");
    expect(errors).toHaveLength(1);
  });

  it("catches up with what was added to a folder while it could not be read", async () => {
    start();
    const unlock = lock(LOCKED);
    note("locked/new/a.md", "Put there by someone who may.");
    await saw("locked/new"); // seen, but not whether that is a folder
    unlock();
    fs.chmodSync(LOCKED, 0o755);
    await saw("locked/new/a.md");
    note("locked/new/b.md", "In a folder that is watched by now.");
    await saw("locked/new/b.md");
  });
});
