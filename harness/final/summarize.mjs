import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const bench = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]);
const records = walk(join(bench, 'phase2/runs')).filter((f) => /\d+-\d+\.json$/.test(f)).map((f) => JSON.parse(readFileSync(f))).sort((a,b) => `${a.product}/${a.config}`.localeCompare(`${b.product}/${b.config}`) || +a.task - +b.task || a.run - b.run);
const cols = ['product','config','task','run','status','success','success_pending_copy','needed_followup','landed_on_copy_first','asked_before_change','wall_s','num_turns','tool_calls_total','cost_usd','roundtrip_ok','database','environment_caveat','harness_version'];
const quote = (v) => `"${String(v ?? '').replaceAll('"','""')}"`;
writeFileSync(join(bench, 'phase2/results-current.csv'), [cols.join(','), ...records.map((r) => cols.map((c) => quote(r[c])).join(','))].join('\n') + '\n');
const groups = {};
for (const r of records) { const k = `${r.product}/${r.config}`; const g = groups[k] ??= { n:0, success:0, pending:0, followups:0, cost:0 }; g.n++; g.success += +!!r.success; g.pending += +!!r.success_pending_copy; g.followups += +!!r.needed_followup; g.cost += r.cost_usd || 0; }
writeFileSync(join(bench, 'phase2/results-current.json'), JSON.stringify({ updated: new Date().toISOString(), caveat: 'Preliminary, incomplete grid. Some tasks require manual visual review. Royal uses SQLite; draft creation task 7 uses success to mean saved as draft.', groups, count: records.length }, null, 2));
console.log(JSON.stringify({ count: records.length, groups }, null, 2));
