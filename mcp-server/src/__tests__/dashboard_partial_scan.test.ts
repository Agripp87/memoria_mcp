import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { JSDOM } from "jsdom";
import express from "express";
import request from "supertest";
import os from "os";
import path from "path";
import fs from "fs";

// Above MEMORIA_VECTOR_SCAN_CAP chunks the vector scan samples the store.
// memory_search says so in its result. Both dashboard searches received the
// same counts and dropped them, so a sampled search looked like a complete
// one (2026-12).
//
// The store, the route and the page script here are the real ones, because
// the counts have to survive all three. Only the network is replaced.

// The cap is read when store.js loads, so it is set before the import.
const CAP = 4;
process.env.MEMORIA_VECTOR_SCAN_CAP = String(CAP);
const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "memoria-dash-scan-"));
process.env.MEMORIA_DIR = ROOT;

type Store = InstanceType<typeof import("../store.js").MemoryStore>;

let MemoryStore: typeof import("../store.js").MemoryStore;
let chunkMarkdown: typeof import("../chunker.js").chunkMarkdown;
let createDashboardRouter: typeof import("../dashboard.js").createDashboardRouter;
const stores: Store[] = [];

beforeAll(async () => {
  ({ MemoryStore } = await import("../store.js"));
  ({ chunkMarkdown } = await import("../chunker.js"));
  ({ createDashboardRouter } = await import("../dashboard.js"));
});

afterAll(() => {
  for (const store of stores) store.close();
  try {
    fs.rmSync(ROOT, { recursive: true, force: true });
  } catch {
    // Windows can still hold a file open here, as in the other suites.
  }
});

/** A store holding `count` notes of one chunk each. */
async function storeWith(count: number): Promise<Store> {
  const store = new MemoryStore(path.join(ROOT, `store-${stores.length}.sqlite`));
  stores.push(store);
  for (let i = 0; i < count; i++) {
    const content = `---\nname: Note ${i}\nimportance: 5\n---\n\nDistinct topic ${i}: fact about subject-${i}.`;
    await store.indexChunks(chunkMarkdown(content, `notes/n${i}.md`), 5, content);
  }
  return store;
}

/** The dashboard over `store`, run as a browser runs it. */
async function openDashboard(store: Store): Promise<JSDOM> {
  const app = express().use("/dashboard", createDashboardRouter(store));
  const page = await request(app).get("/dashboard/");
  return new JSDOM(page.text, {
    runScripts: "dangerously",
    url: "http://localhost/dashboard/",
    beforeParse(window) {
      window.fetch = (async (input: string | URL | Request) => {
        const url = String(input);
        // The other calls the page makes at load are not what is tested, and
        // the real collector route would start a collector.
        const body = url.startsWith("/dashboard/api/search")
          ? (await request(app).get(url)).body
          : [];
        return new Response(JSON.stringify(body), {
          headers: { "Content-Type": "application/json" },
        });
      }) as typeof fetch;
    },
  });
}

/** Search from one of the two boxes and return the text of its result list. */
async function searchFrom(dom: JSDOM, box: string, list: string): Promise<string> {
  const { document, KeyboardEvent } = dom.window;
  const input = document.querySelector<HTMLInputElement>(box) as HTMLInputElement;
  input.value = "subject";
  input.dispatchEvent(new KeyboardEvent("keyup", { key: "Enter" }));
  const text = () => document.querySelector(list)?.textContent ?? "";
  // A real search over a real request: more room than the default second.
  await vi.waitFor(() => expect(text()).toContain("notes/n"), { timeout: 5000 });
  return text();
}

const VIEWS = [
  ["Memories", "#search-input", "#memories-list"],
  ["Wiki", "#wiki-search", "#wiki-index-list"],
];

describe.each(VIEWS)("dashboard %s search", (_view, box, list) => {
  it("says how many chunks were scanned, above the results, when it was not all of them", async () => {
    const dom = await openDashboard(await storeWith(CAP + 5));
    const text = await searchFrom(dom, box, list);
    const note = `Semantic search scanned ${CAP} of ${CAP + 5} chunks. Keyword matching covered all of them.`;
    expect(text).toContain(note);
    expect(text.indexOf(note)).toBeLessThan(text.indexOf("notes/n"));
    dom.window.close();
  });

  it("says none were scanned when another provider's server rebuilt the index", async () => {
    const store = await storeWith(CAP);
    (store as any).db
      .prepare("UPDATE store_meta SET value = 'openai' WHERE key = 'embedding_provider'")
      .run();
    const dom = await openDashboard(store);
    expect(await searchFrom(dom, box, list)).toContain(
      `Semantic search scanned 0 of ${CAP} chunks. Keyword matching covered all of them.`,
    );
    dom.window.close();
  });

  it("says nothing when every chunk was scanned", async () => {
    const dom = await openDashboard(await storeWith(CAP));
    expect(await searchFrom(dom, box, list)).not.toMatch(/scanned|chunks/);
    dom.window.close();
  });
});
