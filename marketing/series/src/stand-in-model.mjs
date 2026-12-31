// A stand-in for a language model, to see what an AI client really sends to one. It thinks about nothing: it calls the
// tool it is told to call, once, and then says that it is done. If the client keeps its tools behind a search, it looks
// the tool up first, as a model would have to. Every request it gets is written to a file.
//
//   node stand-in-model.mjs <port> <folder for the requests> <tool, such as memory_search> '<arguments as JSON>'
// With FORCE=true it calls the tool by its full name even if the client doesn't offer it.
//
// It speaks the three APIs that Claude Code (/v1/messages), Codex CLI (/v1/responses) and Gemini CLI (:streamGenerateContent) use.
// Point the client at http://127.0.0.1:<port> with a made-up key. Nothing leaves the machine.
import http from 'node:http';
import fs from 'node:fs';
const [port, dir, tool, args = '{}'] = process.argv.slice(2), { FORCE } = process.env;
fs.mkdirSync(dir, { recursive: true });
let n = 0;
const DONE = 'The stand-in model is done.';
const sse = (res, events) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); for (const [name, data] of events) res.write(`${name ? `event: ${name}\n` : ''}data: ${JSON.stringify(data)}\n\n`); res.end(); };
const json = (res, x) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(x)); };
const pick = (names, full) => names.find((x) => x === tool) ?? names.find((x) => x?.endsWith(tool)) ?? (FORCE ? full : undefined);

