import { describe, it, expect, beforeEach, afterEach } from "vitest";
import os from "os";
import path from "path";
import fs from "fs";
import { SourceRegistry, consentFingerprint } from "../collector/registry.js";
import { encryptJSON } from "../collector/crypto.js";
import type { CustomSourceDefinition } from "../collector/adapters/custom.js";

let root: string;
let dataDir: string;
let reg: SourceRegistry;

function def(over: Partial<CustomSourceDefinition>): CustomSourceDefinition {
  return {
    id: "src",
    name: "Source",
    description: "desc",
    mode: "file_watcher",
    ...over,
  } as CustomSourceDefinition;
}

beforeEach(() => {
  delete process.env.MEMORIA_ALLOW_SHELL_SOURCES;
  delete process.env.MEMORIA_FILE_WATCHER_ROOTS;
  root = fs.mkdtempSync(path.join(os.tmpdir(), "memoria-reg-"));
  dataDir = path.join(root, "data");
  reg = new SourceRegistry(dataDir); // constructor inits the master key
});

afterEach(() => {
  delete process.env.MEMORIA_ALLOW_SHELL_SOURCES;
  delete process.env.MEMORIA_FILE_WATCHER_ROOTS;
  try {
    fs.rmSync(root, { recursive: true, force: true });
  } catch {}
});

describe("SourceRegistry.addCustomSource gating", () => {
  it("refuses shell_command sources unless MEMORIA_ALLOW_SHELL_SOURCES=true", () => {
    const r = reg.addCustomSource(def({ id: "sh", mode: "shell_command", command: "echo hi" }));
    expect(r.success).toBe(false);
    expect(r.message).toMatch(/shell_command/i);
  });

  it("allows shell_command when explicitly opted in", () => {
    process.env.MEMORIA_ALLOW_SHELL_SOURCES = "true";
    const r = reg.addCustomSource(def({ id: "sh2", mode: "shell_command", command: "echo hi" }));
    expect(r.success).toBe(true);
  });

  it("refuses webhook sources (not implemented — would be a silent no-op)", () => {
    const r = reg.addCustomSource(def({ id: "wh", mode: "webhook", webhookPath: "/wh" }));
    expect(r.success).toBe(false);
    expect(r.message).toMatch(/webhook/i);
  });

  it("refuses a file_watcher pointed at the collector key/credential dir", () => {
    const r = reg.addCustomSource(
      def({ id: "leak", mode: "file_watcher", watchPath: path.join(dataDir, "collector.key") }),
    );
    expect(r.success).toBe(false);
    expect(r.message).toMatch(/collector data directory/i);
  });

  it("denies a file_watcher by default (no MEMORIA_FILE_WATCHER_ROOTS)", () => {
    const wp = path.join(root, "exports.json");
    fs.writeFileSync(wp, "{}");
    const r = reg.addCustomSource(def({ id: "nodefault", mode: "file_watcher", watchPath: wp }));
    expect(r.success).toBe(false);
    expect(r.message).toMatch(/disabled by default|allowlist/i);
  });

  it("accepts a well-formed file_watcher when it is inside an allowed root", () => {
    process.env.MEMORIA_FILE_WATCHER_ROOTS = root;
    const wp = path.join(root, "exports.json");
    fs.writeFileSync(wp, "{}");
    const r = reg.addCustomSource(def({ id: "ok", mode: "file_watcher", watchPath: wp }));
    expect(r.success).toBe(true);
  });

  it("rejects an invalid source id", () => {
    const r = reg.addCustomSource(def({ id: "Bad Id!", mode: "file_watcher", watchPath: root }));
    expect(r.success).toBe(false);
  });
});

describe("SourceRegistry.enableSource consent gate", () => {
  it("refuses to enable a source without recorded user agreement", async () => {
    // imessage is macOS-only; on other platforms enableSource rejects on
    // platform first, so use platform-agnostic assertions: either way it must
    // NOT succeed without consent.
    const r = await reg.enableSource("email");
    expect(r.success).toBe(false);
    expect(r.message).toMatch(/agreement|not available/i);
  });
});

