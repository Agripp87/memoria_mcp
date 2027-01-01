// The score of every question of Memoria's own test (mcp-server/eval) in ten settings. intervals.mjs reads what it writes.
// node results.mjs <built mcp-server folder> <the same, built from commit 26c46b2> > results.json      (the second one gives the two "old pieces" columns)
import { testStore } from './test-store.mjs';
const SETTINGS = { // weights for recency, importance and relevance, and the share of vectors in the relevance
  default: [0.1, 0.1, 0.8, 0.7], keywords: [0, 0, 1, 0], vectors: [0, 0, 1, 1], 'both off': [0, 0, 1, 0.7], 'importance only': [0, 0.1, 0.9, 0.7], 'old weights': [0.2, 0.3, 0.5, 0.7],
  'default at 80% vectors': [0.1, 0.1, 0.8, 0.8], 'default at 100% vectors': [0.1, 0.1, 0.8, 1] };
const round = (x) => +x.toFixed(4), dcg = (hits) => hits.reduce((sum, hit, i) => sum + (hit ? 1 : 0) / Math.log2(i + 2), 0);
async function run(server, settings) { // nDCG at 10, as in eval/run.mjs: every file counts once, at its best place
  const { data, store, id, done } = await testStore(server), logs = new Set(data.corpus.filter((m) => m.type === 'daily' && m.body.length > 1600).map((m) => m.id)), questions = new Map(), without = [];
  for (const g of data.gold) for (const name of settings) {
    const [recency, importance, relevance, mix] = SETTINGS[name], found = await store.search(g.q, 20, { recency, importance, relevance }, mix), order = [...new Set(found.map((r) => id(r.file)))], first = name === 'default';
    if (g.kind === 'unanswerable') { if (first) without.push(round(found[0]?.score ?? 0)); continue; }
    const row = questions.get(g.q) ?? { q: g.q, kind: g.kind, log: g.relevant.every((r) => logs.has(r)) }; questions.set(g.q, row);
    row[name] = round(dcg(order.slice(0, 10).map((x) => g.relevant.includes(x))) / dcg(Array(Math.min(g.relevant.length, 10)).fill(true)));
    if (first) Object.assign(row, { top: [g.relevant.includes(order[0]), round(found[0]?.score ?? 0)] });
  }
  done(); return { questions, without };
}
const [now, before] = process.argv.slice(2), today = await run(now, Object.keys(SETTINGS)), old = before && await run(before, ['default', 'both off']);
const about = `The score (nDCG@10, 0 to 1) of every question of mcp-server/eval in ten settings, written by results.mjs on ${new Date().toISOString().slice(0, 10)}. "old pieces": commit 26c46b2, before daily logs were cut by entry. "top score": what the first result scores with the default settings.`;
const questions = [...today.questions.values()].map(({ top: [first, score], ...row }) => { const o = old?.questions.get(row.q); return { ...row, ...(o && { 'default, old pieces': o.default, 'both off, old pieces': o['both off'] }), 'first place': first, 'top score': score }; });
console.log(`{ "about": ${JSON.stringify(about)},\n  "top scores without an answer": ${JSON.stringify(today.without)},\n  "questions": [\n${questions.map((q) => '    ' + JSON.stringify(q)).join(',\n')}\n] }`);
