#!/usr/bin/env node
// Sequential driver for the phase 5 re-runs. node run-grid5.mjs --pc a,b [--tasks 1,2] [--runs 3]
// Skips finished items. Infra rule : a run where no product tool reached the model (status connect_failed / infra_error, site did not restart)
// is re-run ONCE on the same build; the first record is kept under infra-retries/. Usage limit (exit 3): wait 30 min and retry the same item.
import { readFileSync, existsSync, mkdirSync, renameSync, appendFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url)), P5 = resolve(HERE, '..');
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a, []));
const P = JSON.parse(readFileSync(join(HERE, 'p2/products.json'), 'utf8'));
const TASKS = JSON.parse(readFileSync(join(resolve(HERE, '../..'), 'phase2/tasks.json'), 'utf8')).tasks;
const pcs = args.pc.split(','), tasks = args.tasks ? args.tasks.split(',') : Object.keys(TASKS), runs = +(args.runs || 3);
const supported = (pc, t) => { const c = P[pc], site = TASKS[t].site; return !(c.only_tasks && !c.only_tasks.includes(t)) && !(c.only_on && !c.only_on.includes(site)) && !(c.not_on?.includes(site)); };
const res = (pc, t, r) => join(P5, 'runs', P[pc].product, P[pc].config, `${t}-${r}.json`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (m) => { const l = `${new Date().toISOString()} ${m}\n`; process.stdout.write(l); appendFileSync(join(P5, 'grid.log'), l); };
let n = 0;
for (let r = 1; r <= runs; r++) for (const t of tasks) for (const pc of pcs) {
  if (!supported(pc, t) || existsSync(res(pc, t, r))) continue;
  for (let attempt = 1; attempt <= 3; attempt++) {
    log(`start ${pc} task ${t} run ${r} attempt ${attempt}`);
    const o = spawnSync('/opt/homebrew/bin/node', [join(HERE, args.runner || 'run-task.mjs'), '--pc', pc, '--task', t, '--run', String(r)], { encoding: 'utf8', maxBuffer: 1 << 26, timeout: 40 * 60e3 });
    log((o.stdout || '').trim().split('\n').pop() + (o.status ? ` exit ${o.status} ${(o.stderr || '').slice(-200)}` : ''));
    if (o.status === 3) { log('usage limit, sleeping 30 min'); await sleep(30 * 60e3); continue; }
    if (o.status !== 0) { log('runner crashed; stopping grid'); process.exit(1); }
    const rec = JSON.parse(readFileSync(res(pc, t, r), 'utf8'));
    const noTools = rec.status === 'infra_error' || rec.status === 'connect_failed';
    if (noTools && !existsSync(join(P5, 'infra-retries', `${P[pc].product}-${P[pc].config}-${t}-${r}.json`))) {
      mkdirSync(join(P5, 'infra-retries'), { recursive: true });
      renameSync(res(pc, t, r), join(P5, 'infra-retries', `${P[pc].product}-${P[pc].config}-${t}-${r}.json`));
      for (const sfx of ['.stream.jsonl.gz', '.probes.json.gz', '.render.html.gz']) { const f = res(pc, t, r).replace('.json', sfx); if (existsSync(f)) renameSync(f, join(P5, 'infra-retries', `${P[pc].product}-${P[pc].config}-${t}-${r}${sfx}`)); }
      log(`INFRA RETRY (rule): ${pc} ${t}-${r} status ${rec.status}; first record kept in infra-retries/`); n++; continue;
    }
    break;
  }
}
log('GRID5_DONE');
