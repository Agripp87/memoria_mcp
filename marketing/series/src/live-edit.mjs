// Edits and then deletes a note by hand while the server runs, and measures how long search takes to notice (episode 2).
// node live-edit.mjs <demo store>     It changes the store, so use a new demo store. SERVER=<index.js> uses a build of your own.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import readline from 'node:readline';
const dir = path.resolve(process.argv[2] ?? ''), note = path.join(dir, 'memories/decisions/postgres-over-mongo.md');
if (!fs.existsSync(note)) { console.error('not a demo store: ' + dir); process.exit(1); }
const [cmd, ...args] = process.env.SERVER ? [process.execPath, process.env.SERVER] : ['npx', '-y', '@agrippa87/memoria-mcp'];
const server = spawn(cmd, args, { env: { ...process.env, MEMORIA_DIR: dir }, stdio: ['pipe', 'pipe', 'pipe'] });
let id = 0; const waiting = new Map(), say = (m) => server.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n');
readline.createInterface({ input: server.stdout }).on('line', (l) => { const m = JSON.parse(l); waiting.get(m.id)?.(m); });
const ask = (method, params) => new Promise((r) => { waiting.set(++id, r); say({ id, method, params }); });
const ready = new Promise((r) => { let log = ''; server.stderr.on('data', (d) => { log += d; if (/indexed \d+ memory/.test(log)) r(); }); });
await ask('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'live-edit', version: '0' } }); say({ method: 'notifications/initialized' }); await ready;
const search = async (query) => (await ask('tools/call', { name: 'memory_search', arguments: { query } })).result.content[0].text;
const until = async (query, ok) => { const t0 = Date.now(); while (!ok(await search(query))) { if (Date.now() - t0 > 15000) return 'more than 15'; await new Promise((r) => setTimeout(r, 100)); } return ((Date.now() - t0) / 1000).toFixed(1); };
const query = 'how many database servers does Atlas run on', found = (t) => /two servers/.test(t);
console.log(`search "${query}"`); console.log('  before the edit:', found(await search(query)) ? 'found' : 'not found');
const old = fs.readFileSync(note, 'utf8'), now = old.replace('**Decision:** Postgres.', '**Decision:** Postgres, on two servers.'); if (now === old) throw new Error('the note is not the one from the demo store');
fs.writeFileSync(note, now); console.log('  saved the change in the file'); console.log('  found after', await until(query, found), 'seconds');
fs.rmSync(note); console.log('deleted the file'); console.log('  gone from search after', await until('why did we choose Postgres over Mongo', (t) => !/postgres-over-mongo\.md\*\*/.test(t)), 'seconds');
server.kill(); process.exit(0);
