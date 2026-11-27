import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { evaluate } from './check-task.mjs';
const B = process.env.BENCH_DIR;
const path = `${B}/${process.argv[2]}`; const r = JSON.parse(readFileSync(path)); const { before, mid, after } = JSON.parse(gunzipSync(readFileSync(path.replace(/\.json$/, '.probes.json.gz'))));
const ev = evaluate('10', before, after, mid, { started: r.started }); console.log(JSON.stringify({ final: !!ev.done_live, details: ev.details }));
