// Connects the official MCP client to a server twice: first "newest revision, older if needed", then "2026-07-28 only".
//   npm install @modelcontextprotocol/client@2.6.0 && node newest-client.mjs <the server's dist/index.js>
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const base = path.resolve('node_modules/@modelcontextprotocol/client'), pkg = JSON.parse(fs.readFileSync(path.join(base, 'package.json'), 'utf8'));
const load = (e) => import(pathToFileURL(path.join(base, pkg.exports[e].import?.default ?? pkg.exports[e].import ?? pkg.exports[e].default)).href);
const { Client } = await load('.'), { StdioClientTransport } = await load('./stdio');
for (const mode of ['auto', { pin: '2026-07-28' }]) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'client-')), c = new Client({ name: 'demo', version: '0' }, { versionNegotiation: { mode } });
  const t = new StdioClientTransport({ command: process.execPath, args: [process.argv[2]], env: { ...process.env, MEMORIA_DIR: dir, MEMORIA_EMBEDDINGS: 'hash' }, stderr: 'ignore' });
  process.stdout.write(`${pkg.name} ${pkg.version}, ${mode === 'auto' ? 'newest revision first, older if needed' : '2026-07-28 only'}: `);
  try { await c.connect(t); const { tools } = await c.listTools(); console.log(`connected on ${c.getNegotiatedProtocolVersion()} with ${tools.length} tools`); await c.close(); }
  catch (e) { console.log('refused:', String(e.message).slice(0, 160)); }
}
process.exit(0);
