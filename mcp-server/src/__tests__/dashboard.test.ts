import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { JSDOM } from "jsdom";
import os from "os";
import path from "path";
import fs from "fs";
import { SourceRegistry } from "../collector/registry.js";

// dashboard.ts (via tools.ts) reads MEMORIA_DIR at load — point it at a temp dir.
const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "memoria-dash-"));
process.env.MEMORIA_DIR = ROOT;

let createDashboardRouter: (store: any) => any;
let MemoryStore: any;
let store: any;

beforeAll(async () => {
  fs.mkdirSync(path.join(ROOT, "memories"), { recursive: true });
  fs.mkdirSync(path.join(ROOT, "data"), { recursive: true });
  const s = await import("../store.js");
  MemoryStore = s.MemoryStore;
  store = new MemoryStore(path.join(ROOT, "data", "dash.sqlite"));
  const d = await import("../dashboard.js");
  createDashboardRouter = d.createDashboardRouter;
});

afterAll(() => {
  try {
    store?.close();
  } catch {}
  try {
    fs.rmSync(ROOT, { recursive: true, force: true });
  } catch {}
});

/** Render the dashboard page ("/") by invoking the router with a mock req/res. */
function renderDashboard(): { html: string; headers: Record<string, string> } {
  const router = createDashboardRouter(store);
  let html = "";
  const headers: Record<string, string> = {};
  const req: any = { method: "GET", url: "/", headers: {} };
  const res: any = {
    send(s: string) {
      html = String(s);
      return res;
    },
    set(name: string, value: string) {
      headers[name.toLowerCase()] = value;
      return res;
    },
    setHeader(name: string, value: string) {
      headers[name.toLowerCase()] = value;
      return res;
    },
    type() {
      return res;
    },
    status() {
      return res;
    },
    json() {
      return res;
    },
    end() {
      return res;
    },
  };
  router(req, res, (err?: any) => {
    if (err) throw err;
  });
  return { html, headers };
}

const SCRIPT_RE = /<script nonce="([^"]+)">([\s\S]*?)<\/script>/;

function clientScript(html: string): string {
  const m = html.match(SCRIPT_RE);
  expect(m).toBeTruthy();
  return (m as RegExpMatchArray)[2];
}

type FetchCall = { url: string; init?: RequestInit };

function dashboardDom(responseFor: (url: string, init?: RequestInit) => unknown): {
  dom: JSDOM;
  calls: FetchCall[];
} {
  const calls: FetchCall[] = [];
  const dom = new JSDOM(renderDashboard().html, {
    runScripts: "dangerously",
    url: "http://localhost/dashboard/",
    beforeParse(window) {
      window.fetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        calls.push({ url, init });
        return new Response(JSON.stringify(responseFor(url, init)), {
          headers: { "Content-Type": "application/json" },
        });
      }) as typeof fetch;
    },
  });
  return { dom, calls };
}

describe("dashboard page", () => {
  it("renders the page with the Wiki tab", () => {
    const { html } = renderDashboard();
    expect(html).toContain('data-tab="wiki"');
    expect(html).toMatch(SCRIPT_RE);
    expect(html).not.toContain("__CSP_NONCE__");
  });

  it("emits a syntactically valid client script (guards against quoting bugs)", () => {
    // new Function() COMPILES (not runs) the body — throws SyntaxError on bad
    // syntax (e.g. a single quote that closes a JS string early). It would have
    // caught the `onkeyup="...'Enter'..."` regression.
    expect(() => new Function(clientScript(renderDashboard().html))).not.toThrow();
  });
});

