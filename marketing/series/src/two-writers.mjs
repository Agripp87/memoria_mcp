// Two servers on one folder, both writing at once: does every note arrive, does search find it, and what if both change the same note?
//   node two-writers.mjs <the server's dist/index.js> <store> [notes per server]
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import readline from 'node:readline';
const [server, store, each = '20'] = process.argv.slice(2), N = +each;
function open(name) {
  const p = spawn('node', [server], { env: { ...process.env, MEMORIA_DIR: store }, stdio: ['pipe', 'pipe', 'pipe'] }), wait = new Map(); let id = 0, log = '';
  p.stderr.on('data', (d) => (log += d));
  readline.createInterface({ input: p.stdout }).on('line', (l) => { let m; try { m = JSON.parse(l); } catch { return; } wait.get(m.id)?.(m.result ?? m.error); wait.delete(m.id); });
  const ask = (method, params) => new Promise((done) => { wait.set(++id, done); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); });
  const call = async (tool, args) => (await ask('tools/call', { name: tool, arguments: args })).content?.[0]?.text ?? 'no answer';
  return { name, ask, call, log: () => log, stop: () => p.stdin.end(), ready: () => new Promise((r) => { const t = setInterval(() => /indexed \d+ memory files/.test(log) && (clearInterval(t), r()), 50); }) };
}
const a = open('first'); await a.ask('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'a', version: '0' } }); await a.ready();
const b = open('second'); await b.ask('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'b', version: '0' } }); await b.ready();
console.log(`second server: ${b.log().split('\n').find((l) => /holds this store/.test(l))?.replace(/.*\); /, '') ?? 'did not notice the first'}`);
// Notes about different things: Memoria asks back when a new note is nearly the same as an old one.
const FACTS = `The espresso machine is descaled on the first Monday of the month|Invoices are numbered from one again every January|Log files of the API are kept for 30 days|The spare office key is with the bakery downstairs|Feature flags older than three months get deleted|Photos for the website must be wider than 2000 pixels|The accountant wants receipts as PDF, not as photos|Release notes are written before the release, not after|The meeting room projector needs the long HDMI cable|Customers in Norway pay in kroner|The backup drive is encrypted, and Lena knows the phrase|Error messages never show an internal ID|The summer party is on the last Friday in June|Test data for payments uses the card ending in 4242|The plant on the third floor gets water on Thursdays|Password resets expire after 20 minutes|The night train to Vienna leaves from platform nine|Support answers within one working day|The printer on the left only prints in black|Search results show ten entries per page|The garden tap is turned off in November|Interns get their laptop on the first morning|The map tiles come from a server in Zurich|Birthday cards are signed by the whole team|Emails to customers go out before noon|The lift is inspected every March|The old login page goes away with version five|Coffee beans are ordered in batches of six kilos|A pull request needs one review, not two|The studio lease ends in the autumn of 2028|Temperatures are stored in kelvin|The podcast microphone sits in the grey case|Phone numbers are saved with the country code|The snow shovel is behind the bicycle shed|Uploads larger than 50 megabytes are refused|The choir rehearses in the canteen on Tuesdays|Unused accounts are closed after two years|The museum tickets are booked under Okafor|Colours come from the design tokens file|The fire drill takes place in the second week of May`.split('|');
if (2 * N > FACTS.length) throw new Error(`at most ${FACTS.length / 2} notes per server`);
const fact = (s, n) => FACTS[2 * n + (s === 'second' ? 1 : 0)];
const note = (s, n) => ({ file: `patterns/${s}-${n}.md`, content: `---\nname: ${fact(s, n).split(' ').slice(0, 4).join(' ')}\ndescription: ${fact(s, n)}\ntype: pattern\n---\n\n${fact(s, n)}.` });
const t0 = Date.now(), said = await Promise.all(Array.from({ length: N }, (_, n) => [a, b].map((s) => s.call('memory_write', note(s.name, n)))).flat()), ms = Date.now() - t0;
const files = fs.readdirSync(path.join(store, 'memories/patterns')).filter((f) => /^(first|second)-\d+\.md$/.test(f)).length;
let found = 0; for (const s of ['first', 'second']) for (let n = 0; n < N; n++) { const r = await (s === 'first' ? b : a).call('memory_search', { query: fact(s, n) }); if (r.includes(`patterns/${s}-${n}.md`)) found++; }
console.log(`${2 * N} notes sent at once, ${N} to each server: ${said.filter((t) => /^Written/.test(t)).length} confirmed in ${ms} ms, ${files} files, ${found} found through the other server`);
for (const t of said.filter((x) => !/^Written/.test(x)).slice(0, 3)) console.log('  ' + t.slice(0, 200));
// The other case: both change one and the same note at the same moment.
const file = 'decisions/standup.md', version = (who, n) => ({ file, content: `---\nname: Daily standup\ndescription: When the team meets\ntype: decision\n---\n\nThe standup is at ${who === 'first' ? 9 : 10}:${10 + n}.` }), ROUNDS = 8; let both = 0, one = 0;
for (let n = 0; n < ROUNDS; n++) {
  const answers = await Promise.all([a, b].map((s) => s.call('memory_write', version(s.name, n)))), disk = fs.readFileSync(path.join(store, 'memories', file), 'utf8');
  if (answers.every((t) => /^Written/.test(t))) both++; if (['first', 'second'].filter((w) => disk.includes(version(w, n).content.split('\n').pop())).length === 1) one++;
}
console.log(`the same note changed by both at once, ${ROUNDS} times: both answered "Written" ${both} times, only one of the two versions was left ${one} times`);
a.stop(); b.stop();
