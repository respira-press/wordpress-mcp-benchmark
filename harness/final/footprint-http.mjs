// usage: node footprint-http.mjs '<json {url,headers,meta}>' <out.json> ; measures initialize + full tools/list of an HTTP MCP server (bytes, o200k, Claude count_tokens like phase 1). Secrets never written.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
const BENCH = process.env.BENCH_DIR;
const NM = join(BENCH, 'scripts/node_modules');
const { Client } = await import(join(NM, '@modelcontextprotocol/sdk/dist/esm/client/index.js'));
const { StreamableHTTPClientTransport } = await import(join(NM, '@modelcontextprotocol/sdk/dist/esm/client/streamableHttp.js'));
const { getEncoding } = await import(join(NM, 'js-tiktoken/dist/index.js'));
const secrets = []; let KEY = null;
for (const l of readFileSync(join(BENCH, 'raw/secrets/anthropic.env'), 'utf8').split('\n')) { const m = l.match(/^ANTHROPIC_API_KEY=(.*)$/); if (m) { KEY = m[1]; secrets.push(m[1]); } }
const arg = JSON.parse(process.argv[2]), out = process.argv[3];
for (const v of Object.values(arg.headers || {})) secrets.push(String(v).replace(/^(Basic|Bearer) /, ''));
const redact = (s) => { let o = String(s); for (const v of secrets) if (v && v.length > 6) o = o.split(v).join('[REDACTED]'); return o; };
const results = []; const log = new Map();
const transport = new StreamableHTTPClientTransport(new URL(arg.url), { requestInit: { headers: arg.headers || {} } });
const origSend = transport.send.bind(transport); transport.send = (m, o) => { if (m.method && m.id !== undefined) log.set(m.id, m.method); return origSend(m, o); };
let inner; const seen = new WeakSet();
Object.defineProperty(transport, 'onmessage', { configurable: true, get: () => inner, set: (f) => { inner = f && ((m, e) => { if (m && typeof m === 'object' && !seen.has(m)) { seen.add(m); if (m.id !== undefined && m.result !== undefined && log.has(m.id)) results.push({ method: log.get(m.id), result: m.result }); } return f(m, e); }); } });
const client = new Client({ name: 'wp-mcp-bench', version: '1.0.0' }, { capabilities: {} });
await client.connect(transport);
const tools = []; let cursor; do { const r = await client.listTools(cursor ? { cursor } : {}); tools.push(...r.tools); cursor = r.nextCursor; } while (cursor);
const init = results.find((r) => r.method === 'initialize')?.result; const pages = results.filter((r) => r.method === 'tools/list').map((r) => r.result);
const initJson = JSON.stringify(init), toolsJson = JSON.stringify({ tools: pages.flatMap((p) => p.tools) }); const instructions = init?.instructions ?? '';
const enc = getEncoding('o200k_base'); const bytes = (s) => Buffer.byteLength(s, 'utf8');
const all = initJson + toolsJson;
let claude = null, err = null;
try { const call = async (body) => { const r = await fetch('https://api.anthropic.com/v1/messages/count_tokens', { method: 'POST', headers: { 'x-api-key': KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' }, body: JSON.stringify(body) }); if (!r.ok) throw new Error('count_tokens ' + r.status); return (await r.json()).input_tokens; };
  const msgs = [{ role: 'user', content: 'x' }], model = 'claude-sonnet-5-5';
  const san = (n) => n.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  const withT = await call({ model, system: instructions || undefined, messages: msgs, tools: tools.map((t) => ({ name: san(t.name), description: t.description || '', input_schema: t.inputSchema || { type: 'object' } })) }); const base = await call({ model, messages: msgs }); claude = { model, with_tools_and_system: withT, baseline: base, difference: withT - base };
} catch (e) { err = e.message; }
await client.close().catch(() => {});
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, redact(JSON.stringify({ ...arg.meta, measured_at: new Date().toISOString(), tools: tools.length, bytes: { initialize: bytes(initJson), instructions: bytes(instructions), tools_list: bytes(toolsJson), total: bytes(all) }, tokens: { estimate_4_55: Math.round(bytes(all) / 4.55), o200k: enc.encode(all).length, claude_count_tokens: claude }, claude_count_error: err, tool_names: tools.map((t) => t.name) })));
console.log('FP', arg.meta.product, arg.meta.config, arg.meta.site, tools.length, bytes(all), claude?.difference);
