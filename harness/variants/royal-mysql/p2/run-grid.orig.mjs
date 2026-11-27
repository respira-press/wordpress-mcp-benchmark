#!/usr/bin/env node
/**
 * Resumable full grid. node scripts/p2/run-grid.mjs [--runs 3] [--tasks 1,2,..] [--pc a,b] [--dry]
 * Queue order: run index -> task -> product/config (round-robin by task so partial results stay comparable).
 * Skips items whose result file exists (status != usage_limit/infra_error). Progress: phase2/progress.json.
 * Usage limit / 429: waits until the reset time in the message (else 30 min), then retries the same item.
 */
import { readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url)), BENCH = resolve(HERE, '../..');
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]] : a, []));
const P = JSON.parse(readFileSync(join(HERE, 'products.json'), 'utf8')), TASKS = JSON.parse(readFileSync(join(BENCH, 'phase2/tasks.json'), 'utf8')).tasks;
const runs = +(args.runs || 3), tasks = (args.tasks ? String(args.tasks).split(',') : Object.keys(TASKS)), pcs = args.pc ? String(args.pc).split(',') : Object.keys(P);
const supported = (pc, t) => { const c = P[pc], site = TASKS[t].site; return !(c.only_tasks && !c.only_tasks.includes(t)) && !(c.only_on && !c.only_on.includes(site)) && !(c.not_on?.includes(site)); };
const queue = []; for (let r = 1; r <= runs; r++) for (const t of tasks) for (const pc of pcs) if (supported(pc, t)) queue.push({ pc, t, r });
const resFile = (q) => join(BENCH, 'phase2/runs', P[q.pc].product, P[q.pc].config, `${q.t}-${q.r}.json`);
const key = (q) => `${q.pc}|${q.t}|${q.r}`;
if (tasks.some((t) => !TASKS[t]) || pcs.some((pc) => !P[pc]) || !Number.isInteger(runs) || runs < 1) throw new Error('Invalid task, product/config or run count');
const progFile = join(BENCH, 'phase2/progress.json');
const prog = existsSync(progFile) ? JSON.parse(readFileSync(progFile, 'utf8')) : { items: {}, waits: [] };
const finished = (q) => { if (!existsSync(resFile(q))) return false; try { const s = JSON.parse(readFileSync(resFile(q), 'utf8')).status; return !['usage_limit', 'infra_error'].includes(s) || (prog.items[key(q)]?.attempts ?? 0) >= 2; } catch { return false; } };
const save = (cur) => { const done = queue.filter(finished).length; Object.assign(prog, { total: queue.length, done, remaining: queue.length - done, current: cur ?? null, updated: new Date().toISOString() }); writeFileSync(progFile, JSON.stringify(prog, null, 2)); };
console.log(`queue ${queue.length}, finished ${queue.filter(finished).length}`);
if (args.dry) process.exit(0);
const lock = join(BENCH, 'phase2/grid.lock');
if (existsSync(lock)) {
  const pid = Number(readFileSync(lock, 'utf8'));
  let alive = false; try { process.kill(pid, 0); alive = true; } catch {}
  if (alive) throw new Error(`Grid already running with PID ${pid}`);
  rmSync(lock);
}
writeFileSync(lock, String(process.pid), { flag: 'wx' });
process.on('exit', () => rmSync(lock, { force: true }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function waitMs(msg) {
  const m = String(msg).match(/resets?\s+(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i); let ms = 30 * 60e3;
  if (m) { const d = new Date(); let h = +m[1]; if (m[3]) h = (h % 12) + (m[3].toLowerCase() === 'pm' ? 12 : 0); d.setHours(h, +(m[2] || 0), 0, 0); if (d < new Date()) d.setDate(d.getDate() + 1); ms = Math.max(60e3, d - Date.now() + 120e3); }
  return Math.min(ms, 6 * 3600e3);
}
prog.started ??= new Date().toISOString();
for (const q of queue) {
  if (finished(q)) continue;
  for (let tries = 0; tries < 12; tries++) {
    save(key(q)); prog.items[key(q)] = { ...(prog.items[key(q)] || {}), attempts: (prog.items[key(q)]?.attempts ?? 0) + (tries === 0 ? 1 : 0), started: new Date().toISOString() };
    rmSync(join(BENCH, 'phase2/STOP-usage-limit.txt'), { force: true });
    const r = spawnSync('node', [join(HERE, '../run-task.mjs'), '--pc', q.pc, '--task', q.t, '--run', String(q.r)], { encoding: 'utf8', maxBuffer: 1 << 26, timeout: 40 * 60e3 });
    if (r.stdout) process.stdout.write(r.stdout);
    if (r.stderr) process.stderr.write(r.stderr);
    if (r.error || (r.status !== 0 && r.status !== 3)) {
      prog.items[key(q)].runner_error = String(r.error?.message || `exit ${r.status}`).slice(0, 500);
      save(key(q) + ' (runner failed; restart to retry)');
      process.exitCode = 1;
      throw new Error(`Runner failed at ${key(q)}; see log`);
    }
    if (r.status === 3) {
      const msg = existsSync(join(BENCH, 'phase2/STOP-usage-limit.txt')) ? readFileSync(join(BENCH, 'phase2/STOP-usage-limit.txt'), 'utf8') : '';
      const ms = waitMs(msg); prog.waits.push({ at: new Date().toISOString(), item: key(q), wait_min: Math.round(ms / 60e3), msg: msg.slice(0, 200) }); rmSync(resFile(q), { force: true }); save(key(q) + ' (waiting for usage reset)');
      console.log(`usage limit at ${key(q)}, sleeping ${Math.round(ms / 60e3)} min`); await sleep(ms); continue;
    }
    break;
  }
  prog.items[key(q)] = { ...(prog.items[key(q)] || {}), finished: new Date().toISOString(), status: existsSync(resFile(q)) ? JSON.parse(readFileSync(resFile(q), 'utf8')).status : 'no_result' }; save(null);
  spawnSync('node', [join(HERE, 'summarize.mjs')], { stdio: 'ignore' });
}
save(null); console.log('GRID_DONE', JSON.stringify({ total: prog.total, done: prog.done }));
