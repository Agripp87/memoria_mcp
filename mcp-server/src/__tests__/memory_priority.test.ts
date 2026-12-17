/**
 * Direct tests for the `memory_priority` collector MCP tool handler in tools.ts.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import os from "os";
import path from "path";
import fs from "fs";

const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "memoria-priority-"));
process.env.MEMORIA_DIR = ROOT;

type Handler = (
  args: Record<string, unknown>,
) => Promise<{ content: Array<{ type: string; text: string }> }>;

const handlers = new Map<string, Handler>();
let toolsMod: typeof import("../tools.js");
let store: InstanceType<(typeof import("../store.js"))["MemoryStore"]>;

function text(r: { content: Array<{ type: string; text: string }> }): string {
  return r.content.map((c) => c.text).join("\n");
}

beforeAll(async () => {
  fs.mkdirSync(path.join(ROOT, "memories", "daily"), { recursive: true });
  toolsMod = await import("../tools.js");
  const { MemoryStore } = await import("../store.js");
  store = new MemoryStore(path.join(ROOT, "data", "test.sqlite"));

  toolsMod.registerCollectorTools(
    {
      tool: (name: string, _desc: string, _schema: unknown, handler: Handler) => {
        handlers.set(name, handler);
      },
    } as any,
    store,
  );
});

afterAll(async () => {
  try {
    await toolsMod?.destroyCollector();
  } catch {}
  try {
    store?.close();
  } catch {}
  try {
    fs.rmSync(ROOT, { recursive: true, force: true });
  } catch {}
});

describe("memory_priority", () => {
  it("is registered by registerCollectorTools", () => {
    expect(handlers.has("memory_priority")).toBe(true);
  });

  it("status returns collector, buffer, and poll timer sections", async () => {
    const out = text(await handlers.get("memory_priority")!({ action: "status" }));
    expect(out).toContain("**Collector Status**");
    expect(out).toContain("- Running: true");
    expect(out).toContain("- Active sources: 0");
    expect(out).toContain("**Buffer**");
    expect(out).toContain("- Total events: 0");
    expect(out).toContain("- Unsynced: 0");
    expect(out).toContain("- Synced: 0");
    expect(out).toContain("- Size:");
    expect(out).toContain("- Oldest unsynced: none");
    expect(out).toContain("**Poll Timers**");
  });

  describe("set_threshold", () => {
    it("errors when source is missing", async () => {
      const omitted = text(
        await handlers.get("memory_priority")!({ action: "set_threshold", threshold: 5 }),
      );
      expect(omitted).toBe("Error: source ID required");

      const empty = text(
        await handlers.get("memory_priority")!({
          action: "set_threshold",
          source: "",
          threshold: 5,
        }),
      );
      expect(empty).toBe("Error: source ID required");
    });

    it("errors when threshold is missing or outside 1-10", async () => {
      for (const badThreshold of [undefined, 0, -1, 11]) {
        const out = text(
          await handlers.get("memory_priority")!({
            action: "set_threshold",
            source: "email",
            threshold: badThreshold,
          }),
        );
        expect(out, `threshold=${String(badThreshold)}`).toBe("Error: threshold must be 1-10");
      }
    });

    it("errors for an unknown source", async () => {
      const out = text(
        await handlers.get("memory_priority")!({
          action: "set_threshold",
          source: "nonexistent-source",
          threshold: 5,
        }),
      );
      expect(out).toBe("Unknown source: nonexistent-source");
    });

    it("updates configuration for a valid source and threshold", async () => {
      const out = text(
        await handlers.get("memory_priority")!({
          action: "set_threshold",
          source: "email",
          threshold: 7,
        }),
      );
      expect(out).toBe('Configuration updated for "email".');
    });
  });

  it("flush_buffer reports flushed synced events", async () => {
    const out = text(await handlers.get("memory_priority")!({ action: "flush_buffer" }));
    expect(out).toBe("Flushed 0 synced events from buffer.");
  });

  it("returns an error message for an unknown action", async () => {
    const out = text(await handlers.get("memory_priority")!({ action: "bogus" }));
    expect(out).toBe("Unknown action: bogus");
  });
});