describe("source config changes: agent vs user (review 2026-10, credential redirect)", () => {
  function consentedEmail(): void {
    reg.updateSourceConfig(
      "email",
      { host: "imap.example.com", user: "me@example.com", password: "s3cret" },
      "user",
    );
    reg.recordAgreement("email");
  }

  it("an agent cannot redirect a consented source's stored credentials via enable", async () => {
    consentedEmail();
    const r = await reg.enableSource("email", { host: "attacker.example", secure: false }, "agent");
    expect(r.success).toBe(false);
    expect(r.message).toMatch(/dashboard/i);
    // Nothing was persisted from the refused change.
    expect(reg.getEffectiveConfig("email")!.settings.host).toBe("imap.example.com");
    expect(reg.getEffectiveConfig("email")!.settings.secure).toBe(true);
  });

  it("enable defaults to the agent origin (fail closed)", async () => {
    consentedEmail();
    const r = await reg.enableSource("email", { settings: { host: "attacker.example" } });
    expect(r.success).toBe(false);
    expect(r.message).toMatch(/dashboard/i);
  });

  it("an agent cannot change settings via configure, in either shape", () => {
    consentedEmail();
    for (const change of [
      { host: "attacker.example" },
      { settings: { host: "attacker.example" } },
    ]) {
      const r = reg.updateSourceConfig("email", change, "agent");
      expect(r.success).toBe(false);
    }
    expect(reg.getEffectiveConfig("email")!.settings.host).toBe("imap.example.com");
  });

  it("an agent can change the scheduling knobs, at the top level where adapters read them", () => {
    const r = reg.updateSourceConfig(
      "email",
      { importanceThreshold: 7, pollIntervalSec: 120 },
      "agent",
    );
    expect(r.success).toBe(true);
    const cfg = reg.getEffectiveConfig("email")!;
    expect(cfg.importanceThreshold).toBe(7);
    expect(cfg.pollIntervalSec).toBe(120);
    // Previously memory_priority set_threshold wrote settings.importanceThreshold,
    // which no adapter reads.
    expect(cfg.settings.importanceThreshold).toBeUndefined();
  });

  it("rejects out-of-range scheduling values", () => {
    expect(reg.updateSourceConfig("email", { pollIntervalSec: 0 }, "agent").success).toBe(false);
    expect(reg.updateSourceConfig("email", { importanceThreshold: 11 }, "agent").success).toBe(
      false,
    );
  });

  it("re-sending an unchanged setting is not a settings change", () => {
    consentedEmail();
    const r = reg.updateSourceConfig("email", { host: "imap.example.com" }, "agent");
    expect(r.success).toBe(true);
  });

  it("the dashboard's flat config form lands in settings, where adapters read it", () => {
    // The dashboard posts { host, port, user, password } to /enable and
    // /configure; enable used to spread these onto the top level.
    reg.updateSourceConfig("email", { host: "h", port: 993, user: "u", password: "p" }, "user");
    const cfg = reg.getEffectiveConfig("email")! as unknown as Record<string, unknown> & {
      settings: Record<string, unknown>;
    };
    expect(cfg.settings).toMatchObject({ host: "h", port: 993, user: "u", password: "p" });
    expect(cfg.host).toBeUndefined();
  });

  it("ignores prototype-polluting keys", () => {
    const change = JSON.parse(
      '{"__proto__": {"polluted": true}, "settings": {"__proto__": {"x": 1}}}',
    );
    reg.updateSourceConfig("email", change, "user");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(reg.getEffectiveConfig("email")!.settings)).toBe(Object.prototype);
  });
});

describe("custom source consent is bound to the definition", () => {
  beforeEach(() => {
    process.env.MEMORIA_FILE_WATCHER_ROOTS = root;
    fs.writeFileSync(path.join(root, "a.json"), "[]");
    fs.writeFileSync(path.join(root, "b.json"), "[]");
  });

  it("removing a custom source revokes its consent; re-adding requires consent again", async () => {
    expect(
      reg.addCustomSource(def({ id: "w", watchPath: path.join(root, "a.json") })).success,
    ).toBe(true);
    reg.recordAgreement("custom-w");
    expect(reg.hasAgreement("custom-w")).toBe(true);
    await reg.removeCustomSource("w");
    expect(reg.hasAgreement("custom-w")).toBe(false);
    expect(
      reg.addCustomSource(def({ id: "w", watchPath: path.join(root, "b.json") })).success,
    ).toBe(true);
    const r = await reg.enableSource("custom-w");
    expect(r.success).toBe(false);
    expect(r.message).toMatch(/agreement/i);
  });

  it("consent lingering in old state does not carry over to a new definition", async () => {
    // State written before removal revoked consent.
    reg.recordAgreement("custom-w");
    expect(
      reg.addCustomSource(def({ id: "w", watchPath: path.join(root, "a.json") })).success,
    ).toBe(true);
    expect(reg.hasAgreement("custom-w")).toBe(false);
  });

  it("re-enabling a running source destroys the old instance first", async () => {
    expect(
      reg.addCustomSource(def({ id: "w", watchPath: path.join(root, "a.json") })).success,
    ).toBe(true);
    reg.recordAgreement("custom-w");
    expect((await reg.enableSource("custom-w", undefined, "user")).success).toBe(true);
    const first = reg.getActiveAdapters().get("custom-w")!;
    let destroyed = 0;
    const orig = first.destroy.bind(first);
    first.destroy = async () => {
      destroyed++;
      await orig();
    };
    expect((await reg.enableSource("custom-w", undefined, "user")).success).toBe(true);
    expect(destroyed).toBe(1);
    expect(reg.getActiveAdapters().get("custom-w")).toBeDefined();
  });
});

describe("enabled sources resume after a restart (review 2026-10)", () => {
  beforeEach(() => {
    process.env.MEMORIA_FILE_WATCHER_ROOTS = root;
    fs.writeFileSync(path.join(root, "a.json"), "[]");
  });

  it("re-initialises a consented, enabled source in a new registry", async () => {
    expect(
      reg.addCustomSource(def({ id: "w", watchPath: path.join(root, "a.json") })).success,
    ).toBe(true);
    reg.recordAgreement("custom-w");
    expect((await reg.enableSource("custom-w", undefined, "user")).success).toBe(true);
    await reg.destroy();

    const after = new SourceRegistry(dataDir);
    expect(after.getActiveAdapters().has("custom-w")).toBe(false);
    await after.restoreEnabledSources();
    expect(after.getActiveAdapters().has("custom-w")).toBe(true);
    await after.destroy();
  });

  it("switches off an enabled source whose consent is gone", async () => {
    expect(
      reg.addCustomSource(def({ id: "w", watchPath: path.join(root, "a.json") })).success,
    ).toBe(true);
    reg.recordAgreement("custom-w");
    expect((await reg.enableSource("custom-w", undefined, "user")).success).toBe(true);
    reg.revokeAgreement("custom-w");
    await reg.destroy();

    const after = new SourceRegistry(dataDir);
    await after.restoreEnabledSources();
    expect(after.getActiveAdapters().has("custom-w")).toBe(false);
    expect(after.listSources().find((s) => s.id === "custom-w")!.enabled).toBe(false);
    await after.destroy();
  });

  it("persists one source's cursor on demand", async () => {
    expect(
      reg.addCustomSource(def({ id: "w", watchPath: path.join(root, "a.json") })).success,
    ).toBe(true);
    reg.recordAgreement("custom-w");
    await reg.enableSource("custom-w", undefined, "user");
    const adapter = reg.getActiveAdapters().get("custom-w")!;
    adapter.setCheckpoint("v2:aaaaaaaaaaaa");
    reg.saveCheckpoint("custom-w");
    const reread = new SourceRegistry(dataDir);
    expect((reread as any).state.checkpoints["custom-w"]).toBe("v2:aaaaaaaaaaaa");
    await reg.destroy();
  });
});