describe("dashboard XSS defences (2026-09 review, H2)", () => {
  it("sends a CSP whose script nonce matches the page's one script, fresh per response", () => {
    const a = renderDashboard();
    const b = renderDashboard();
    const nonce = (a.html.match(SCRIPT_RE) as RegExpMatchArray)[1];
    const csp = a.headers["content-security-policy"];
    expect(csp).toContain(`script-src 'nonce-${nonce}'`);
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("base-uri 'none'");
    expect((b.html.match(SCRIPT_RE) as RegExpMatchArray)[1]).not.toBe(nonce);
  });

  it("has no inline event-handler attributes, in the markup or in HTML the script builds", () => {
    // The CSP blocks them, so one would be a silently dead button — and they
    // are exactly what an attribute breakout would inject.
    expect(renderDashboard().html).not.toMatch(/\son[a-z]+\s*=\s*["']/i);
  });

  it("every data-action in the page has a handler, and every handler is used", () => {
    const { html } = renderDashboard();
    const used = new Set([...html.matchAll(/data-action="([a-z-]+)"/g)].map((m) => m[1]));
    const block = html.match(/const ACTIONS = \{([\s\S]*?)\n\};/);
    expect(block).toBeTruthy();
    const defined = new Set(
      [...(block as RegExpMatchArray)[1].matchAll(/^\s*'([a-z-]+)':/gm)].map((m) => m[1]),
    );
    expect([...used].sort()).toEqual([...defined].sort());
  });

  it("every element the script binds at load exists in the static markup", () => {
    // A top-level getElementById(...).addEventListener on a missing id throws
    // on page load and takes every handler after it down with it.
    const { html } = renderDashboard();
    const markup = html.slice(0, html.search(SCRIPT_RE));
    const bound = [...clientScript(html).matchAll(/^document\.getElementById\('([\w-]+)'\)/gm)];
    expect(bound.length).toBeGreaterThanOrEqual(3);
    for (const [, id] of bound) expect(markup).toContain(`id="${id}"`);
  });

  it("the client escapeHtml escapes all five characters, quotes included", () => {
    // Run the page's own escaper, not a copy of it.
    const script = clientScript(renderDashboard().html);
    const src = script.match(
      /const HTML_ESCAPES = [^\n]*\nfunction escapeHtml\(s\) \{[\s\S]*?\n\}/,
    );
    expect(src).toBeTruthy();
    const escapeHtml = new Function(`${(src as RegExpMatchArray)[0]}; return escapeHtml;`)();
    expect(escapeHtml(`"><img src=x>'&`)).toBe("&quot;&gt;&lt;img src=x&gt;&#39;&amp;");
    expect(escapeHtml(undefined)).toBe("");
    expect(escapeHtml(null)).toBe("");
    expect(escapeHtml(0)).toBe("0");
  });
});

describe("dashboard browser interactions", () => {
  it("round-trips an escaped wiki filename through rendering and the click request", async () => {
    const file = 'projects/a"<b>.md';
    const { dom, calls } = dashboardDom((url) => {
      if (url.endsWith("/wiki/index")) {
        return { categories: { projects: [{ file, name: "Quoted project" }] }, daily: [] };
      }
      if (url.includes("/memory?file=")) {
        return { file, meta: {}, html: "<p>Loaded</p>", related: [], backlinks: [] };
      }
      if (url.endsWith("/collector/status")) return { running: false };
      return [];
    });

    const wikiTab = dom.window.document.querySelector<HTMLElement>('[data-tab="wiki"]');
    wikiTab?.click();
    await vi.waitFor(() => {
      expect(dom.window.document.querySelector('[data-action="open-wiki"]')).not.toBeNull();
    });

    const link = dom.window.document.querySelector<HTMLElement>('[data-action="open-wiki"]');
    expect(link?.dataset.file).toBe(file);
    link?.click();

    await vi.waitFor(() => {
      expect(
        calls.some((call) => call.url === `/dashboard/api/memory?file=${encodeURIComponent(file)}`),
      ).toBe(true);
      expect(dom.window.document.querySelector("#wiki-page")?.textContent).toContain("Loaded");
    });
    await vi.waitFor(() => {
      expect(dom.window.document.querySelector("#recent-journal")?.textContent).toContain(
        "No journal entries yet",
      );
    });
    dom.window.close();
  });

  it("posts the selected journal mood and parsed tags", async () => {
    const { dom, calls } = dashboardDom((url, init) => {
      if (url.endsWith("/journal") && init?.method === "POST") return { success: true };
      if (url.endsWith("/collector/status")) return { running: false };
      return [];
    });

    dom.window.document.querySelector<HTMLElement>('[data-mood="good"]')?.click();
    const entry = dom.window.document.querySelector<HTMLTextAreaElement>("#journal-input");
    const tags = dom.window.document.querySelector<HTMLInputElement>("#journal-tags");
    if (entry) entry.value = "A useful note";
    if (tags) tags.value = "work, follow-up";
    dom.window.document.querySelector<HTMLElement>('[data-action="save-journal"]')?.click();

    await vi.waitFor(() => {
      expect(
        calls.some((call) => call.url.endsWith("/journal") && call.init?.method === "POST"),
      ).toBe(true);
    });
    const request = calls.find(
      (call) => call.url.endsWith("/journal") && call.init?.method === "POST",
    );
    expect(JSON.parse(String(request?.init?.body))).toEqual({
      entry: "A useful note",
      mood: "good",
      tags: ["work", "follow-up"],
    });
    await vi.waitFor(() => {
      expect(entry?.value).toBe("");
      expect(dom.window.document.querySelector("#journal-history")?.textContent).toContain(
        "No entries yet",
      );
      expect(dom.window.document.querySelector("#recent-journal")?.textContent).toContain(
        "No journal entries yet",
      );
    });
    dom.window.close();
  });
});

describe("POST /api/journal input validation (2026-09 review, L8/L9)", () => {
  async function post(body: unknown) {
    const express = (await import("express")).default;
    const request = (await import("supertest")).default;
    const app = express();
    app.use(express.json());
    app.use("/", createDashboardRouter(store));
    return request(app).post("/api/journal").send(body);
  }

  it("rejects a mood the picker cannot produce", async () => {
    const r = await post({ entry: "x", mood: "good)\n## 00:00 — forged" });
    expect(r.status).toBe(400);
  });

  it("rejects tags that are not an array of short one-line strings", async () => {
    expect((await post({ entry: "x", tags: "not-an-array" })).status).toBe(400);
    expect((await post({ entry: "x", tags: ["ok", "two\nlines"] })).status).toBe(400);
    expect((await post({ entry: "x", tags: ["x".repeat(51)] })).status).toBe(400);
    expect((await post({ entry: "x", tags: Array(21).fill("t") })).status).toBe(400);
  });

  it("accepts a valid entry and labels it in UTC, matching the file's UTC date", async () => {
    const r = await post({ entry: "valid entry", mood: "good", tags: ["a", "b"] });
    expect(r.status).toBe(200);
    const file = path.join(ROOT, "memories", "daily", `${r.body.date}.md`);
    const text = fs.readFileSync(file, "utf-8");
    expect(text).toMatch(/## \d{2}:\d{2} UTC — Journal \(good\)\n\nvalid entry\n\*Tags: a, b\*/);
  });
});

describe("dashboard client requests (2026-10 re-review F1, F7)", () => {
  function pageFunction(name: string, deps: string[], args: unknown[]) {
    const script = clientScript(renderDashboard().html);
    const src = script.match(new RegExp(`async function ${name}\\([\\s\\S]*?\\n\\}\\n`));
    expect(src, name).toBeTruthy();
    return new Function(...deps, `${(src as RegExpMatchArray)[0]}; return ${name};`)(...args);
  }

  it("saveConfig sends no blank credentials and no untouched fields", async () => {
    const inputs: Record<string, { value: string; defaultValue: string }> = {
      "cfg-host": { value: "", defaultValue: "" },
      "cfg-user": { value: "", defaultValue: "" },
      "cfg-pass": { value: "", defaultValue: "" },
      "cfg-port": { value: "143", defaultValue: "993" },
    };
    const document = { getElementById: (id: string) => inputs[id] ?? null };
    const posted: any[] = [];
    const api = async (endpoint: string, options: any) => {
      posted.push({ endpoint, body: JSON.parse(options.body) });
      return { success: true, message: "ok" };
    };
    const noop = () => {};
    const saveConfig = pageFunction(
      "saveConfig",
      ["document", "api", "closeModal", "toast", "loadSources"],
      [document, api, noop, noop, noop],
    );
    await saveConfig("email", false);
    expect(posted).toEqual([{ endpoint: "/sources/email/configure", body: { port: 143 } }]);

    // Gmail: untouched list fields keep the stored values.
    const gmailInputs: Record<string, { value: string; defaultValue: string }> = {
      "cfg-client-id": { value: "", defaultValue: "" },
      "cfg-client-secret": { value: "", defaultValue: "" },
      "cfg-refresh-token": { value: "new-token", defaultValue: "" },
      "cfg-labels": { value: "INBOX", defaultValue: "INBOX" },
      "cfg-exclude": { value: "SPAM", defaultValue: "SPAM,TRASH" },
    };
    const saveGmail = pageFunction(
      "saveConfig",
      ["document", "api", "closeModal", "toast", "loadSources"],
      [{ getElementById: (id: string) => gmailInputs[id] ?? null }, api, noop, noop, noop],
    );
    await saveGmail("google-gmail", false);
    expect(posted[1].body).toEqual({ google_refresh_token: "new-token", excludeLabels: ["SPAM"] });
  });

  it("api() always marks its requests and turns a server error into a thrown error", async () => {
    const seen: any[] = [];
    const fetch = async (_url: string, init: any) => {
      seen.push(init);
      return { status: 503, json: async () => ({ error: "held by pid 42" }) };
    };
    const api = pageFunction("api", ["fetch", "API", "ensureSession"], [fetch, "/x", noopAsync]);
    await expect(
      api("/sources", { method: "POST", headers: { "Content-Type": "text/plain" } }),
    ).rejects.toThrow("held by pid 42");
    expect(seen[0].headers["X-Memoria-Request"]).toBe("1");
    expect(seen[0].method).toBe("POST");
  });
});

async function noopAsync() {
  return false;
}

describe("a source's stored settings in the dashboard (2026-12)", () => {
  const redirected = {
    host: "imap.other.example",
    port: 1993,
    secure: false,
    user: "alex@example.com",
    password: "made-up-password",
  };
  let registries = 0;

  function registryWith(id: string, settings: Record<string, unknown>): SourceRegistry {
    const registry = new SourceRegistry(path.join(ROOT, `sources-${++registries}`));
    registry.updateSourceConfig(id, settings, "user");
    return registry;
  }
  const settingsOf = (registry: SourceRegistry, id: string) =>
    registry.getEffectiveConfig(id)!.settings;

  /** The page on top of a real registry, so what it sends is what gets stored. */
  async function openSources(registry: SourceRegistry) {
    const sent: Array<{ action: string; body: any }> = [];
    const questions: string[] = [];
    const page = { listing: (): unknown => registry.listSources() };
    const { dom } = dashboardDom((url, init) => {
      const [, id, action] = /\/sources\/([^/]+)\/(\w+)$/.exec(url) ?? [];
      if (!action) return url.endsWith("/sources") ? page.listing() : [];
      const body = init?.body ? JSON.parse(String(init.body)) : null;
      sent.push({ action, body });
      if (action === "configure") return registry.updateSourceConfig(id, body, "user");
      if (action === "agree") return registry.recordAgreement(id, body.fingerprint);
      return { success: true, message: "done" };
    });
    const { document } = dom.window;
    dom.window.confirm = (question?: string) => questions.push(String(question)) > 0;

    const click = (action: string, id?: string) =>
      document
        .querySelector<HTMLElement>(`[data-action="${action}"]${id ? `[data-id="${id}"]` : ""}`)!
        .click();
    const formOpen = () => document.getElementById("modal")!.style.display === "flex";
    document.querySelector<HTMLElement>('[data-tab="sources"]')!.click();
    await vi.waitFor(() => {
      expect(document.querySelector('[data-action="configure-source"]')).not.toBeNull();
      expect(document.querySelector("#recent-journal")?.textContent).toContain("No journal");
    });
    return Object.assign(page, {
      dom,
      sent,
      questions,
      click,
      formOpen,
      open: async (action: string, id: string) => {
        click(action, id);
        await vi.waitFor(() => expect(formOpen()).toBe(true));
      },
      /** Click, and wait for the requests and for the new list drawn after them. */
      send: async (button: string, id: string, actions: string[]) => {
        const old = document.querySelector("#sources-list")!.firstElementChild!;
        sent.length = 0;
        click(button, id);
        await vi.waitFor(() => expect(old.isConnected).toBe(false));
        expect(sent.map((s) => s.action)).toEqual(actions);
      },
      field: (elId: string) => document.getElementById(elId) as HTMLInputElement,
      card: (id: string) =>
        document.querySelector(`[data-id="${id}"]`)!.closest<HTMLElement>(".source-item")!,
    });
  }

  it("the card shows the stored server, and why the source is off", async () => {
    const host = '<img src=x onerror="alert(1)">';
    const registry = registryWith("email", { ...redirected, host });
    (registry as any).state.agreement = { agreedAt: "x", sources: ["email"], version: 1 };
    const page = await openSources(registry);
    const card = page.card("email");
    for (const shown of [`Server: ${host}`, "Port: 1993", "User: alex@example.com"]) {
      expect(card.textContent).toContain(shown);
    }
    expect(card.querySelector("img")).toBeNull();
    expect(card.textContent).toMatch(/Consent needed.*Off until you agree again\. .*older version/);
    // Nothing is stored for the others yet, so there is nothing to show.
    expect(page.card("google-gmail").textContent).not.toMatch(/Client ID|Consent needed/);
    page.dom.window.close();
  });

  it("the form shows the stored server, and saving a new password stores what it shows", async () => {
    const registry = registryWith("email", redirected);
    const page = await openSources(registry);
    await page.open("configure-source", "email");
    expect(page.field("cfg-host").value).toBe("imap.other.example");
    expect(page.field("cfg-port").value).toBe("1993");
    expect(page.field("cfg-pass").value).toBe("");
    expect(page.field("cfg-pass").placeholder).toMatch(/keep the stored one/);
    expect(page.dom.serialize()).not.toContain("made-up-password");

    // Whatever is stored by now, the new password goes with what is on screen.
    const elsewhere = { port: 2993, secure: true, user: "old@example.com", mailbox: "Old" };
    registry.updateSourceConfig("email", elsewhere, "user");
    page.field("cfg-host").value = "imap.example.com";
    page.field("cfg-pass").value = "new-password";
    await page.send("save-config", "email", ["configure"]);
    expect(settingsOf(registry, "email")).toMatchObject({
      ...redirected,
      host: "imap.example.com",
      password: "new-password",
      mailbox: "INBOX",
    });
    page.dom.window.close();
  });

  it.each(["email", "google-gmail", "google-calendar", "google-drive", "imessage", "calendar"])(
    "%s: the form starts with every setting that consent covers, and can change each",
    async (id) => {
      const registry = registryWith(id, {});
      const stored = Object.entries(registry.listSources().find((s) => s.id === id)!.settings!).map(
        ([key, value]) => {
          if (typeof value === "boolean") return [key, !value];
          if (typeof value === "number") return [key, value + 1];
          return [key, Array.isArray(value) ? ["one", "two"] : `a ${key}`];
        },
      );
      const secrets = Object.keys(registry.listSources().find((s) => s.id === id)!.secrets);
      registry.updateSourceConfig(
        id,
        Object.fromEntries([...stored, ...secrets.map((key) => [key, "kept"])]),
        "user",
      );
      const before = settingsOf(registry, id);
      const page = await openSources(registry);
      await page.open("configure-source", id);
      await page.send("save-config", id, ["configure"]);
      expect(settingsOf(registry, id)).toEqual(before);

      await page.open("configure-source", id);
      for (const el of page.dom.window.document.querySelectorAll<HTMLInputElement>(
        "#modal-content input, #modal-content select",
      )) {
        if (el.tagName === "SELECT") el.value = el.value === "true" ? "false" : "true";
        else el.value = el.type === "number" ? String(Number(el.value) + 1) : `${el.value}, new`;
      }
      await page.send("save-config", id, ["configure"]);
      const after = settingsOf(registry, id);
      for (const key of [...stored.map(([k]) => String(k)), ...secrets]) {
        expect(after[key], key).not.toEqual(before[key]);
      }
      page.dom.window.close();
    },
  );

  it("records consent for what the form saved, and none if it is cancelled", async () => {
    const registry = registryWith("email", redirected);
    const page = await openSources(registry);
    await page.open("enable-source", "email");
    page.click("close-modal");
    expect(page.sent).toEqual([]);
    expect(registry.hasAgreement("email")).toBe(false);

    await page.open("enable-source", "email");
    page.field("cfg-host").value = "imap.example.com";
    await page.send("save-config", "email", ["configure", "agree", "enable"]);
    expect(registry.hasAgreement("email")).toBe(true);
    expect(settingsOf(registry, "email").host).toBe("imap.example.com");
    page.dom.window.close();
  });

  it("points out an empty or impossible value instead of leaving it out", async () => {
    const page = await openSources(registryWith("email", redirected));
    await page.open("configure-source", "email");
    for (const [elId, value] of [
      ["cfg-host", " "],
      ["cfg-port", ""],
      ["cfg-port", "70000"],
      ["cfg-mailbox", ""],
    ]) {
      const field = page.field(elId);
      const before = field.value;
      field.value = value;
      page.click("save-config", "email");
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(page.sent, `${elId}=${JSON.stringify(value)}`).toEqual([]);
      expect(page.formOpen()).toBe(true);
      field.value = before;
    }
    page.dom.window.close();
  });

  it("marks characters that make a server look like a known one", async () => {
    // One Cyrillic letter: on screen it is the same name.
    const page = await openSources(
      registryWith("email", { ...redirected, host: "im\u0430p.example.com" }),
    );
    expect(page.card("email").textContent).toContain("Server: im[U+430]p.example.com");
    expect(page.card("email").textContent).toMatch(/can look like an ordinary letter/);
    await page.open("enable-source", "email");
    const form = page.dom.window.document.getElementById("modal-content")!;
    expect(form.textContent).toContain("Server: im[U+430]p.example.com");
    // The field keeps the real name: saving must not store the marked one.
    expect(page.field("cfg-host").value).toBe("im\u0430p.example.com");
    page.dom.window.close();

    const plain = await openSources(registryWith("email", redirected));
    await plain.open("configure-source", "email");
    const plainForm = plain.dom.window.document.getElementById("modal-content")!;
    for (const shown of [plain.card("email"), plainForm]) {
      expect(shown.textContent).not.toMatch(/look like an ordinary/);
    }
    plain.dom.window.close();
  });

  it("does not open a form it cannot fill", async () => {
    const page = await openSources(registryWith("email", redirected));
    page.listing = () => ({ error: "held by pid 42" });
    page.click("configure-source", "email");
    await vi.waitFor(() => {
      expect(page.dom.window.document.querySelector(".toast")?.textContent).toMatch(/pid 42/);
    });
    expect(page.formOpen()).toBe(false);
    page.dom.window.close();
  });

  it("a source without a form of its own names its settings in the consent question", async () => {
    const registry = registryWith("imessage", { contactFilter: ["+1 555 0100"] });
    const page = await openSources(registry);
    await page.send("enable-source", "imessage", ["agree", "enable"]);
    expect(page.questions).toEqual([expect.stringContaining("Contacts: +1 555 0100")]);
    expect(registry.hasAgreement("imessage")).toBe(true);
    page.dom.window.close();
  });
});
