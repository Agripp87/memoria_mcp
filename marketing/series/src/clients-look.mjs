// Reads what clients.sh left behind. A run folder stands for its first long request (Gemini CLI sends two short ones before that).
//   node clients-look.mjs got <run folder or request.json>...   what the request put in front of the model: Memoria's tools, and the server's note
//   node clients-look.mjs size <run folder or request.json>...  how large the request is, and what it is made of
//   node clients-look.mjs calls <run folder>...   each call of a memory tool or of the client's own Write, and the first lines of the answer
import fs from 'node:fs';
const NOTE = [/Search it (with memory_search )?when earlier context would help[^"]*do not record routine steps/, /Search it (with memory_search )?when earlier context would help/]; // all of it, or the start of it
const bytes = (x) => Buffer.byteLength(typeof x === 'string' ? x : JSON.stringify(x)), [what, ...files] = process.argv.slice(2), short = (f) => f.replace(/.*\//, '').replace('.json', '');
function look(f) { // the tools in full, the tools of Memoria among them, and every other line of the request that is about Memoria
  const file = fs.statSync(f).isDirectory() ? fs.readdirSync(`${f}/req`).sort().map((x) => `${f}/req/${x}`).find((x) => fs.statSync(x).size > 20000) : f;
  const { body } = JSON.parse(fs.readFileSync(file, 'utf8')), lists = [...(body.tools ?? []), ...(body.input ?? []).flatMap((i) => i.tools ?? [])], texts = []; // for some models, Codex puts the tools into the first message
  const all = lists.flatMap((t) => t.functionDeclarations ?? (t.type === 'namespace' ? t.tools : null) ?? [t]), mine = all.filter((t) => /memory_/.test(t.name ?? ''));
  const walk = (x, key) => typeof x === 'string' ? texts.push(x) : x && typeof x === 'object' && Object.entries(x).forEach(([k, v]) => k === 'tools' ? 0 : walk(v, k)); walk(body);
  const group = lists.filter((t) => t.type === 'namespace' && /memoria/.test(t.name)).map((t) => t.description ?? ''), lines = [...group, ...texts.flatMap((t) => t.split('\n')).filter((l) => /^(- )?mcp__memoria/.test(l) || l === '## memoria' || NOTE[1].test(l))], text = lines.join('\n');
  return { total: bytes(body), all, mine, lines, own: bytes(lists) - (mine.length ? bytes(mine) : 0) - group.reduce((n, l) => n + bytes(l), 0), names: lines.filter((l) => /^mcp__memoria__\w+$/.test(l)).length, note: NOTE[0].test(text) ? 'yes' : NOTE[1].test(text) ? 'the first 250 characters' : 'no' };
}
if (what === 'got') for (const f of files) {
  const r = look(f); console.log(`${short(f).padEnd(14)} tools in full: ${String(r.mine.length).padStart(2)}, only the name: ${String(r.names).padStart(2)}, note: ${r.note}`);
} else if (what === 'size') for (const f of files) {
  const r = look(f), memoria = (r.mine.length ? bytes(r.mine) : 0) + r.lines.reduce((n, l) => n + bytes(l) + 1, 0), share = 100 * memoria / r.total;
  console.log(`${short(f).padEnd(14)}${String(r.total).padStart(6)} bytes: ${String(r.total - memoria - r.own).padStart(6)} instructions and settings, ${String(r.own).padStart(6)} its ${r.all.length - r.mine.length} own tools, ${String(memoria).padStart(6)} from Memoria (${share < 1 ? share.toFixed(1) : Math.round(share)}%)`);
} else for (const f of files) {
  if (files.length > 1) console.log(`-- ${short(f)}`);
  const show = (name, input) => /memory_|^Write$/.test(name) && console.log(`${name} ${typeof input === 'string' ? input : JSON.stringify(input)}`), answer = (t, no) => (no || /^\*\*1\. |^Written|^File created|^refused|^unsupported/.test(t)) && console.log((no ? 'refused: ' : '') + t.split('\n').slice(0, 5).join('\n'));
  for (const line of fs.readFileSync(`${f}/out.txt`, 'utf8').split('\n')) { // Claude Code and Gemini CLI print what they do as JSON
    let e; try { e = JSON.parse(line); } catch { continue; }
    if (e.type === 'tool_use') show(e.tool_name, e.parameters); if (e.type === 'tool_result') answer(e.output ?? '', e.status === 'error');
    for (const c of e.message?.content ?? []) { if (c.type === 'tool_use') show(c.name, c.input); if (c.type === 'tool_result') answer([c.content].flat().map((x) => x.text ?? x).join(''), c.is_error); }
  }
  const last = fs.readdirSync(`${f}/req`).sort().at(-1), { body } = JSON.parse(fs.readFileSync(`${f}/req/${last}`, 'utf8')); // Codex sends every call and its answer along with the next request
  for (const i of body.input ?? []) {
    if (/^(function|custom_tool)_call$/.test(i.type)) i.name === 'exec' ? show(`${i.input.match(/\w*memory_\w+/)?.[0]}, from a script`, i.input.match(/\]\((\{.*?\})\)/)?.[1] ?? '') : show(`${i.namespace ? i.namespace + '__' : ''}${i.name}`, i.arguments);
    if (/_call_output$/.test(i.type)) for (const x of [i.output].flat()) answer(x.text ?? x);
  }
}