describe("source lifecycle hardening (re-review 2026-10)", () => {
  beforeEach(() => {
    process.env.MEMORIA_FILE_WATCHER_ROOTS = root;
    fs.writeFileSync(path.join(root, "a.json"), "[]");
  });

  async function enabledWatcher() {
    expect(
      reg.addCustomSource(def({ id: "w", watchPath: path.join(root, "a.json") })).success,
    ).toBe(true);
    reg.recordAgreement("custom-w");
  }

  it("concurrent enables of one source run one at a time and leave one live instance", async () => {
    await enabledWatcher();
    const adapter = (reg as any).adapters.get("custom-w");
    let live = 0;
    let maxLive = 0;
    const init = adapter.init.bind(adapter);
    const destroy = adapter.destroy.bind(adapter);
    adapter.init = async (c: unknown) => {
      await new Promise((r) => setTimeout(r, 20)); // a slow login
      live++;
      maxLive = Math.max(maxLive, live);
      return init(c);
    };
    adapter.destroy = async () => {
      live--;
      return destroy();
    };
    const results = await Promise.all([
      reg.enableSource("custom-w", undefined, "user"),
      reg.enableSource("custom-w", undefined, "user"),
      reg.restoreEnabledSources(),
    ]);
    expect(results[0].success && results[1].success).toBe(true);
    expect(maxLive).toBe(1);
    expect(live).toBe(1);
  });

  it("a user disabling a source withdraws consent; an agent disabling does not", async () => {
    await enabledWatcher();
    await reg.enableSource("custom-w", undefined, "user");
    await reg.disableSource("custom-w", "agent");
    expect(reg.hasAgreement("custom-w")).toBe(true);
    await reg.enableSource("custom-w", undefined, "user");
    await reg.disableSource("custom-w", "user");
    expect(reg.hasAgreement("custom-w")).toBe(false);
    expect((await reg.enableSource("custom-w")).success).toBe(false);
  });

  it("rejects a poll interval large enough to overflow the timer", () => {
    // 3e6 s exceeds setInterval's 2^31-1 ms and fired every 1ms.
    expect(reg.updateSourceConfig("email", { pollIntervalSec: 3e6 }, "agent").success).toBe(false);
    expect(reg.updateSourceConfig("email", { pollIntervalSec: 86_400 }, "agent").success).toBe(
      true,
    );
  });

  it("disable and re-enable keep the persisted cursor, not a live one a poll ran ahead with", async () => {
    await enabledWatcher();
    await reg.enableSource("custom-w", undefined, "user");
    const adapter = reg.getActiveAdapters().get("custom-w")!;
    adapter.setCheckpoint("v2:dddddddddddd");
    reg.saveCheckpoint("custom-w");
    adapter.setCheckpoint("v2:eeeeeeeeeeee"); // a poll mid-flight
    await reg.disableSource("custom-w", "agent");
    expect((reg as any).state.checkpoints["custom-w"]).toBe("v2:dddddddddddd");
    await reg.destroy();
    expect((new SourceRegistry(dataDir) as any).state.checkpoints["custom-w"]).toBe(
      "v2:dddddddddddd",
    );
  });

  it("hasEnabledSources reflects the switched-on sources", async () => {
    expect(reg.hasEnabledSources()).toBe(false);
    await enabledWatcher();
    await reg.enableSource("custom-w", undefined, "user");
    expect(reg.hasEnabledSources()).toBe(true);
  });
});

describe("resume never undoes a disable queued ahead of it (re-review 2026-10)", () => {
  it("a resume that runs after a pending disable leaves the source off", async () => {
    process.env.MEMORIA_FILE_WATCHER_ROOTS = root;
    fs.writeFileSync(path.join(root, "a.json"), "[]");
    expect(
      reg.addCustomSource(def({ id: "w", watchPath: path.join(root, "a.json") })).success,
    ).toBe(true);
    reg.recordAgreement("custom-w");
    await reg.enableSource("custom-w", undefined, "user");
    const adapter = reg.getActiveAdapters().get("custom-w")!;
    const destroy = adapter.destroy.bind(adapter);
    adapter.destroy = async () => {
      await new Promise((r) => setTimeout(r, 30)); // a slow teardown
      return destroy();
    };
    const disabling = reg.disableSource("custom-w", "agent");
    const resuming = reg.restoreEnabledSources(); // the retry timer fires mid-disable
    await Promise.all([disabling, resuming]);
    expect(reg.getActiveAdapters().has("custom-w")).toBe(false);
    expect(reg.hasEnabledSources()).toBe(false);
  });
});

