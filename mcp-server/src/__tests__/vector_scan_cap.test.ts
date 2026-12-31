import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from "vitest";
import os from "os";
import path from "path";
import fs from "fs";

// A bare parseInt read MEMORIA_VECTOR_SCAN_CAP until 2026-12. "abc" became NaN
// and every search threw, "5,000" became a cap of 5, and startup said nothing
// about either. The cap is read when store.js loads, so each case sets the
// variable and loads the module again.

const DEFAULT_CAP = 5000;
// One chunk more than the default scans, so that a search shows which cap is
// in force: 5000 of 5001 is the default, 5001 of 5001 would be no cap at all.
const TOTAL = DEFAULT_CAP + 1;

const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "memoria-scan-cap-"));
const DB = path.join(ROOT, "store.sqlite");
process.env.MEMORIA_DIR = ROOT;

beforeAll(async () => {
  const { MemoryStore } = await import("../store.js");
  const store = new MemoryStore(DB);
  await store.indexChunks(
    Array.from({ length: TOTAL }, (_, i) => ({
      text: `Distinct topic ${i}: fact about subject-${i}.`,
      file: "notes/all.md",
      startLine: i + 1,
      endLine: i + 1,
    })),
  );
  store.close();
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(() => {
  try {
    fs.rmSync(ROOT, { recursive: true, force: true });
  } catch {}
});

/** Load store.js with the variable set to `raw`, and collect what that prints about it. */
async function loadWith(raw: string | undefined) {
  if (raw === undefined) delete process.env.MEMORIA_VECTOR_SCAN_CAP;
  else process.env.MEMORIA_VECTOR_SCAN_CAP = raw;
  vi.resetModules();
  const stderr = vi.spyOn(process.stderr, "write").mockReturnValue(true);
  const { MemoryStore } = await import("../store.js");
  const printed = stderr.mock.calls
    .map(([text]) => String(text))
    .filter((text) => text.includes("MEMORIA_VECTOR_SCAN_CAP"));
  stderr.mockRestore();
  return { MemoryStore, printed };
}

/** How many of the TOTAL chunks one search scans with the variable set to `raw`. */
async function scannedWith(raw: string | undefined) {
  const { MemoryStore, printed } = await loadWith(raw);
  const store = new MemoryStore(DB);
  try {
    const [first] = await store.search("subject", 1);
    expect(first.totalChunks).toBe(TOTAL);
    return { scanned: first.scannedChunks, printed };
  } finally {
    store.close();
  }
}

describe("MEMORIA_VECTOR_SCAN_CAP", () => {
  it.each([
    ["1", 1],
    ["7", 7],
    ["20000", TOTAL],
    // What an env file saved with Windows line endings hands the server.
    ["7\r", 7],
  ])("%j is used as given", async (raw, expected) => {
    expect(await scannedWith(raw)).toEqual({ scanned: expected, printed: [] });
  });

  it.each([undefined, ""])("%j means not set: the default, and no warning", async (raw) => {
    expect(await scannedWith(raw)).toEqual({ scanned: DEFAULT_CAP, printed: [] });
  });

  it.each(["abc", "5,000", "-1", "1.5", "1e3", "7 chunks", " ", "7\n8"])(
    "%j is reported on one line at startup, and the default used",
    async (raw) => {
      const { scanned, printed } = await scannedWith(raw);
      expect(scanned).toBe(DEFAULT_CAP);
      expect(printed).toHaveLength(1);
      expect(printed[0]).toMatch(/^[^\n]+\n$/);
      expect(printed[0]).toContain(`MEMORIA_VECTOR_SCAN_CAP=${JSON.stringify(raw)}`);
      expect(printed[0]).toContain(`using the default, ${DEFAULT_CAP}.`);
    },
  );

  it("0 turns the semantic scan off: keywords still match, and memory_search says so", async () => {
    const { MemoryStore, printed } = await loadWith("0");
    expect(printed).toEqual([]);

    const { registerTools } = await import("../tools.js");
    type Handler = (args: object) => Promise<{ content: Array<{ text: string }> }>;
    const handlers = new Map<string, Handler>();
    const server = {
      tool: (name: string, _desc: string, _schema: unknown, handler: Handler) =>
        handlers.set(name, handler),
    };
    const store = new MemoryStore(DB);
    try {
      registerTools(server as any, store);
      const result = await handlers.get("memory_search")!({
        query: "subject-4321",
        max_results: 1,
      });
      expect(result.content[0].text).toContain("fact about subject-4321.");
      expect(result.content[0].text).toContain(
        `sampled 0/${TOTAL} chunks (store exceeds MEMORIA_VECTOR_SCAN_CAP)`,
      );
    } finally {
      store.close();
    }
  });
});
