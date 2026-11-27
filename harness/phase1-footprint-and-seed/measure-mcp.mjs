#!/usr/bin/env node
/**
 * Generic MCP footprint harness.
 * Usage: node measure-mcp.mjs --config configs/<product>.json [--only <config>] [--site <id>] [--version-label <s>]
 * Connects (stdio or streamable HTTP), records the raw initialize result and the full paginated tools/list,
 * measures bytes + tokens, writes raw/<product>/<config>/<site>.json with secrets redacted.
 * Config format: see README.md.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { getEncoding } from 'js-tiktoken';

const HERE = dirname(fileURLToPath(import.meta.url));
const BENCH = resolve(HERE, '..');
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]] : a, []));
if (!args.config) { console.error('--config required'); process.exit(2); }

// secrets: every KEY=VALUE in raw/secrets/*.env goes into the environment and into the redaction list
const secrets = [];
const secDir = join(BENCH, 'raw/secrets');
if (existsSync(secDir)) for (const f of readdirSync(secDir)) if (f.endsWith('.env'))
  for (const line of readFileSync(join(secDir, f), 'utf8').split('\n')) {
    const m = line.match(/^([A-Za-z0-9_]+)=(.*)$/); if (!m) continue;
    process.env[m[1]] ??= m[2]; if (m[2].length >= 6) secrets.push(m[2]);
  }
const redact = (s) => { let o = s; for (const v of secrets) o = o.split(v).join('[REDACTED]'); return o.replace(/(Basic |Bearer )[A-Za-z0-9+/=_.-]{12,}/g, '$1[REDACTED]'); };

const cfgFile = JSON.parse(readFileSync(resolve(args.config), 'utf8'));
const sitesAll = JSON.parse(readFileSync(join(BENCH, 'phase1/sites.json'), 'utf8')).sites;

// templating: {{site}} {{port}} {{url}} then ${ENV_NAME}
function tpl(v, site) {
  if (typeof v === 'string') {
    const s = v.replaceAll('{{site}}', site).replaceAll('{{port}}', sitesAll[site].port).replaceAll('{{url}}', `http://localhost:${sitesAll[site].port}`).replaceAll('{{path}}', `${process.env.HOME}/Studio/bench-${site}`).replaceAll('{{bench}}', BENCH);
    return s.replace(/\$\{([A-Za-z0-9_]+)\}/g, (_, n) => { if (process.env[n] === undefined) throw new Error('missing env ' + n); return process.env[n]; });
  }
  if (Array.isArray(v)) return v.map((x) => tpl(x, site));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, tpl(x, site)]));
  return v;
}

const enc = getEncoding('o200k_base');
let legacy = null; try { legacy = (await import('@anthropic-ai/tokenizer')).countTokens; } catch {}
const bytes = (s) => Buffer.byteLength(s, 'utf8');
const tok = (s) => ({ estimate_4_55: Math.round(bytes(s) / 4.55), o200k: enc.encode(s).length, legacy_claude_tokenizer: legacy ? legacy(s) : null });

async function claudeCount(tools, instructions) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;
  const model = process.env.ANTHROPIC_COUNT_MODEL || 'claude-sonnet-4-5';
  const call = async (body) => { const r = await fetch('https://api.anthropic.com/v1/messages/count_tokens', { method: 'POST', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' }, body: JSON.stringify(body) }); if (!r.ok) throw new Error('count_tokens ' + r.status); return (await r.json()).input_tokens; };
  const msgs = [{ role: 'user', content: 'x' }];
  const withT = await call({ model, system: instructions || undefined, messages: msgs, tools: tools.map((t) => ({ name: t.name, description: t.description || '', input_schema: t.inputSchema || { type: 'object' } })) });
  const base = await call({ model, messages: msgs });
  return { model, with_tools_and_system: withT, baseline: base, difference: withT - base };
}

async function measureOne(productCfg, cname, c, site) {
  const conn = tpl(c, site);
  // clean_dirs: directories (under /tmp only) wiped before each run so no cached site state leaks between measurements
  for (const d of conn.clean_dirs || []) { if (d.startsWith('/tmp/')) { rmSync(d, { recursive: true, force: true }); mkdirSync(d, { recursive: true }); } }
  const log = new Map(); const results = [];
  let transport;
  if (conn.transport === 'stdio') transport = new StdioClientTransport({ command: conn.command, args: conn.args || [], env: { ...process.env, ...(conn.env || {}) }, cwd: conn.cwd, stderr: 'pipe' });
  else transport = new StreamableHTTPClientTransport(new URL(conn.url), { requestInit: { headers: conn.headers || {} } });
  // tee raw JSON-RPC results
  const origSend = transport.send.bind(transport);
  transport.send = (m, o) => { if (m.method && m.id !== undefined) log.set(m.id, m.method); return origSend(m, o); };
  let inner; const seen = new WeakSet();
  Object.defineProperty(transport, 'onmessage', { configurable: true, get: () => inner, set: (f) => { inner = f && ((m, e) => { if (m && typeof m === 'object' && !seen.has(m)) { seen.add(m); if (m.id !== undefined && m.result !== undefined && log.has(m.id)) results.push({ method: log.get(m.id), result: m.result }); } return f(m, e); }); } });
  const client = new Client({ name: 'wp-mcp-bench', version: '1.0.0' }, { capabilities: {} });
  const t0 = Date.now();
  await client.connect(transport);
  const tools = []; let cursor; let pages = 0;
  do { const r = await client.listTools(cursor ? { cursor } : {}); tools.push(...r.tools); cursor = r.nextCursor; pages++; } while (cursor);
  const init = results.find((r) => r.method === 'initialize')?.result;
  const toolPages = results.filter((r) => r.method === 'tools/list').map((r) => r.result);
  // tools/list as the client receives it: all pages. Single result object with merged tools (pagination cursors dropped)
  const toolsListResult = { tools: toolPages.flatMap((p) => p.tools) };
  const initJson = JSON.stringify(init), toolsJson = JSON.stringify(toolsListResult);
  const instructions = init?.instructions ?? '';
  let claude = null, claudeErr = null; try { claude = await claudeCount(tools, instructions); } catch (e) { claudeErr = e.message; }
  await client.close().catch(() => {});
  const total = initJson + toolsJson;
  const out = {
    product: productCfg.product, product_version: conn.product_version ?? productCfg.product_version, config: cname, site,
    transport: conn.transport, auth: conn.auth, measured_at: new Date().toISOString(), method: 'measure-mcp.mjs (SDK ' + JSON.parse(readFileSync(join(HERE, 'node_modules/@modelcontextprotocol/sdk/package.json'))).version + ')',
    script: 'scripts/measure-mcp.mjs', elapsed_ms: Date.now() - t0, protocol_version: init?.protocolVersion, server_info: init?.serverInfo, capabilities: init?.capabilities,
    tools: tools.length, tools_list_pages: pages,
    bytes: { initialize: bytes(initJson), instructions: bytes(instructions), tools_list: bytes(toolsJson), total: bytes(total) },
    tokens: { estimate_4_55: tok(total).estimate_4_55, o200k: tok(total).o200k, legacy_claude_tokenizer_approx: tok(total).legacy_claude_tokenizer, claude_count_tokens: claude },
    tokens_parts: { instructions: tok(instructions), initialize: tok(initJson), tools_list: tok(toolsJson) },
    claude_count_error: claudeErr, notes: conn.notes || '',
    connection: JSON.parse(redact(JSON.stringify(conn))),
    raw: { initialize: init, tools: toolsListResult.tools },
  };
  return JSON.parse(redact(JSON.stringify(out)));
}

const sites = args.site ? String(args.site).split(',') : Object.keys(sitesAll);
for (const [cname, c] of Object.entries(cfgFile.configs)) {
  if (args.only && !String(args.only).split(',').includes(cname)) continue;
  for (const site of sites) {
    if (c.sites && !c.sites.includes(site)) continue;
    try {
      const out = await measureOne(cfgFile, cname, c, site);
      const p = join(BENCH, 'raw', cfgFile.product, cname); mkdirSync(p, { recursive: true });
      writeFileSync(join(p, site + '.json'), JSON.stringify(out, null, 1));
      console.log(`${cfgFile.product} ${cname} ${site}: tools=${out.tools} bytes=${out.bytes.total} est=${out.tokens.estimate_4_55} o200k=${out.tokens.o200k}`);
    } catch (e) { console.error(`FAIL ${cfgFile.product} ${cname} ${site}: ${redact(String(e.message)).slice(0, 300)}`); }
  }
}