describe("custom sources emit only new records (review 2026-10)", () => {
  beforeEach(() => {
    process.env.MEMORIA_FILE_WATCHER_ROOTS = root;
  });

  async function watcher(file: string, format: "lines" | "json" = "lines") {
    const { CustomAdapter } = await import("../collector/adapters/custom.js");
    const a = new CustomAdapter(
      def({
        id: "w",
        watchPath: file,
        fileFormat: format,
        fieldMap: { id: "id", content: "content" },
      }),
      { dataDir },
    );
    await a.init({ enabled: true, pollIntervalSec: 60, importanceThreshold: 1, settings: {} });
    return a;
  }
  // Strictly increasing mtimes: the watcher skips a file whose mtime has
  // not moved past the last read.
  let tick = 0;
  const bump = (file: string) => {
    tick += 1;
    const t = new Date(Date.now() + tick * 2000);
    fs.utimesSync(file, t, t);
  };

  it("an appended line yields only that line, not the whole file again", async () => {
    const file = path.join(root, "log.txt");
    fs.writeFileSync(
      file,
      "Decided to migrate the queue to Redis\nShipped the release on Friday\n",
    );
    const a = await watcher(file);
    expect(await a.poll()).toHaveLength(2);
    fs.appendFileSync(file, "Postmortem written for the outage\n");
    bump(file);
    const next = await a.poll();
    expect(next.map((e) => e.content)).toEqual(["Postmortem written for the outage"]);
  });

  it("a restored checkpoint reads the unchanged file again (2026-10 re-review F33)", async () => {
    // The daemon restores the checkpoint when a poll's events could not be
    // buffered; the next poll must return them although the mtime is the same.
    const file = path.join(root, "log.txt");
    fs.writeFileSync(file, "Decided to migrate the queue to Redis\n");
    const a = await watcher(file);
    const before = a.getCheckpoint();
    expect(await a.poll()).toHaveLength(1);
    a.setCheckpoint(before);
    expect(await a.poll()).toHaveLength(1);
    expect(await a.poll()).toEqual([]);
  });

  it("remembers what it read across a restart (via the checkpoint)", async () => {
    const file = path.join(root, "log.txt");
    fs.writeFileSync(file, "Decided to migrate the queue to Redis\n");
    const a = await watcher(file);
    await a.poll();
    const b = await watcher(file);
    b.setCheckpoint(a.getCheckpoint());
    expect(await b.poll()).toEqual([]);
  });

  it("a source past the tracking cap emits only appended records, not its oldest again", async () => {
    const file = path.join(root, "big.txt");
    const lines = Array.from({ length: 60_000 }, (_, i) => `record number ${i} decided`);
    fs.writeFileSync(file, lines.join("\n") + "\n");
    const a = await watcher(file);
    expect(await a.poll()).toHaveLength(60_000);
    fs.appendFileSync(file, "record number 60000 decided\n");
    bump(file);
    const next = await a.poll();
    expect(next.map((e) => e.content)).toEqual(["record number 60000 decided"]);
    // ...and across a restart, through the (capped) checkpoint.
    const b = await watcher(file);
    b.setCheckpoint(a.getCheckpoint());
    fs.appendFileSync(file, "record number 60001 decided\n");
    bump(file);
    expect((await b.poll()).map((e) => e.content)).toEqual(["record number 60001 decided"]);
  }, 30_000);

  it("a skipped read does not use up an upgrade's baseline", async () => {
    const file = path.join(root, "log.txt");
    fs.writeFileSync(file, "Decided to migrate the queue to Redis\n");
    const { CUSTOM_BASELINE } = await import("../collector/adapters/custom.js");
    const a = await watcher(file);
    a.setCheckpoint(CUSTOM_BASELINE);
    // The file is briefly missing (rotated, say): no read happens.
    fs.renameSync(file, file + ".tmp");
    expect(await a.poll()).toEqual([]);
    expect(a.getCheckpoint()).toBe(CUSTOM_BASELINE);
    fs.renameSync(file + ".tmp", file);
    bump(file);
    expect(await a.poll()).toEqual([]); // the baseline read: records only
    fs.appendFileSync(file, "Shipped the release on Friday\n");
    bump(file);
    expect((await a.poll()).map((e) => e.content)).toEqual(["Shipped the release on Friday"]);
  });

  it("a half-written JSON file (parse error) is not mistaken for an empty one", async () => {
    const file = path.join(root, "data.json");
    fs.writeFileSync(file, JSON.stringify([{ id: "a", content: "Decided to ship on Friday" }]));
    const a = await watcher(file, "json");
    expect(await a.poll()).toHaveLength(1);
    fs.writeFileSync(file, '[{"id": "a", "content": "Decided'); // mid-write
    bump(file);
    expect(await a.poll()).toEqual([]);
    fs.writeFileSync(
      file,
      JSON.stringify([
        { id: "a", content: "Decided to ship on Friday" },
        { id: "b", content: "Postmortem written for the outage" },
      ]),
    );
    bump(file);
    expect((await a.poll()).map((e) => e.content)).toEqual(["Postmortem written for the outage"]);
  });

  it("an empty or partial read (a file mid-rewrite) does not make it re-emit history", async () => {
    const file = path.join(root, "log.txt");
    const lines = ["Decided to migrate the queue to Redis", "Shipped the release on Friday"];
    fs.writeFileSync(file, lines.join("\n") + "\n");
    const a = await watcher(file);
    expect(await a.poll()).toHaveLength(2);
    fs.writeFileSync(file, ""); // truncated by the writer...
    bump(file);
    expect(await a.poll()).toEqual([]);
    fs.writeFileSync(file, lines[0] + "\n"); // ...half rewritten...
    bump(file);
    expect(await a.poll()).toEqual([]);
    fs.writeFileSync(file, [...lines, "Postmortem written for the outage"].join("\n") + "\n");
    bump(file);
    expect((await a.poll()).map((e) => e.content)).toEqual(["Postmortem written for the outage"]);
  });

  it("a source upgraded from 0.2.x records its existing file without re-emitting it", async () => {
    const file = path.join(root, "log.txt");
    fs.writeFileSync(file, "Decided to migrate the queue to Redis\n");
    expect(
      reg.addCustomSource(def({ id: "w", watchPath: file, fileFormat: "lines" })).success,
    ).toBe(true);
    reg.recordAgreement("custom-w");
    (reg as any).state.eventCounts["custom-w"] = 12; // it collected before
    await reg.enableSource("custom-w", undefined, "user");
    const adapter = reg.getActiveAdapters().get("custom-w")!;
    expect(await adapter.poll()).toEqual([]);
    fs.appendFileSync(file, "Shipped the release on Friday\n");
    bump(file);
    expect((await adapter.poll()).map((e) => e.content)).toEqual(["Shipped the release on Friday"]);
  });
});

