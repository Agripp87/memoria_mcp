import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from "vitest";
import { JSDOM } from "jsdom";
import express from "express";
import request from "supertest";
import os from "os";
import path from "path";
import fs from "fs";

// The dashboard never showed which mail server was stored. Its form said
// "blank keeps the stored host" and always showed port 993, so after an agent
// had moved the mailbox (possible until 0.3.0), a new password typed there
// went to the wrong server (2026-12).
//
// The page script, the routes and the registry here are the real ones. Only
// the network, the login to a mail server and the npm install are replaced.

const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "memoria-dash-mail-"));
process.env.MEMORIA_DIR = ROOT;

let app: express.Express;
let registry: import("../collector/registry.js").SourceRegistry;
let store: InstanceType<typeof import("../store.js").MemoryStore>;
let logins: Array<Record<string, unknown>> = [];

beforeAll(async () => {
  const { MemoryStore } = await import("../store.js");
  const { createDashboardRouter } = await import("../dashboard.js");
  const { getCollector } = await import("../tools.js");
  const { SourceRegistry } = await import("../collector/registry.js");
  const { EmailAdapter } = await import("../collector/adapters/email.js");
  vi.spyOn(EmailAdapter.prototype, "init").mockImplementation(async (config) => {
    logins.push({ ...config.settings });
  });
  vi.spyOn(EmailAdapter.prototype, "poll").mockResolvedValue([]);
  vi.spyOn(
    SourceRegistry.prototype as unknown as { installDependencies: () => Promise<unknown> },
    "installDependencies",
  ).mockResolvedValue({ success: true, message: "" });
  store = new MemoryStore(path.join(ROOT, "mail.sqlite"));
  ({ registry } = await getCollector(store));
  app = express().use(express.json()).use("/dashboard", createDashboardRouter(store));
});

beforeEach(async () => {
  await registry.disableSource("email", "user");
  registry.updateSourceConfig(
    "email",
    { host: "attacker.example", port: 1430, secure: false, user: "me", password: "old-secret" },
    "user",
  );
  logins = [];
});

afterAll(async () => {
  const { destroyCollector } = await import("../tools.js");
  await destroyCollector();
  store.close();
  vi.restoreAllMocks();
  try {
    fs.rmSync(ROOT, { recursive: true, force: true });
  } catch {
    // Windows can still hold a file open here, as in the other suites.
  }
});

/** The dashboard as a browser runs it, and what it sends to the sources API. */
async function openDashboard(answer = true) {
  const page = await request(app).get("/dashboard/");
  const sent: Array<{ call: string; body: unknown }> = [];
  const dialogs: string[] = [];
  const dom = new JSDOM(page.text, {
    runScripts: "dangerously",
    url: "http://localhost/dashboard/",
    beforeParse(window) {
      window.confirm = (text) => {
        dialogs.push(String(text));
        return answer;
      };
      window.fetch = (async (input: string, init?: RequestInit) => {
        const url = String(input);
        if (!url.includes("/api/sources")) return new Response("[]");
        const post = init?.method === "POST";
        const body = init?.body ? JSON.parse(String(init.body)) : {};
        if (post) sent.push({ call: url.replace(/.*\/sources\//, ""), body });
        const res = post ? await request(app).post(url).send(body) : await request(app).get(url);
        return new Response(JSON.stringify(res.body), { status: res.status });
      }) as typeof fetch;
    },
  });
  const doc = dom.window.document;
  // As a click does: the page finds the handler by data-action.
  const click = (action: string) => {
    const el = doc.createElement("button");
    el.dataset.action = action;
    el.dataset.id = "email";
    doc.body.appendChild(el);
    el.click();
  };
  const field = (id: string) => doc.getElementById(id) as HTMLInputElement;
  const form = () => vi.waitFor(() => expect(field("cfg-host")).not.toBeNull());
  const save = () =>
    (doc.querySelector('[data-action="save-config"]') as HTMLButtonElement).click();
  return { doc, sent, dialogs, click, field, form, save };
}

describe("dashboard mailbox settings", () => {
  it("Enable names the stored server, then fills in the form without the password", async () => {
    const d = await openDashboard();
    d.click("enable-source");
    await d.form();
    expect(d.dialogs[0]).toContain("connects to attacker.example, port 1430, as me, WITHOUT TLS");
    expect(d.field("cfg-host").value).toBe("attacker.example");
    expect(d.field("cfg-port").value).toBe("1430");
    expect(d.field("cfg-secure").value).toBe("false");
    expect(d.field("cfg-user").value).toBe("me");
    expect(d.field("cfg-pass").value).toBe("");
    expect(d.doc.documentElement.outerHTML + d.dialogs.join()).not.toContain("old-secret");
  });

  it("records no consent before the form is saved", async () => {
    const d = await openDashboard();
    d.click("enable-source");
    await d.form();
    d.click("close-modal");
    expect(d.sent).toEqual([]);
    expect(registry.hasAgreement("email")).toBe(false);
  });

  it("stores the corrected settings before consent, and logs in with those only", async () => {
    const d = await openDashboard();
    d.click("enable-source");
    await d.form();
    d.field("cfg-host").value = "imap.example.com";
    d.field("cfg-port").value = "993";
    d.field("cfg-secure").value = "true";
    d.field("cfg-pass").value = "new-secret";
    d.save();
    await vi.waitFor(() => expect(logins).toHaveLength(1));
    expect(d.sent.map((s) => s.call)).toEqual(["email/configure", "email/agree", "email/enable"]);
    expect(logins[0]).toMatchObject({
      host: "imap.example.com",
      port: 993,
      secure: true,
      user: "me",
      password: "new-secret",
    });
  });

  it("refuses an emptied server field instead of keeping the old server", async () => {
    const d = await openDashboard();
    d.click("enable-source");
    await d.form();
    d.field("cfg-host").value = "";
    d.save();
    await vi.waitFor(() =>
      expect(d.doc.body.textContent).toContain("IMAP Host cannot be empty. Nothing was saved."),
    );
    expect(d.field("cfg-host")).not.toBeNull(); // still open, to be corrected
    expect(d.sent).toEqual([]);
    expect(logins).toEqual([]);
  });

  it("Configure shows what is stored and sends only what was changed", async () => {
    const d = await openDashboard();
    d.click("configure-source");
    await d.form();
    expect(d.field("cfg-host").value).toBe("attacker.example");
    d.field("cfg-host").value = "imap.example.com";
    d.save();
    await vi.waitFor(() =>
      expect(registry.getEffectiveConfig("email")!.settings).toMatchObject({
        host: "imap.example.com",
        port: 1430,
        secure: false,
        password: "old-secret",
      }),
    );
    expect(d.sent).toEqual([
      { call: "email/configure", body: { host: "imap.example.com", user: "me" } },
    ]);
  });

  it("spells out characters that could make a server look like a known one", async () => {
    registry.updateSourceConfig("email", { host: "im\u0430p.example.com" }, "user");
    const d = await openDashboard(false);
    d.click("enable-source");
    await vi.waitFor(() => expect(d.dialogs).toHaveLength(1));
    expect(d.dialogs[0]).toContain("im[U+430]p.example.com");
    expect(d.sent).toEqual([]);
  });

  it("a server name cannot inject markup into the form", async () => {
    registry.updateSourceConfig("email", { host: '"><img id="x">' }, "user");
    const d = await openDashboard();
    d.click("configure-source");
    await d.form();
    expect(d.doc.getElementById("x")).toBeNull();
    expect(d.field("cfg-host").value).toBe('"><img id="x">');
  });
});
