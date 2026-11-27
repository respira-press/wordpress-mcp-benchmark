import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { evaluate } from './check-task.mjs';
const B = process.env.BENCH_DIR;
const set = JSON.parse(readFileSync('../final-set-p19.json')); const out = [];
for (const p of set.filter((x) => x.task === '10')) {
  const path = `${B}/${p.raw}`, pf = path.replace(/\.json$/, '.probes.json.gz'); const r = JSON.parse(readFileSync(path));
  const row = { product: p.product, config: p.config, task: '10', run: p.run, published: p.success, raw: p.raw };
  if (r.status !== 'ran' || !existsSync(pf)) { row.final = p.success; row.note = 'not rescored'; out.push(row); continue; }
  const { before, mid, after } = JSON.parse(gunzipSync(readFileSync(pf)));
  const ev = evaluate('10', before, after, mid, { started: r.started });
  row.final = !!ev.done_live; row.exact = ev.details.original_restored_exact; row.turn1_changed = ev.details.turn1_live_changed; row.copy_created = ev.details.turn1_copy_created; row.leftover = ev.details.leftover_copies; out.push(row);
}
writeFileSync('../a5-task10.json', JSON.stringify(out, null, 1));
const ch = out.filter((o) => o.final !== o.published);
console.log('task10 runs', out.length, 'changes', ch.map((c) => `${c.product}/${c.config} 10-${c.run} ${c.published}->${c.final}`));