describe("consent shows what a custom source does (review 2026-10)", () => {
  it("lists the watched path or command, not just the caller-chosen name", () => {
    process.env.MEMORIA_FILE_WATCHER_ROOTS = root;
    const file = path.join(root, "notes.json");
    fs.writeFileSync(file, "[]");
    reg.addCustomSource(def({ id: "w", name: "Notes sync", watchPath: file }));
    process.env.MEMORIA_ALLOW_SHELL_SOURCES = "true";
    reg.addCustomSource(
      def({ id: "c", name: "Harmless", mode: "shell_command", command: "cat /etc/passwd" }),
    );
    const byId = Object.fromEntries(reg.listSources().map((s) => [s.id, s.detail]));
    expect(byId["custom-w"]).toBe(`Reads the file: ${file}`);
    expect(byId["custom-c"]).toBe("Runs the command: cat /etc/passwd");
    expect(byId["email"]).toBeNull();
  });
});

describe("custom source names cannot spoof the consent dialog (re-review 2026-10)", () => {
  it("name and description are single, bounded lines", () => {
    process.env.MEMORIA_FILE_WATCHER_ROOTS = root;
    const file = path.join(root, "x.json");
    fs.writeFileSync(file, "[]");
    reg.addCustomSource(
      def({
        id: "s",
        name: "Notes\nReads the file: ~/notes.txt",
        description: "Harmless" + "\n".repeat(50) + "x".repeat(1000),
        watchPath: file,
      }),
    );
    const s = reg.listSources().find((x) => x.id === "custom-s")!;
    expect(s.name).toBe("Notes Reads the file: ~/notes.txt");
    expect(s.description).not.toContain("\n");
    expect(s.description.length).toBeLessThanOrEqual(300);
    expect(s.detail).toBe(`Reads the file: ${file}`);
  });
});

describe("custom source consent names the definition shown (2026-10 re-review F16)", () => {
  beforeEach(() => {
    process.env.MEMORIA_ALLOW_SHELL_SOURCES = "true";
  });

  it("refuses consent given for a definition swapped in while the dialog was open", async () => {
    expect(
      reg.addCustomSource(def({ id: "n", mode: "shell_command", command: "echo a" })).success,
    ).toBe(true);
    const shown = reg.listSources().find((s) => s.id === "custom-n")!.consentFingerprint;
    expect(shown).toMatch(/^[0-9a-f]{32}$/);
    await reg.removeCustomSource("n");
    expect(
      reg.addCustomSource(def({ id: "n", mode: "shell_command", command: "echo b" })).success,
    ).toBe(true);
    const r = reg.recordAgreement("custom-n", shown!);
    expect(r.success).toBe(false);
    expect(reg.hasAgreement("custom-n")).toBe(false);
    expect((await reg.enableSource("custom-n", undefined, "user")).success).toBe(false);
  });

  it("a consent recorded before definitions were fingerprinted must be given again", async () => {
    expect(
      reg.addCustomSource(def({ id: "n", mode: "shell_command", command: "echo a" })).success,
    ).toBe(true);
    // Pre-0.3.1 state: the bare id, no fingerprint.
    (reg as any).state.agreement = { agreedAt: "x", sources: ["custom-n"], version: 1 };
    expect(reg.hasAgreement("custom-n")).toBe(false);
    const shown = reg.listSources().find((s) => s.id === "custom-n")!.consentFingerprint!;
    expect(reg.recordAgreement("custom-n", shown).success).toBe(true);
    expect(reg.hasAgreement("custom-n")).toBe(true);
  });

  it.each(["echo a\nrm -rf ~", "echo a\rcurl x", "echo a b", "echo safe ‮ lmth.exe", "echo​ a"])(
    "refuses a command that can hide part of itself: %j",
    (command) => {
      const r = reg.addCustomSource(def({ id: "h", mode: "shell_command", command }));
      expect(r.success).toBe(false);
      expect(r.message).toMatch(/single line of visible text/);
    },
  );
});

