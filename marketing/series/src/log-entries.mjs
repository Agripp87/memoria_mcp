// For every question that only a long daily log answers (26 of the 144): which place does that log get, and how was the log cut?
// Run it on two checkouts to compare them: node log-entries.mjs <built mcp-server folder>   (before: commit 506faf6~1, after: 506faf6 or newer)
import { testStore, WAYS } from './test-store.mjs';
const { data, store, id, done } = await testStore(process.argv[2]), answers = (g) => (Array.isArray(g.relevant) ? g.relevant : Object.keys(g.relevant));
const logs = data.corpus.filter((m) => m.type === 'daily' && m.body.length > 1600).map((m) => m.id);
for (const l of logs) console.log(`${l}: cut into ${store.db.prepare('SELECT count(*) n FROM chunks WHERE file LIKE ?').get(`%${l}.md`).n} pieces`);
const places = [];
for (const g of data.gold.filter((x) => answers(x).length && answers(x).every((r) => logs.includes(r)))) {
  const r = await store.search(g.q, 60, WAYS.vectors[0], WAYS.mix[1]), order = [...new Set(r.map((x) => id(x.file)))], place = order.findIndex((x) => answers(g).includes(x)) + 1; places.push(place); console.log(`${String(place || '-').padStart(3)}  ${g.q}`);
}
console.log(`${places.length} questions, first place ${places.filter((p) => p === 1).length} times`); done();
