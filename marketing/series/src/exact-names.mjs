// How vectors, keywords and the mix handle a ticket number, how often each puts the right note first for exact names and numbers,
// and where the answer to the "rewound" question lands.   node exact-names.mjs <built mcp-server folder>
import { testStore, WAYS } from './test-store.mjs';
const { data, store, id, done } = await testStore(process.argv[2]), title = (f) => data.corpus.find((m) => m.id === id(f)).title, files = (r) => [...new Set(r.map((x) => x.file))];
for (const g of data.gold.filter((x) => /INC-2291/.test(x.q))) {
  console.log(`question: ${g.q}   [${g.kind}] answer: ${g.relevant}`);
  for (const [name, way] of Object.entries(WAYS)) { console.log(`  ${{ vectors: 'vectors alone', keywords: 'keywords alone', mix: 'the mix (default)' }[name]}`); files(await store.search(g.q, 20, ...way)).slice(0, 3).forEach((f, i) => console.log(`    ${i + 1}. ${title(f)}`)); }
}
const exact = data.gold.filter((g) => g.kind === 'exact-term'), first = {};
for (const [name, way] of Object.entries(WAYS)) { let n = 0; for (const g of exact) if (g.relevant.includes(id((await store.search(g.q, 20, ...way))[0].file))) n++; first[name] = `${n} of ${exact.length}`; }
console.log('right note first, exact names and numbers:', JSON.stringify(first));
const g = data.gold.find((x) => /rewound/.test(x.q)), order = files(await store.search(g.q, 60, ...WAYS.mix)).map(id), doc = data.corpus.find((m) => m.id === g.relevant[0]);
console.log('rewound:', g.relevant, 'rank', order.indexOf(g.relevant[0]) + 1, '| top:', order.slice(0, 3)); console.log(doc.title, '::', doc.body); done();
