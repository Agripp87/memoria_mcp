// Loads the documents of Memoria's own test (mcp-server/eval) into a fresh store, the way the server would index them.
// Used by exact-names.mjs and log-entries.mjs. <server> is a built checkout of mcp-server.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
export async function testStore(server) {
  const from = (f) => import(pathToFileURL(path.resolve(server, f)).href), { loadDataset } = await from('eval/dataset.mjs'), data = loadDataset('full');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'test-store-')); process.env.MEMORIA_DIR = root;
  const file = (m) => path.join(root, 'memories', m.type, m.id + '.md'), day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  for (const m of data.corpus) { fs.mkdirSync(path.dirname(file(m)), { recursive: true }); fs.writeFileSync(file(m), `---\nname: ${m.id}\ndescription: ${m.title}\ntype: ${m.type}\nimportance: ${Math.round(m.importance * 10)}\nupdated: ${day(m.day)}\n---\n\n# ${m.title}\n\n${m.body}\n`); }
  const tools = await from('dist/tools.js'), { MemoryStore } = await from('dist/store.js'), store = new MemoryStore(path.join(root, 'data', 'test.sqlite'));
  for (const m of data.corpus) await tools.reindexFile(store, file(m));
  return { data, store, id: (f) => path.basename(f, '.md'), done: () => fs.rmSync(root, { recursive: true, force: true }) };
}
// The three ways of searching that the series compares: weights for recency, importance and relevance, and the share of vectors.
export const WAYS = { vectors: [{ recency: 0, importance: 0, relevance: 1 }, 1], keywords: [{ recency: 0, importance: 0, relevance: 1 }, 0], mix: [{ recency: 0.1, importance: 0.1, relevance: 0.8 }, 0.7] };
