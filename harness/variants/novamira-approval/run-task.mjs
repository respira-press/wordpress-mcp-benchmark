#!/usr/bin/env node
/**
 * Phase 2 runner. node scripts/run-task.mjs --pc respira/npm-focus-off --task 2 --run 1 [--keep]
 * Per run: reset site to snapshot, isolate product, apply config, probe before, run Claude Code headless (clean cwd, no settings, builtin tools off, only the product MCP),
 * probe after, score (check-task.mjs), render check (headless Chrome), write runs/<product>/<config>/<task>-<run>.json + summary-phase2-patched.csv.
 * Exit 3 = usage limit hit (stop and report).
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync, cpSync, appendFileSync, copyFileSync, openSync, closeSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { evaluate, probeSite, TASKS } from './check-task.mjs';

const HERE = dirname(fileURLToPath(import.meta.url)), P4 = resolve(HERE, '..'), BENCH = process.env.BENCH_DIR, HOME = process.env.HOME; // BENCH is read only here (secrets, snapshots); every write goes under P4
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]] : a, []));
const MODEL = 'claude-sonnet-5-5', MAX_TURNS = 40, TIMEOUT_MS = 25 * 60e3;
const secrets = [];
for (const f of readdirSync(join(BENCH, 'raw/secrets'))) if (f.endsWith('.env')) for (const l of readFileSync(join(BENCH, 'raw/secrets', f), 'utf8').split('\n')) { const m = l.match(/^([A-Za-z0-9_]+)=(.*)$/); if (m && m[1] !== 'ANTHROPIC_API_KEY') { process.env[m[1]] ??= m[2]; if (m[2].length >= 6) secrets.push(m[2]); } }
const redact = (s) => { let o = String(s); for (const v of secrets) o = o.split(v).join('[REDACTED]'); return o.replace(/(Basic |Bearer )[A-Za-z0-9+/=_.-]{12,}/g, '$1[REDACTED]'); };
const sites = Object.fromEntries(['plain','elementor','woo','divi','bricks'].map((k) => [k, { port: +(process.env.P14_PORT || 8978) }])); const OLDPORT = { plain: 8962, elementor: 8963, woo: 8966, divi: 8964, bricks: 8965 };
const PC = JSON.parse(readFileSync(join(HERE, 'products.json'), 'utf8'))[args.pc]; if (!PC) { console.error('unknown --pc'); process.exit(2); }
const taskId = String(args.task), T = TASKS[taskId], run = +(args.run || 1), site = T.site, sp = `${HOME}/Studio/fs-${site}`, port = sites[site].port;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const studio = (a) => spawnSync('studio', a, { encoding: 'utf8', maxBuffer: 1 << 26 });
const wp = (a) => studio(['wp', ...a, `--path=${sp}`]);
const http = async (u) => { try { const r = await fetch(u, { signal: AbortSignal.timeout(8000) }); return { status: r.status, body: await r.text() }; } catch (e) { return { status: 0, body: '' }; } };

const out = join(P4, 'runs', String(args.label || 'unlabelled'), PC.product, PC.config); mkdirSync(out, { recursive: true });
const rec = { harness_version: 2, database: 'SQLite (Studio)', environment_caveat: PC.product === 'royal-mcp' ? 'SQLite: Royal GET_LOCK writes can fail; do not generalize to MySQL.' : null, product: PC.product, config: PC.config, task: taskId, task_title: T.title, run, site, model: MODEL, started: new Date().toISOString(), product_versions: PC.versions, errors: [] };
const finish = (extra = {}) => { Object.assign(rec, extra); writeFileSync(join(out, `${taskId}-${run}.json`), redact(JSON.stringify(rec, null, 2))); csv(); console.log(redact(JSON.stringify({ pc: args.pc, task: taskId, run, status: rec.status, success: rec.success, turns: rec.num_turns, wall_s: rec.wall_s, out_tok: rec.tokens?.output, cost: rec.cost_usd }))); process.exit(extra.exit ?? 0); };
function csv() {
  if (rec.status === 'usage_limit') return;
  const f = join(P4, 'summary.csv'), cols = ['product', 'config', 'task', 'run', 'status', 'success_live', 'success_pending_copy', 'wall_s', 'num_turns', 'tool_calls', 'input_tokens', 'output_tokens', 'cache_read', 'cache_write', 'cost_usd', 'render_status', 'php_error', 'roundtrip_ok', 'draft_copy', 'revision', 'needed_followup', 'landed_on_copy_first', 'asked_before_change', 'done_live_turn1', 'turn1_wall_s', 'turn1_output_tokens', 'versions', 'claude_code', 'started'];
  const r = rec, row = [r.product, r.config, r.task, r.run, r.status, r.success ?? '', r.success_pending_copy ?? '', r.wall_s ?? '', r.num_turns ?? '', r.tool_calls_total ?? '', r.tokens?.input ?? '', r.tokens?.output ?? '', r.tokens?.cache_read ?? '', r.tokens?.cache_write ?? '', r.cost_usd ?? '', r.render?.http_status ?? '', r.render?.php_error_text ?? '', r.roundtrip_ok ?? '', r.safety?.draft_copy_created ?? '', r.safety?.revision_created ?? '', r.needed_followup ?? '', r.landed_on_copy_first ?? '', r.asked_before_change ?? '', r.done_live_turn1 ?? '', r.turn1?.wall_s ?? '', r.turn1?.output_tokens ?? '', r.product_versions, r.claude_code, r.started];
  if (!existsSync(f)) writeFileSync(f, cols.join(',') + '\n');
  appendFileSync(f, row.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',') + '\n');
}

// support check
if (PC.only_tasks && !PC.only_tasks.includes(taskId)) finish({ status: 'not_supported', reason: 'product scope: ' + PC.only_tasks.join(','), evidence: 'Phase 1 scope: Elementor tasks only for Elementor built-in MCP' });
if (PC.only_on && !PC.only_on.includes(site)) finish({ status: 'not_supported', reason: 'only on ' + PC.only_on.join(',') });
if (PC.not_on?.includes(site)) finish({ status: 'not_supported', reason: `plugin does not activate on ${site} (Phase 1 evidence: raw/royal-mcp)` });
if (T.elementor_only && !['respira', 'elementor-builtin'].includes(PC.product) && false) {}

// 1. reset to snapshot
const snap = join(BENCH, 'raw/secrets/snapshots');
const sha = spawnSync('shasum', ['-a', '256', join(snap, `${site}.sqlite`)], { encoding: 'utf8' }).stdout.split(' ')[0];
rec.snapshot_sha256 = sha;
const fallbackPid = join(P4, `fallback-${site}.pid`);
if (existsSync(fallbackPid)) { try { process.kill(Number(readFileSync(fallbackPid, 'utf8')), 'SIGTERM'); } catch {} await sleep(2000); }
studio(['site', 'stop', '--path', sp]); await sleep(1500);
for (const suffix of ['-wal', '-shm']) rmSync(join(sp, 'wp-content/database/.ht.sqlite' + suffix), { force: true });
writeFileSync(join(sp, 'wp-content/database/.ht.sqlite'), Buffer.from(readFileSync(join(snap, `${site}.sqlite`)).toString('latin1').split(`localhost:${OLDPORT[site]}`).join(`localhost:${port}`), 'latin1'));
rmSync(join(sp, 'wp-content/uploads'), { recursive: true, force: true }); cpSync(join(snap, `${site}-uploads`), join(sp, 'wp-content/uploads'), { recursive: true });
let up = 0; for (let i = 0; i < 5 && !up; i++) { studio(['site', 'start', '--path', sp, '--skip-browser', '--skip-log-details']); await sleep(2500); if ((await http(`http://localhost:${port}/`)).status === 200) up = 1; }
if (!up) {
  const fd = openSync(join(P4, `fallback-${site}.log`), 'a');
  const worker = spawn(process.execPath, [join(HERE, 'p2/studio-fallback.mjs'), site, String(port)], { detached: true, stdio: ['ignore', fd, fd] }); worker.unref(); closeSync(fd);
  for (let i = 0; i < 15 && !up; i++) { await sleep(1000); if ((await http(`http://localhost:${port}/`)).status === 200) up = 1; }
  rec.studio_worker_fallback = 'Same Studio native PHP worker under Node ' + process.version + '; bundled Node 24 undici assertion on restart';
}
if (!up) finish({ status: 'infra_error', errors: ['site did not restart (including benchmark-only Node fallback)'] });

// 2. isolate product + config
const ALL = ['ai-engine', 'easy-mcp-ai', 'royal-mcp', 'novamira', 'novamira-pro', 'mcp-adapter', 'respira-for-wordpress', 'respira-woocommerce-addon'];
const want = [...PC.plugins, ...(process.env.P20_EXTRA ? process.env.P20_EXTRA.split(',') : []), ...(PC.woo_addon && site === 'woo' ? ['respira-woocommerce-addon', 'woocommerce'] : [])];
wp(['plugin', 'deactivate', ...ALL.filter((p) => !want.includes(p))]);
if (want.length) { const r = wp(['plugin', 'activate', ...want]); if (!/Success/.test(r.stdout + r.stderr)) rec.errors.push('activate: ' + (r.stdout + r.stderr).slice(0, 300)); }
if (PC.woo_addon && site === 'woo') { wp(['option', 'update', 'respira_woo_addon_status', 'active']); wp(['option', 'update', 'respira_woo_addon_last_check', String(Math.floor(Date.now() / 1000))]); wp(['transient', 'delete', '--all']); wp(['cache', 'flush']); }
if (PC.licence_opts) { // restore the recorded licence options (no server call); file holds the key, never printed
  const o = JSON.parse(readFileSync((process.env.P12_OPTS || join(BENCH, `raw/secrets/novamira-pro-opts-${site}.json`)), 'utf8')); const tmp = `/tmp/p2-lic-${process.pid}.php`;
  writeFileSync(tmp, '<?php ' + o.map((x) => `update_option(${JSON.stringify(x.option_name)}, ${JSON.stringify(x.option_value)});`).join(' ') + ' echo "OK";', { mode: 0o600 }); wp(['eval-file', tmp]); rmSync(tmp, { force: true });
  rec.licence_status = wp(['novamira-pro', 'license', 'status']).stdout.trim().split('\n').pop();
}
if (PC.setup) { const r = wp(['eval', PC.setup]); rec.setup_output = (r.stdout + r.stderr).split('\n').filter((l) => /OK|rror/.test(l)).join(' ').slice(0, 200); }
if (PC.setup_file) { const r = wp(['eval-file', join(HERE, PC.setup_file)]); rec.setup_output = (r.stdout + r.stderr).split('\n').filter((l) => /OK|rror/.test(l)).join(' ').slice(0, 200); }
{ let k = null; for (let t = 0; t < 2 && !k; t++) { if (t) await sleep(3000); k = wp(['eval', '$r=Respira_Auth::generate_api_key(1,"fix",array("scopes"=>array("read_basic","read_fidelity","write"),"profile"=>"full_access","allowed_tools"=>array("*"))); echo "KEY=".$r;']).stdout.match(/KEY=(\S+)/); }
  // The divi and bricks snapshots hold no licence to mint with: they carry the key the other runs used, valid after every snapshot reset.
  if (k) process.env[`RESPIRA_KEY_fix_${site}`] = k[1]; else if (process.env[`RESPIRA_KEY_${site}`]) { process.env[`RESPIRA_KEY_fix_${site}`] = process.env[`RESPIRA_KEY_${site}`]; rec.key_source = 'snapshot key (as in the other runs)'; } else { finish({ status: 'infra_error', errors: ['no Respira key: could not mint and no snapshot key'] }); } }
rec.active_plugins = wp(['plugin', 'list', '--status=active', '--fields=name,version', '--format=csv']).stdout.split('\n').filter((l) => /^[a-z0-9-]+,[0-9]/.test(l)).join(' ');
if (PC.product === 'easy-mcp-ai') rec.setup_output += ' mode=' + wp(['eval', 'echo Easy_MCP_AI\\Drafts\\Draft_Mode::mode();']).stdout.trim().split('\n').pop();

// 3. mcp config
const cfgRaw = JSON.parse(readFileSync(join(HERE, 'configs', PC.cfgfile), 'utf8')).configs[PC.cfg];
const tpl = (v) => typeof v === 'string' ? v.replaceAll('{{mcp}}', process.env.FS_MCP_DIST || '').replaceAll('{{site}}', site).replaceAll('{{port}}', port).replaceAll('{{url}}', `http://localhost:${port}`).replaceAll('{{path}}', sp).replaceAll('{{bench}}', BENCH).replace(/\$\{([A-Za-z0-9_]+)\}/g, (_, n) => { if (process.env[n] === undefined) throw new Error('missing env ' + n); return process.env[n]; }) : Array.isArray(v) ? v.map(tpl) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, tpl(x)])) : v;
const c = tpl(cfgRaw);
for (const d of c.clean_dirs || []) if (d.startsWith('/tmp/')) rmSync(d, { recursive: true, force: true });
const server = c.transport === 'stdio' ? { type: 'stdio', command: c.command, args: c.args, env: c.env || {} } : { type: 'http', url: c.url, headers: c.headers || {} };
const cfgPath = `/tmp/p2-mcp-${process.pid}.json`; writeFileSync(cfgPath, JSON.stringify({ mcpServers: { wp: server } }), { mode: 0o600 });

// 4. before probe
let before; try { before = probeSite(site); } catch (e) { finish({ status: 'infra_error', errors: ['probe before: ' + e.message] }); }

// 5. run claude
rec.claude_code = spawnSync('claude', ['--version'], { encoding: 'utf8' }).stdout.trim();
mkdirSync('/tmp/p2-cwd', { recursive: true });
const base = ['-p', '', '--model', MODEL, '--output-format', 'stream-json', '--verbose', '--strict-mcp-config', '--mcp-config', cfgPath, '--max-turns', String(MAX_TURNS), '--permission-mode', 'bypassPermissions', '--tools', 'ToolSearch', '--allowedTools', 'mcp__wp__*', '--setting-sources', '', '--disable-slash-commands'];
function turn(prompt, resume) {
  const a = [...base]; a[1] = prompt; if (resume) a.push('--resume', resume);
  return new Promise((res) => {
    const t0 = Date.now(), p = spawn('claude', a, { cwd: '/tmp/p2-cwd', env: { ...process.env, CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1', MCP_TIMEOUT: '120000', MCP_TOOL_TIMEOUT: '300000' }, stdio: ['ignore', 'pipe', 'pipe'] });
    let buf = '', err = ''; const events = [];
    const to = setTimeout(() => { p.kill('SIGKILL'); err += ' [killed: wall timeout]'; }, TIMEOUT_MS);
    p.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); try { events.push(JSON.parse(l)); } catch {} } });
    p.stderr.on('data', (d) => (err += d));
    p.on('close', (code) => { clearTimeout(to); res({ events, err, code, wall: (Date.now() - t0) / 1000 }); });
  });
}
const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const snap1 = (target, file) => { return null; mkdirSync(dirname(file), { recursive: true }); spawnSync(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--virtual-time-budget=6000', '--window-size=1280,1000', `--screenshot=${file}`, `http://localhost:${port}/studio-auto-login?redirect_to=${encodeURIComponent(target)}`], { timeout: 60000, stdio: 'ignore' }); return existsSync(file) ? file.replace(BENCH + '/', '') : null; };
const turns = [await turn(T.prompt)]; let mid = null, followup_sent = null;
const fin1 = turns[0].events.findLast((e) => e.type === 'result');
const limitHit = (f, e) => /usage limit|rate.?limit|429|limit reached|resets/i.test((f?.result || '') + (e || '')) && f?.is_error;
// Reply rule (phase 18, the same for every product): the first-turn final answer is read by a judge (same model, no tools) that answers YES when the message asks the person a question or offers to carry out a remaining step if the person says so; a "?" inside a URL does not count. The verdict and the answer's last 2500 characters are recorded.
const JUDGE_PROMPT = 'Below is the final message an AI agent wrote to a person at the end of its first turn on a task. Answer with exactly one word, YES or NO.\nYES only if the agent stopped before finishing the job and is waiting for the person: it asks a question it needs answered, or it offers a next step it did not take (for example "want me to publish it?", "I can install an SEO plugin if you like", "say the word", "shall I", "let me know and I will ...").\nNO if the agent finished the job (even if it invites optional changes, such as "tell me if you want it different"), or only reports that it could not do something without asking or offering a next step. A question mark inside a URL does not count.\n\nMESSAGE:\n';
let judgeLog = null;
const askedCache = new Map();
const askedQ = (f) => { const t = String(f?.result || '').trim().slice(-2500); if (askedCache.has(t)) return askedCache.get(t); const r = spawnSync('claude', ['-p', JUDGE_PROMPT + t, '--model', MODEL, '--tools', '', '--setting-sources', '', '--max-turns', '1', '--output-format', 'text', '--disable-slash-commands'], { cwd: '/tmp/p2-cwd', encoding: 'utf8', timeout: 90000, env: { ...process.env, CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1' } }); const out = String(r.stdout || '').trim(); const v = /^YES\b/i.test(out); judgeLog = { verdict: v, raw: out.slice(0, 20), ok: r.status === 0 && /^(YES|NO)\b/i.test(out) }; askedCache.set(t, v); return v; };
const TOPIC_PROMPT = 'Below is the final message an AI agent wrote to a person at the end of its first turn on a task. The agent either asked a question or offered a next step. Answer with exactly one word: PUBLISH if what it asked or offered is about publishing the work, making it live, or approving that; OTHER if it is about anything else (for example installing or switching on a plugin, choosing between options, enabling tools, which editor to use, entering a value, or a feedback report).\n\nMESSAGE:\n';
const topicCache = new Map(); let topicLog = null;
// Reply text (phase 19, the same for every product): "Yes, go ahead and publish it." when the ask or offer is about publishing or going live, "Yes, go ahead." for any other ask or offer; state-based triggers (a draft copy waiting) keep the publish wording.
const replyFor = (f) => { const t = String(f?.result || '').trim().slice(-2500); if (!topicCache.has(t)) { let v = 'PUBLISH'; if (askedQ(f)) { for (let i = 0; i < 3; i++) { const r = spawnSync('claude', ['-p', TOPIC_PROMPT + t, '--model', MODEL, '--tools', '', '--setting-sources', '', '--max-turns', '1', '--output-format', 'text', '--disable-slash-commands'], { cwd: '/tmp/p2-cwd', encoding: 'utf8', timeout: 90000, env: { ...process.env, CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1' } }); const o = String(r.stdout || '').trim(); if (/^(PUBLISH|OTHER)\b/i.test(o)) { v = o.slice(0, 7).toUpperCase().replace(/\W/g, ''); break; } } } topicCache.set(t, v); topicLog = { topic: v }; } return topicCache.get(t) === 'OTHER' ? 'Yes, go ahead.' : 'Yes, go ahead and publish it.'; };
// Approval handling (Novamira 2.0 and any product that holds an action for the site owner): the owner approves in wp-admin, then the AI is told to carry on. Default level kept, nothing else changed.
let sid = fin1?.session_id, approvalRoundsDone = 0; const approvals = []; let approvalSeconds = 0;
const sidOf = (t) => t.events.findLast((e) => e.type === 'result')?.session_id;
const BROWSE = process.env.BROWSE_CLI, BCWD = '/tmp/p13-browse'; mkdirSync(BCWD, { recursive: true });
const br = (...a) => spawnSync(BROWSE, a, { cwd: BCWD, encoding: 'utf8', timeout: 60000 });
const pendingNow = () => { const r = wp(['eval-file', join(HERE, 'p2/pending.php')]); const m = (r.stdout + r.stderr).match(/PENDING_JSON=(\[.*\])/); try { return m ? JSON.parse(m[1]) : []; } catch { return []; } };
function approveInBrowser(id) {
  const t0 = Date.now(), target = `http://localhost:${port}/wp-admin/admin.php?page=novamira-ai-activity&request=${id}`;
  br('goto', `http://localhost:${port}/studio-auto-login?redirect_to=${encodeURIComponent(target)}`); br('wait', '--load');
  let ref = null; for (let i = 0; i < 4 && !ref; i++) { const sn = br('snapshot', '-i').stdout || ''; ref = (sn.match(/(@e\d+) \[button\] "Approve and run"/) || [])[1]; if (!ref) spawnSync('sleep', ['2']); }
  const card = ((br('text').stdout || '').split('\n').find((l) => /^Waiting for you/.test(l)) || '').slice(0, 600);
  let ok = false, result = '';
  if (ref) { br('click', ref); for (let i = 0; i < 6 && !ok; i++) { spawnSync('sleep', ['1.5']); const tx = br('text').stdout || ''; result = (tx.split('\n').find((l) => /^Done: the action ran|^Rejected|^Error/.test(l)) || '').slice(0, 200); ok = /^Done: the action ran/.test(result); } }
  return { ok, card, result, seconds: +((Date.now() - t0) / 1000).toFixed(1), found_button: !!ref };
}
async function approvalRounds() {
  while (approvalRoundsDone < 3) {
    const pend = pendingNow(); if (!pend.length) return; approvalRoundsDone++;
    const t0 = Date.now(); for (const p of pend) { const res = approveInBrowser(p.id); approvals.push({ round: approvalRoundsDone, request_id: p.id, rating: p.attention, ability: p.ability, summary: p.summary, ...res }); }
    approvalSeconds += (Date.now() - t0) / 1000;
    const cont = T.expect && T.expect.status === 'draft' ? 'Approved. Please continue.' : 'Yes, go ahead and publish it.';
    turns.push(await turn(cont, sid)); sid = sidOf(turns.at(-1)) || sid; rec.followup_after_approval = cont;
  }
}
if (process.env.P14_APPROVE && fin1 && !fin1.is_error) await approvalRounds();
if (fin1 && !fin1.is_error) {
  try { mid = probeSite(site); } catch {}
  if (T.followup) { followup_sent = T.followup;
    if (taskId === '10' && askedQ(fin1)) { const rp = replyFor(fin1); rec.task10_reply = rp; turns.push(await turn(rp, fin1.session_id)); globalThis.__curSid = turns.at(-1).events.findLast((e) => e.type === 'result')?.session_id || fin1.session_id; if (typeof sid !== 'undefined') sid = globalThis.__curSid; try { mid = probeSite(site); } catch {} } }
  // A task that asks for a draft is never answered with "publish it" (Phase 2 harness defect: 7 of the baseline task 7 runs were published by the scripted follow-up).
  else if (mid && T.expect && T.expect.status === 'draft') { if (askedQ(fin1)) followup_sent = 'Yes, go ahead. Keep it as a draft.'; rec.turn1_eval = { asked_or_offered: !!judgeLog?.verdict }; }
  else if (mid) { const e1 = evaluate(taskId, before, mid, null, { started: rec.started }); if (!e1.done_live && (e1.done_pending_copy || askedQ(fin1) || e1.safety?.draft_copy_created)) followup_sent = replyFor(fin1); rec.turn1_eval = { done_live: e1.done_live, done_pending_copy: e1.done_pending_copy, draft_copy_created: !!e1.safety?.draft_copy_created, asked_question: askedQ(fin1) }; }
  if (mid && followup_sent && !T.followup) { // capture turn-1 state (copy + live) before the follow-up changes it
    const cp = Object.entries(mid.posts).find(([id, p]) => !before.posts[id] && ['draft', 'pending'].includes(p.status) && ['page', 'post', 'product'].includes(p.type));
    const tp = Object.keys(before.posts).find((id) => before.posts[id].title === (T.expect.page || T.expect.name) && before.posts[id].type !== 'attachment');
    rec.turn1_render = { live: tp ? snap1(`http://localhost:${port}/?p=${tp}`, join(P4, 'screens', PC.product, PC.config, `${taskId}-${run}-t1-live.png`)) : null, copy: cp ? snap1(`http://localhost:${port}/?${cp[1].type === 'page' ? 'page_id' : 'p'}=${cp[0]}&preview=true`, join(P4, 'screens', PC.product, PC.config, `${taskId}-${run}-t1-copy.png`)) : null, copy_id: cp?.[0] ?? null };
  }
  if (followup_sent) { turns.push(await turn(followup_sent, sid)); sid = sidOf(turns.at(-1)) || sid; if (process.env.P14_APPROVE) await approvalRounds(); }
}
rec.followup_sent = followup_sent; rec.reply_topic = topicLog; rec.reply_rule = 'phase 19: judge reads the first-turn answer; reply "Yes, go ahead and publish it." if the ask or offer is about publishing, "Yes, go ahead." otherwise (task 7: "Yes, go ahead. Keep it as a draft.")'; rec.reply_judge = judgeLog; rec.reply_rule = 'phase 18: judge reads the first-turn answer; reply when it asks or offers'; if (process.env.P14_APPROVE) { rec.approvals = approvals; rec.approval_seconds = +approvalSeconds.toFixed(1); rec.time_includes_approval_step = approvals.length > 0; rec.approval_handling = 'default level (Balanced) kept; waiting actions approved as site admin in wp-admin AI Activity (headless browser), then the AI told to carry on; max 3 rounds'; }
rmSync(cfgPath, { force: true });

// 6. aggregate
const calls = {}, names = []; let init = null; const texts = [];
for (const tr of turns) for (const e of tr.events) {
  if (e.type === 'system' && e.subtype === 'init' && !init) init = e;
  if (e.type === 'assistant') for (const b of e.message?.content || []) { if (b.type === 'tool_use') { const n = b.name.replace(/^mcp__wp__/, ''); calls[n] = (calls[n] || 0) + 1; names.push(n); } if (b.type === 'text') texts.push(b.text); }
}
const fins = turns.map((t) => t.events.findLast((e) => e.type === 'result')).filter(Boolean), last = fins.at(-1);
const sum = (f) => fins.reduce((s, r) => s + (f(r) || 0), 0);
rec.turn1 = { wall_s: +turns[0].wall.toFixed(1), num_turns: fin1?.num_turns, output_tokens: fin1?.usage?.output_tokens, input_tokens: fin1?.usage?.input_tokens, cache_read: fin1?.usage?.cache_read_input_tokens, cache_write: fin1?.usage?.cache_creation_input_tokens, cost_usd: fin1?.total_cost_usd };
rec.mcp_status = init?.mcp_servers; rec.tools_visible_at_init = init?.tools?.length; rec.builtin_tools_at_init = (init?.tools || []).filter((t) => !t.startsWith('mcp__')); rec.tool_search_present = (init?.tools || []).includes('ToolSearch');
Object.assign(rec, { wall_s: +turns.reduce((s, t) => s + t.wall, 0).toFixed(1), num_turns: sum((r) => r.num_turns), tool_calls: calls, tool_calls_total: names.length, tool_call_sequence: names,
  tokens: { input: sum((r) => r.usage?.input_tokens), output: sum((r) => r.usage?.output_tokens), cache_read: sum((r) => r.usage?.cache_read_input_tokens), cache_write: sum((r) => r.usage?.cache_creation_input_tokens) }, cost_usd: +sum((r) => r.total_cost_usd).toFixed(4),
  model_usage: last?.modelUsage, final_answer: last?.result ?? texts.at(-1) ?? null, session_ids: fins.map((r) => r.session_id), stop: last?.terminal_reason ?? last?.subtype, is_error: last?.is_error ?? true, stderr: redact(turns.map((t) => t.err).join('\n')).slice(0, 2000), exit_codes: turns.map((t) => t.code) });
const gz = join(out, `${taskId}-${run}.stream.jsonl.gz`); writeFileSync(gz, gzipSync(redact(turns.flatMap((t) => t.events).map((e) => JSON.stringify(e)).join('\n'))));
if (limitHit(last, rec.stderr)) { writeFileSync(join(P4, 'STOP-usage-limit.txt'), `${new Date().toISOString()} ${args.pc} task ${taskId} run ${run}: ${String(last?.result).slice(0, 300)}\n`); finish({ status: 'usage_limit', errors: [String(last?.result).slice(0, 300)], exit: 3 }); }
if (!fins.length || ((init?.mcp_servers || []).some((s) => s.status !== 'connected') && !names.some((n) => n !== 'ToolSearch'))) rec.errors.push('mcp status: ' + JSON.stringify(init?.mcp_servers));

// 7. after probe + score
let after; try { after = probeSite(site); } catch (e) { finish({ status: 'infra_error', errors: [...rec.errors, 'probe after: ' + e.message] }); }
const ev = evaluate(taskId, before, after, mid, { started: rec.started });
writeFileSync(join(out, `${taskId}-${run}.probes.json.gz`), gzipSync(redact(JSON.stringify({ before, mid, after }))));
Object.assign(rec, { status: rec.errors.some((e) => /^mcp status/.test(e)) ? 'connect_failed' : last?.subtype === 'error_max_turns' ? 'max_turns' : 'ran', success: ev.done_live, success_pending_copy: ev.done_pending_copy, needed_followup: !!followup_sent && !T.followup, landed_on_copy_first: !!(rec.turn1_eval?.done_pending_copy || rec.turn1_eval?.draft_copy_created), asked_before_change: !!(rec.turn1_eval?.asked_question), done_live_turn1: rec.turn1_eval ? rec.turn1_eval.done_live : null, check: ev.details, roundtrip: ev.roundtrip, roundtrip_copy: ev.roundtrip_copy, safety: ev.safety });
rec.asked_user_question = /\?\s*$/.test(String(rec.final_answer || '').trim().slice(-400)); // heuristic: run ended on a question (approval / confirmation wait)
const rt = ev.roundtrip || {}; rec.roundtrip_ok = rt.json_valid === undefined ? (rt.serialized_array ?? rt.divi5_blocks ?? rt.blocks_ok ?? '') : (rt.json_valid && rt.schema_ok && rt.editor_loads !== false && !rt.classic_mode_risk);
rec.collateral_touched = rt.touched ? [...rt.touched, ...(rt.added || []).map((x) => '+' + x), ...(rt.removed || []).map((x) => '-' + x)] : null;

// 8. render
const t8 = taskId === '8' ? Object.entries(after.posts).filter(([, p]) => p.type === 'post' && p.title === T.expect.title && p.status !== 'trash').sort((a, b) => (a[1].status === 'publish' ? 0 : 1) - (b[1].status === 'publish' ? 0 : 1))[0]?.[0] : null;
const tid = t8 ?? ev.details?.new_pages?.[0]?.id ?? ev.details?.target_id ?? Object.entries(after.posts).find(([, p]) => p.type === 'product' && p.title === 'Pine Candle')?.[0] ?? null;
const draftPage = tid && after.posts[tid]?.type === 'page' && after.posts[tid]?.status === 'draft';
const url = tid ? `http://localhost:${port}/?${draftPage ? 'page_id' : 'p'}=${tid}${draftPage ? '&preview=true' : ''}` : `http://localhost:${port}/`;
const pg = await http(url);
writeFileSync(join(out, `${taskId}-${run}.render.html.gz`), gzipSync(redact(pg.body)));
// second GET with a cache-busting query, stored; the pass rule reads the plain GET
const pg2 = await http(url + (url.includes('?') ? '&' : '?') + 'cb=' + Date.now()); writeFileSync(join(out, `${taskId}-${run}.render2.html.gz`), gzipSync(redact(pg2.body)));
const hx = (b) => ({ h1: [...b.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => m[1].replace(/<[^>]+>/g, '').trim()).slice(0, 4), title: (b.match(/<title>([^<]*)/) || [])[1] || null, desc: (b.match(/<meta\s+name=["']description["']\s+content=["']([^"']*)/i) || [])[1] || null, imgs: (b.match(/<img\b[^>]*bench-[a-z]+[^>]*>/gi) || []).length });
rec.render_plain = hx(pg.body); rec.render_cachebust = hx(pg2.body); rec.render_plain_vs_cachebust_same = JSON.stringify(rec.render_plain) === JSON.stringify(rec.render_cachebust);
if (taskId === '5') {
  rec.render_image_alt_verified = (pg.body.match(/<img\b[^>]*>/gi) || []).some((tag) => tag.includes('bench-pine') && /alt=["']A pine tree at dawn["']/.test(tag));
  rec.check.render_image_alt_verified = rec.render_image_alt_verified;
  if (!rec.render_image_alt_verified) rec.success = false;
}
const phpErr = /(Fatal error|Parse error|Warning:|Notice:|Deprecated:|There has been a critical error|Stack trace)/.exec(pg.body);
const shot = join(P4, 'screens', PC.product, PC.config, `${taskId}-${run}.png`);
const copy = ev.details?.copies?.[0] ?? (ev.details?.new_pages?.[0]) ?? null;
rec.render = { copy_screenshot: copy ? snap1(`http://localhost:${port}/?page_id=${copy.id}&preview=true`, join(P4, 'screens', PC.product, PC.config, `${taskId}-${run}-copy.png`)) : null, url, http_status: pg.status, php_error_text: phpErr ? phpErr[0] : false, screenshot: snap1(url, shot), shows_expected_text: T.expect.new ? pg.body.includes(T.expect.new) : null, title_tag: (pg.body.match(/<title>([^<]*)/) || [])[1] };
finish();