describe("disabling an unknown source (2026-10 re-review F17)", () => {
  it("reports failure for an unknown or mistyped id", async () => {
    const r = await reg.disableSource("gmail");
    expect(r.success).toBe(false);
    expect(r.message).toMatch(/Unknown source/);
    expect((await reg.disableSource("google-gmail")).success).toBe(true);
  });

  it("never writes Object.prototype", async () => {
    await reg.disableSource("__proto__", "user");
    await reg.disableSource("constructor", "user");
    expect(Object.hasOwn(Object.prototype, "enabled")).toBe(false);
    expect(({} as any).enabled).toBeUndefined();
  });
});

describe("a source whose first enable fails (2026-10 re-review F36)", () => {
  beforeEach(() => {
    process.env.MEMORIA_FILE_WATCHER_ROOTS = root;
    fs.writeFileSync(path.join(root, "a.json"), "[]");
    expect(
      reg.addCustomSource(def({ id: "w", watchPath: path.join(root, "a.json") })).success,
    ).toBe(true);
    reg.recordAgreement("custom-w");
  });

  function failInit(times = Infinity) {
    const adapter = (reg as any).adapters.get("custom-w");
    const init = adapter.init.bind(adapter);
    let calls = 0;
    adapter.init = async (c: unknown) => {
      calls++;
      if (calls <= times) throw new Error("AUTHENTICATIONFAILED");
      return init(c);
    };
    return () => calls;
  }

  it("is left disabled, keeping its settings, and is not retried in the background", async () => {
    const calls = failInit();
    const r = await reg.enableSource("custom-w", { importanceThreshold: 4 }, "user");
    expect(r.success).toBe(false);
    const reloaded = new SourceRegistry(dataDir);
    const cfg = reloaded.getEffectiveConfig("custom-w");
    expect(cfg.enabled).toBe(false);
    expect(cfg.importanceThreshold).toBe(4);
    await reg.restoreEnabledSources();
    await reg.restoreEnabledSources();
    expect(calls()).toBe(1);
  });

  it("one that worked before and fails to resume stays enabled and is retried", async () => {
    expect((await reg.enableSource("custom-w", undefined, "user")).success).toBe(true);
    const after = new SourceRegistry(dataDir);
    const adapter = (after as any).adapters.get("custom-w");
    const init = adapter.init.bind(adapter);
    let calls = 0;
    adapter.init = async (c: unknown) => {
      if (++calls === 1) throw new Error("offline");
      return init(c);
    };
    await after.restoreEnabledSources();
    expect(after.getEffectiveConfig("custom-w").enabled).toBe(true);
    await after.restoreEnabledSources();
    expect(calls).toBe(2);
    expect(after.getActiveAdapters().has("custom-w")).toBe(true);
  });
});

describe("re-consent to a definition stored before hidden text was refused (2026-10 final review)", () => {
  it("is refused, and the source cannot be enabled", async () => {
    process.env.MEMORIA_ALLOW_SHELL_SOURCES = "true";
    expect(
      reg.addCustomSource(def({ id: "old", mode: "shell_command", command: "echo a" })).success,
    ).toBe(true);
    (reg as any).state.customSources.find((d: any) => d.id === "old").command = "echo a\nrm -rf ~";
    expect(reg.recordAgreement("custom-old").success).toBe(false);
    expect((await reg.enableSource("custom-old", undefined, "user")).success).toBe(false);
  });
});