function claude(b, res) { // Anthropic Messages API
  const said = JSON.stringify(b.messages ?? []), names = (b.tools ?? []).map((t) => t.name), full = pick(names, `mcp__memoria__${tool}`), load = names.includes('ToolSearch') && !full;
  const call = !said.includes(`"name":"${full}"`) && full ? [full, JSON.parse(args)] : load && !said.includes('"name":"ToolSearch"') ? ['ToolSearch', { query: `select:mcp__memoria__${tool}`, max_results: 1 }] : null;
  const usage = { input_tokens: 1, output_tokens: 1 }, head = { id: `msg_${n}`, type: 'message', role: 'assistant', model: b.model, content: [], stop_reason: null, stop_sequence: null, usage };
  const block = call ? { type: 'tool_use', id: `toolu_${n}`, name: call[0], input: {} } : { type: 'text', text: '' }, stop = call ? 'tool_use' : 'end_turn';
  if (!b.stream) return json(res, { ...head, content: [call ? { ...block, input: call[1] } : { type: 'text', text: DONE }], stop_reason: stop });
  sse(res, [['message_start', { type: 'message_start', message: head }], ['content_block_start', { type: 'content_block_start', index: 0, content_block: block }],
    ['content_block_delta', { type: 'content_block_delta', index: 0, delta: call ? { type: 'input_json_delta', partial_json: JSON.stringify(call[1]) } : { type: 'text_delta', text: DONE } }],
    ['content_block_stop', { type: 'content_block_stop', index: 0 }], ['message_delta', { type: 'message_delta', delta: { stop_reason: stop, stop_sequence: null }, usage: { output_tokens: 1 } }], ['message_stop', { type: 'message_stop' }]]);
}
function codex(b, res) { // OpenAI Responses API. It depends on the model how Codex offers a server's tools: in full, behind a search, or behind one tool that runs JavaScript.
  const input = b.input ?? [], did = (...types) => input.some((i) => types.includes(i.type)), offered = [...(b.tools ?? []), ...input.flatMap((i) => i.tools ?? [])];
  const flat = offered.flatMap((t) => (t.type === 'namespace' ? (t.tools ?? []).map((x) => ({ ...x, namespace: t.name })) : [t])), script = flat.find((t) => t.type === 'custom' && t.name === 'exec'), hit = flat.find((t) => t.name?.endsWith(tool)) ?? (FORCE && !script ? { name: tool, namespace: 'mcp__memoria' } : undefined);
  const base = { id: `fc_${n}`, call_id: `call_${n}`, status: 'completed' }, id = `resp_${n}`, js = FORCE ? `try { const r = await tools["mcp__memoria__${tool}"](${args}); text(r.content.map((c) => c.text).join("\\n")); } catch (e) { text("refused: " + e.message); }`
    : `const t = ALL_TOOLS.find((t) => t.name.endsWith("${tool}")); text(t.description); const r = await tools[t.name](${args}); text(r.content.map((c) => c.text).join("\\n"));`;
  const item = did('function_call_output', 'custom_tool_call_output') ? null : hit ? { type: 'function_call', ...base, name: hit.name, ...(hit.namespace ? { namespace: hit.namespace } : {}), arguments: args }
    : script ? { type: 'custom_tool_call', ...base, name: 'exec', ...(script.namespace ? { namespace: script.namespace } : {}), input: js }
    : flat.some((t) => t.type === 'tool_search') && !did('tool_search_output') ? { type: 'tool_search_call', ...base, execution: 'client', arguments: { query: tool.replace('_', ' '), limit: 8 } } : null;
  const out = item ?? { type: 'message', id: `msg_${n}`, role: 'assistant', status: 'completed', content: [{ type: 'output_text', text: DONE, annotations: [] }] };
  const usage = { input_tokens: 1, input_tokens_details: { cached_tokens: 0 }, output_tokens: 1, output_tokens_details: { reasoning_tokens: 0 }, total_tokens: 2 };
  sse(res, [['response.created', { type: 'response.created', response: { id, object: 'response', status: 'in_progress', output: [] } }], ['response.output_item.added', { type: 'response.output_item.added', output_index: 0, item: out }], ['response.output_item.done', { type: 'response.output_item.done', output_index: 0, item: out }], ['response.completed', { type: 'response.completed', response: { id, object: 'response', status: 'completed', output: [out], usage } }]]);
}
function gemini(b, res, stream) { // Gemini API
  const names = (b.tools ?? []).flatMap((t) => (t.functionDeclarations ?? []).map((f) => f.name)), full = pick(names, `mcp_memoria_${tool}`), said = JSON.stringify(b.contents ?? []);
  const part = full && !said.includes('functionResponse') ? { functionCall: { name: full, args: JSON.parse(args) } } : { text: DONE };
  const out = { candidates: [{ index: 0, content: { role: 'model', parts: [part] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 1, candidatesTokenCount: 1, totalTokenCount: 2 }, modelVersion: 'stand-in' };
  return stream ? sse(res, [['', out]]) : json(res, out);
}
http.createServer((req, res) => {
  let raw = ''; req.on('data', (d) => (raw += d)).on('end', () => {
    let b = {}; try { b = JSON.parse(raw || '{}'); } catch { /* not JSON: keep the raw text below */ }
    const url = req.url.split('?')[0];
    if (req.method === 'POST') n++, fs.writeFileSync(`${dir}/${String(n).padStart(2, '0')}.json`, JSON.stringify({ url, body: Object.keys(b).length ? b : raw }, null, 1));
    if (req.headers.upgrade) { res.writeHead(426); return res.end(); } // Codex asks for a WebSocket first. This says: plain HTTP, please
    if (url.endsWith('/messages')) return claude(b, res);
    if (url.endsWith('/responses')) return codex(b, res);
    if (/:(stream)?generateContent$/i.test(url)) return gemini(b, res, /stream/i.test(url));
    if (/count_?tokens$/i.test(url)) return json(res, { input_tokens: 1, totalTokens: 1 });
    if (url.endsWith('/models')) return json(res, { object: 'list', data: [], models: [] });
    res.writeHead(404, { 'content-type': 'application/json' }); res.end('{"error":{"message":"the stand-in does not know this address"}}');
  });
}).listen(+port, '127.0.0.1', () => console.log(`stand-in model on http://127.0.0.1:${port}, requests go to ${dir}`));