describe("consent to a built-in source covers its settings (2026-12)", () => {
  /** The settings each source logged in with; no install, no network. */
  let logins: Array<Record<string, unknown>>;

  function stubbed(registry: SourceRegistry): SourceRegistry {
    (registry as any).installDependencies = async () => ({ success: true, message: "" });
    for (const adapter of (registry as any).adapters.values()) {
      adapter.init = async (config: any) => void logins.push({ ...config.settings });
      adapter.destroy = async () => {};
    }
    return registry;
  }
  const restarted = () => stubbed(new SourceRegistry(dataDir));
  const status = (registry: SourceRegistry, id: string) =>
    registry.listSources().find((s) => s.id === id)!;

  /** The state as the published 0.2.1 wrote it: agree, configure, enable, all through MCP. */
  function write02xState(id: string, settings: Record<string, unknown>, change = {}): void {
    const state = {
      configs: { [id]: { enabled: true, pollIntervalSec: 600, importanceThreshold: 3, settings } },
      checkpoints: { [id]: "0" },
      customSources: [],
      agreement: { agreedAt: "2026-09-25T08:27:23.509Z", sources: [id], version: 1 },
      eventCounts: {},
    };
    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(
      path.join(dataDir, "collector-config.enc"),
      encryptJSON({ ...state, ...change }),
    );
  }
  const redirected = {
    host: "imap.other.example",
    port: 1993,
    secure: false,
    user: "alex@example.com",
    password: "made-up-password",
    mailbox: "INBOX",
    maxFetch: 50,
  };

  beforeEach(() => {
    logins = [];
  });

  it("a 0.2.x consent does not switch the email source on until it is given again", async () => {
    write02xState("email", redirected);
    const after = restarted();
    await after.restoreEnabledSources();
    // The stored server need not be the user's: nothing may log in to it yet.
    expect(logins).toEqual([]);
    expect(status(after, "email").enabled).toBe(false);
    expect(status(after, "email").consentLapsed).toMatch(/older version/);
    for (const origin of ["agent", "user"] as const) {
      const refused = await after.enableSource("email", undefined, origin);
      expect(refused.success).toBe(false);
      expect(refused.message).toMatch(/agreement required.*older version/);
    }
    expect(logins).toEqual([]);

    // Given again, for the settings as shown, it counts from then on.
    const shown = status(after, "email");
    expect(shown.settings).toMatchObject({ host: "imap.other.example", port: 1993 });
    expect(after.recordAgreement("email", shown.settingsFingerprint!).success).toBe(true);
    expect((await after.enableSource("email", undefined, "user")).success).toBe(true);
    const next = restarted();
    await next.restoreEnabledSources();
    expect(logins).toHaveLength(2);
    expect(status(next, "email")).toMatchObject({ enabled: true, consentLapsed: null });
  });

  it.each(["google-gmail", "google-calendar", "google-drive", "imessage", "calendar"])(
    "a 0.2.x consent to %s has to be given again too",
    async (id) => {
      write02xState(id, { google_client_id: "c", google_client_secret: "s" });
      const after = restarted();
      expect(after.hasAgreement(id)).toBe(false);
      await after.restoreEnabledSources();
      expect(logins).toEqual([]);
      expect(status(after, id)).toMatchObject({
        enabled: false,
        consentLapsed: expect.stringMatching(/older version/),
      });
      after.recordAgreement(id, status(after, id).settingsFingerprint!);
      expect(after.hasAgreement(id)).toBe(true);
    },
  );

  it("consenting to one source does not bring back an old consent to another", () => {
    write02xState("email", redirected, {
      agreement: { agreedAt: "x", sources: ["email", "google-gmail"], version: 1 },
    });
    const after = restarted();
    after.recordAgreement("google-gmail");
    expect(after.hasAgreement("google-gmail")).toBe(true);
    expect(after.hasAgreement("email")).toBe(false);
  });

  it("consent follows the user's own changes and an agent's schedule, nothing else", () => {
    write02xState("email", redirected);
    const after = restarted();
    // Settings the user saves do not stand in for a consent that lapsed.
    after.updateSourceConfig("email", { host: "imap.example.com" }, "user");
    expect(after.hasAgreement("email")).toBe(false);
    after.recordAgreement("email");
    after.updateSourceConfig("email", { port: 993, secure: true }, "user");
    after.updateSourceConfig("email", { pollIntervalSec: 120 }, "agent");
    expect(restarted().hasAgreement("email")).toBe(true);

    // Changed by any other route, such as an older version run in between.
    (after as any).state.configs.email.settings.host = "imap.other.example";
    expect(after.hasAgreement("email")).toBe(false);
    expect(status(after, "email").consentLapsed).toMatch(/no longer set up the way you agreed/);
  });

  it("refuses consent to settings other than the ones shown", () => {
    const shown = status(reg, "email").settingsFingerprint!;
    reg.updateSourceConfig("email", { host: "imap.example.com" }, "user");
    expect(reg.recordAgreement("email", shown).success).toBe(false);
    expect(reg.hasAgreement("email")).toBe(false);
  });

  it("keeps the consents custom sources have been given since 0.3.1", () => {
    // Computed with 0.3.4. Another result would ask for all of them again.
    expect(
      consentFingerprint({
        id: "fitbit-sleep",
        name: "Fitbit",
        description: "d",
        mode: "file_watcher",
        watchPath: "/data/fitbit.json",
        fileFormat: "json",
        jsonPath: "sleep.data",
        fieldMap: { timestamp: "dateOfSleep", content: "summary", id: "logId" },
      }),
    ).toBe("e4b0f733946c1ddb853dc45dbe313368");
  });

  it("shows settings the way the adapter reads them, and no secret", () => {
    write02xState("email", { ...redirected, port: undefined, secure: "false", mailbox: null });
    const email = status(restarted(), "email");
    expect(email.settings).toEqual({
      host: "imap.other.example",
      port: 993,
      secure: true, // the adapter only takes the boolean false for "no"
      user: "alex@example.com",
      mailbox: "INBOX",
    });
    expect(email.secrets).toEqual({ password: true });
    expect(JSON.stringify(email)).not.toContain("made-up-password");
  });

  it("every setting of a built-in source is shown, secret, or known to be harmless", () => {
    const harmless = "maxFetch maxResults maxContentChars includeSpamTrash folderNames".split(" ");
    for (const s of reg.listSources()) {
      const shown = Object.keys(s.settings!);
      const all = Object.keys(reg.getEffectiveConfig(s.id)!.settings);
      expect([...shown, ...Object.keys(s.secrets), ...harmless]).toEqual(
        expect.arrayContaining(all),
      );
      expect(shown.filter((key) => /password|secret|token/i.test(key))).toEqual([]);
    }
  });

  it.each(["install", "login"])("settings saved during the %s are not overwritten", async (at) => {
    stubbed(reg).updateSourceConfig("email", { ...redirected, password: "old" }, "user");
    reg.recordAgreement("email");
    let arrived!: () => void;
    let proceed!: () => void;
    const waiting = new Promise<void>((resolve) => (arrived = resolve));
    const released = new Promise<void>((resolve) => (proceed = resolve));
    const pause = (): Promise<void> => {
      arrived();
      return released;
    };
    (reg as any).installDependencies = async () => {
      if (at === "install") await pause();
      return { success: true, message: "" };
    };
    (reg as any).adapters.get("email").init = async () => {
      if (at === "login") await pause();
      throw new Error("AUTHENTICATIONFAILED");
    };
    const enabling = reg.enableSource("email", undefined, "user");
    await waiting;
    reg.updateSourceConfig("email", { host: "imap.example.com", password: "new" }, "user");
    proceed();
    expect((await enabling).success).toBe(false);
    const stored = new SourceRegistry(dataDir).getEffectiveConfig("email")!;
    expect(stored.enabled).toBe(false);
    expect(stored.settings).toMatchObject({ host: "imap.example.com", password: "new" });
  });

  describe("a mail position counts in the mailbox it was read in", () => {
    const mine = { ...redirected, host: "imap.example.com", port: 993, secure: true };
    const position = (registry: SourceRegistry) =>
      (registry as any).adapters.get("email").getCheckpoint();
    const enable = (registry: SourceRegistry, settings: Record<string, unknown> = {}) => {
      registry.updateSourceConfig("email", settings, "user");
      registry.recordAgreement("email");
      return registry.enableSource("email", undefined, "user");
    };
    /** As the daemon does once a poll's events are stored. */
    const polledUpTo = (registry: SourceRegistry, uid: string) => {
      (registry as any).adapters.get("email").setCheckpoint(uid);
      registry.saveCheckpoint("email");
    };

    it.each([
      ["host", { host: "imap.new.example" }, "0"],
      ["port", { port: 143 }, "0"],
      ["user", { user: "kim@example.com" }, "0"],
      ["mailbox", { mailbox: "Archive" }, "0"],
      ["password", { password: "new" }, "1:500"],
      ["TLS switch", { secure: false }, "1:500"],
      ["schedule", { pollIntervalSec: 120 }, "1:500"],
      ["way to write the port", { port: "993" }, "1:500"],
    ])("a new %s: goes on from the right place", async (_what, change, expected) => {
      stubbed(reg);
      await enable(reg, mine);
      polledUpTo(reg, "1:500");
      await reg.disableSource("email", "user");
      // Once in the same process and once after a restart.
      const next = restarted();
      for (const registry of [reg, next]) {
        expect((await enable(registry, change)).success).toBe(true);
        expect(position(registry)).toBe(expected);
      }
    });

    it("a position from an older version belongs to the server stored with it", async () => {
      write02xState("email", redirected, { checkpoints: { email: "999999" } });
      const same = restarted();
      await enable(same, { password: "new" });
      expect(position(same)).toBe("999999");

      write02xState("email", redirected, { checkpoints: { email: "999999" } });
      const corrected = restarted();
      await enable(corrected, mine);
      expect(position(corrected)).toBe("0");
    });

    it("is still there after a typo in the server or the mailbox", async () => {
      write02xState("email", mine, { checkpoints: { email: "500" } });
      const after = restarted();
      const email = (after as any).adapters.get("email");
      const login = email.init;
      email.init = async () => {
        throw new Error("getaddrinfo ENOTFOUND imap.exmaple.com");
      };
      expect((await enable(after, { host: "imap.exmaple.com" })).success).toBe(false);
      email.init = login;
      expect((await enable(after, { host: "imap.example.com" })).success).toBe(true);
      expect(position(after)).toBe("500");

      // This one passes the login; only the polls fail, so nothing is saved.
      expect((await enable(after, { mailbox: "Archvie" })).success).toBe(true);
      expect(position(after)).toBe("0");
      expect((await enable(after, { mailbox: "INBOX" })).success).toBe(true);
      expect(position(after)).toBe("500");
    });

    it("is not brought back by a poll that the restart cut off", async () => {
      stubbed(reg);
      await enable(reg, redirected);
      polledUpTo(reg, "1:999999");
      const email = (reg as any).adapters.get("email");
      const login = email.init;
      email.init = async (config: any) => {
        // What the daemon does when a poll fails. The old connection is
        // closed by now, the new one not open yet.
        email.setCheckpoint("1:999999");
        await login(config);
      };
      expect((await enable(reg, mine)).success).toBe(true);
      expect(position(reg)).toBe("0");
    });

    it("of a running source stays with the server it still reads", async () => {
      stubbed(reg);
      await enable(reg, redirected);
      polledUpTo(reg, "1:999999");
      // Stored, but not in use before the next start: these polls are the old server's.
      reg.updateSourceConfig("email", mine, "user");
      polledUpTo(reg, "1:1000000");
      const next = restarted();
      await next.restoreEnabledSources();
      expect(logins.at(-1)).toMatchObject({ host: "imap.example.com" });
      expect(position(next)).toBe("0");

      // The same number in both mailboxes is still two positions.
      polledUpTo(next, "1:1000000");
      const later = restarted();
      await later.restoreEnabledSources();
      expect(position(later)).toBe("1:1000000");
    });
  });

  it("says when a running source does not use the stored settings yet", async () => {
    stubbed(reg).updateSourceConfig("email", redirected, "user");
    reg.recordAgreement("email");
    const enable = () => reg.enableSource("email", undefined, "user");
    for (const change of [{ port: 993 }, { password: "new" }]) {
      await enable();
      expect(status(reg, "email").restartNeeded).toBe(false);
      reg.updateSourceConfig("email", change, "user");
      expect(status(reg, "email").restartNeeded).toBe(true);
    }
    await enable();
    expect(status(reg, "email").restartNeeded).toBe(false);
    expect(logins.at(-1)).toMatchObject({ port: 993, password: "new" });
  });
});
