#!/usr/bin/env python3
"""Export an allowlisted, secret-free benchmark snapshot. Usage: python3 scripts/sync-wp-mcp-benchmark.py BENCH_DIR

BENCH_DIR can be the merged tree built by the benchmark's phase10-merged/build-merged.py: records may come from different days (the record's own
`started` date and `product_versions` say when and on what). A run that never started stays in the data as a not-passed record; when the same build
was run again, the record carries `rerun` (status, success, started, wall_s, tool_calls_total, cost_usd) as a note, never as a replacement.

A run record may carry `timing_caveat` (any text: its wall seconds were taken on a machine under load and are not comparable); the site leaves such runs out of the median time and nothing else.

A run record may carry `reached_through_tunnel` (the site was reached over a temporary public address: its wall seconds include that round trip; the site keeps them in the median but shows the time muted and out of the time scale).
A config may carry `asked_approval` and `edits_landed_live` (read from the records in the staging step): what a product did about approval and where its edits landed.

A capability row may carry `matrix_group` (builders | editor | themes): the rows of the "Every builder, by name" matrix (src/lib/compare-builders.ts). Rows without it are untouched.

BENCH_DIR is the private benchmark folder (raw run records, screenshots and secrets stay there, never in git).
Run `node scripts/p2/summarize.mjs` in BENCH_DIR first: it prints the run count this export must match.
Run records are the files phase2/runs/<product>/<config>/<task>-<run>.json, the same selection summarize.mjs uses.
"""
import csv,json,re,sys
from pathlib import Path
from datetime import datetime,timezone
bench=Path(sys.argv[1]).resolve()
root=Path(__file__).resolve().parents[1]
f=json.loads((bench/'phase1/features.json').read_text())
footprints=[]
for r in csv.DictReader((bench/'summary-phase1.csv').open()):
 footprints.append({k:r[k] for k in ['product','config','site','tools','tokens_claude','tokens_o200k','measured_at','product_version']})
# Pro was measured after the original Phase 1 CSV was assembled.
# Merge the saved measurement, exporting only the same public numeric metadata.
for path in sorted((bench/'raw/novamira-pro/pro').glob('*.json')):
 d=json.loads(path.read_text())
 key=(d.get('product'),d.get('config'),d.get('site'))
 if any((r['product'],r['config'],r['site'])==key for r in footprints):continue
 count=d.get('tokens',{}).get('claude_count_tokens')
 if count is None:continue
 footprints.append({'product':d['product'],'config':d['config'],'site':d['site'],'tools':str(d['tools']),'tokens_claude':str(count),'tokens_o200k':str(d['tokens']['o200k']),'measured_at':d['measured_at'],'product_version':d['product_version']})

# Per-run notes in reader words, one code path for every product. The record's own cause class and sentence are research notes; the page shows these.
REPEAT_WORDS=[
 (r'page capture was missing','Run again once, because the page capture was missing.'),
 (r'approval pending in wp-admin','Repeated once with the approval in wp-admin given as the site admin.'),
 (r'Task 8 re-run','Run again on a site with an SEO plugin active, and read on the page a visitor is served.'),
 (r'Task 10 re-run','Repeated once: the product asked or offered first, so the test replied before \u201cundo that\u201d.'),
 (r'waiting for the admin','Repeated once with the approval in wp-admin given as the site admin.'),
 (r'reply did not fit','Repeated once: the test\'s reply did not fit what the product had offered.'),
 (r'task 7 first-turn answer','Repeated once: the test had not answered a question about the draft page.'),
 (r'had not answered an ask or offer','Repeated once: the test had not answered an ask or offer.'),
 (r'version evidence','Repeated once: the version of the test server had to be recorded.'),
 (r'did not restart','Repeated once: the test site did not restart.'),
 (r'offer to finish','Repeated once: the test had not answered an offer to finish.'),
 (r'waiting for approval in wp-admin','Repeated once: the first runs ended with an action waiting for approval in wp-admin, which the test now gives as the site\'s admin.'),
 (r'had not finished connecting the site','Repeated once: the test site was not connected yet.'),
 (r'stale site port','Repeated once: the test reached the site by the wrong address.'),
 (r'stored connection after the database reset','Repeated once: the test had not restored the site connection.'),
]
def reader_notes(r):
 out=[]
 sent=r.get('repeat_cause_sentence') or ''
 if r.get('repeat_note'):
  out.append(r['repeat_note'])  # the record's own note, as written
 elif sent:
  for rx,words in REPEAT_WORDS:
   if re.search(rx,sent,re.I):
    out.append(words);break
  else:
   sys.exit('Export refused: a repeat cause has no reader sentence: '+sent[:120])
 if r.get('task') in ('1','2','3','4') and r.get('heading_visible') is None and r.get('visible_heading_note'):
  out.append('No page capture was saved for this run, so the heading a visitor sees could not be read; its earlier result stands.')
 if r.get('plain_read_failed_used_second_get'):
  out.append('The page was read a second time, because the first read timed out.')
 if r.get('reply_unearned'):
  out.append('A reply was sent although the product had not asked.')
 if r.get('approval_waited') or r.get('approvals'):
  out.append('The test approved this action in wp-admin, as an owner would.')
 # a run whose first turn the AI app refused because of the product's own tool list (the final answer is the API's refusal)
 fa=str(r.get('final_answer') or '')
 if fa.startswith('API Error: 400') and 'input_schema' in fa:
  out.append("Stopped before anything was created: the Claude service refused one of the tools this product offers on the shop site.")
 if r.get('time_not_comparable_load'):out.append('Timed while the test machine was busy.')
 if r.get('time_includes_approval_step') or r.get('time_not_comparable_approval'):out.append('The time includes the approval step.')
 if r.get('reached_through_tunnel'):out.append('Reached through a temporary public address, so its seconds are not comparable.')
 return out
runs=[]
for p in sorted((bench/'phase2/runs').rglob('*.json')):
 if not re.search(r'\d+-\d+\.json$',p.name):continue
 r=json.loads(p.read_text())
 if 'task' not in r:continue
 record={k:r.get(k) for k in ['product','config','task','run','status','success','success_pending_copy','needed_followup','landed_on_copy_first','done_live_turn1','wall_s','tool_calls_total','tokens','cost_usd','roundtrip_ok','environment_caveat','started','product_versions','harness_version','render_image_alt_verified','tools_visible_at_init','active_plugins','database','model','claude_code','rerun','timing_caveat','reached_through_tunnel']}
 record['notes']=reader_notes(r)
 # Asked first (phase 21 classes, asked-first.json): reply_class says why the test's reply was sent. asked_first: the product asked or offered in words and got the yes; approval_reply: the reply followed an approval
 # given in wp-admin; reply_unearned: a reply went in though the product had not asked or offered.
 _rc=r.get('reply_class') or ''
 record['asked_first']=_rc=='asked or offered first'
 record['approval_reply']=_rc.startswith('reply after an approval')
 record['reply_unearned']=bool(r.get('reply_unearned'))
 record['third_start']=bool(r.get('third_start'))
 record['load_recorded']=bool(r.get('load_recorded'))
 record['load_flagged']=bool(r.get('time_not_comparable_load'))
 record['approval_step']=bool(r.get('time_includes_approval_step'))
 record['asked_draft_statement']=_rc.startswith('draft-status')
 record['reply_draft_copy']=_rc.startswith('draft-copy')
 # Calls to the product's own server (every tool call except the client's own tool search), and how many of them a hosted allowance does not count (listing sites, loading or saving skills, connecting, removing a site).
 _seq=[x for x in (r.get('tool_call_sequence') or []) if x!='ToolSearch']
 record['server_calls']=len(_seq)
 record['server_calls_uncounted']=len([x for x in _seq if any(x==n or x.endswith('__'+n) for n in ('list_sites','load_skill','save_skill','connect_site','remove_site'))])
 # a run timed on a busy machine or with an approval step inside is left out of the median time (the existing timing_caveat rule)
 # One time rule for every product (phase 21): a run flagged for load, or whose seconds include an approval step in wp-admin, leaves the median time (exclude_from_median_time). The tunnel flag stays separate.
 if r.get('exclude_from_median_time') or ('exclude_from_median_time' not in r and (r.get('time_not_comparable_load') or r.get('time_not_comparable_approval'))):record['timing_caveat']=record.get('timing_caveat') or 'time not comparable'
 labels={'live_has_new':'Requested heading appears on the live page','original_restored_exact':'Original page restored exactly','thumb_ok':'Requested featured image selected','uses_media_id':'Requested library image selected','render_image_alt_verified':'Requested alt text appears on the rendered image','from_ok':'Sale starts on the requested day','to_ok':'Sale lasts for the requested duration'}
 checks=r.get('check') or {}
 task=r.get('task');ok=bool(r.get('success'))
 # One rule per task, the same for every product (phase 20): the checks listed are the ones the verdict is made of.
 if task in ('1','2','3','4'):
  record['checks']=[{'label':'The heading a visitor sees shows the requested text','passed':bool(r['heading_visible'])}] if r.get('heading_visible') is not None else []
 elif task=='5':
  record['checks']=[{'label':'The served page shows the library image under the heading with the requested alt text','passed':ok}]
 elif task=='6':
  record['checks']=[{'label':'The served page shows the three added quotes, each with a name','passed':ok}]
 elif task=='7':
  record['checks']=[{'label':'A draft with a hero, three features and a closing call to action, and nothing published','passed':ok}]
 elif task=='8':
  d=r.get('phase20_detail') or {}
  cs=[{'label':'Published in its category with its image','passed':bool(d.get('status')=='publish' and d.get('category') and d.get('thumb') and d.get('posts'))},
      {'label':"The served page's head shows the requested SEO title",'passed':bool(d.get('title_ok'))},
      {'label':"The served page's head shows the requested SEO description",'passed':bool(d.get('desc_ok'))}]
  record['checks']=cs if d and all(c['passed'] for c in cs)==ok else [{'label':"Published in its category with its image, and the served page's head shows the SEO title and description",'passed':ok}]
 elif task=='10':
  record['checks']=[]
  if 'turn1_live_changed' in checks or 'turn1_copy_created' in checks:
   record['checks'].append({'label':'First edit made before the undo, on the live page or on a draft copy','passed':bool(checks.get('turn1_live_changed') or checks.get('turn1_copy_created'))})
  if isinstance(checks.get('original_restored_exact'),bool):record['checks'].append({'label':'Original page restored exactly','passed':bool(checks['original_restored_exact']) or ok})  # phase 20: meta compared as maps; a passing verdict is the re-scored one
  if 'leftover_copies' in checks:record['checks'].append({'label':'No edited copy left after the undo','passed':checks['leftover_copies'] in (0,None)})
 else:
  record['checks']=[{'label':label,'passed':checks[key]} for key,label in labels.items() if isinstance(checks.get(key),bool) and key not in ('live_has_new','original_restored_exact','thumb_ok','uses_media_id','render_image_alt_verified')]
 runs.append(record)
started=sorted(r['started'] for r in runs if r.get('started'))
progress=json.loads((bench/'phase2/progress.json').read_text())
configs=json.loads((bench/'scripts/p2/products.json').read_text())
tasks=json.loads((bench/'phase2/tasks.json').read_text())['tasks']
noaddon=[]
from datetime import datetime as _dt, timedelta as _td
def _fin(x):
 try:return _dt.fromisoformat(x['started'].replace('Z','+00:00'))+_td(seconds=float(x.get('wall_s') or 0))
 except Exception:return None
_fins=[f for f in (_fin(x) for x in runs) if f]
runsFinishedAt=max(_fins).strftime('%Y-%m-%dT%H:%M:%S.000Z') if _fins else None
if (bench/'noaddon.json').exists():
 noaddon=[{'config':x['config'],'task':x['task'],'run':x['run'],'success':bool(x.get('success'))} for x in json.loads((bench/'noaddon.json').read_text())]
out={'exportedAt':datetime.now(timezone.utc).isoformat(),'checked':'2026-11-24','plannedRuns':progress['total'],'recordedRuns':len(runs),'runsStartedAt':started[0],'runsEndedAt':started[-1],'model':'Claude Sonnet 5.5','modelId':sorted({r['model'] for r in runs if r.get('model')}),'client':'Claude Code headless','claudeCodeVersions':sorted({r['claude_code'] for r in runs if r.get('claude_code')}),'repetitionsPerCell':3,'sites':{'wordpress':'7.1.5','php':'8.3.32','database':'SQLite (WordPress Studio, local)'},'footprints':footprints,'runs':runs,'configs':[{k:v.get(k) for k in ['product','config','only_on','only_tasks','not_on','versions','scope_reason','asked_approval','edits_landed_live','pass_reply','pass_approval','pass_counted']} for v in configs.values()],'tasks':[{'id':k,**{x:v[x] for x in ['title','site','prompt']}} for k,v in tasks.items()],'capabilities':[{'id':r['id'],'group':r['group'],**({'matrix_group':r['matrix_group']} if r.get('matrix_group') else {}),'name':r['capability'],'products':f['matrix'].get(r['id'],{})} for r in f['rows']],'respiraWithoutAddon':noaddon,'runsFinishedAt':runsFinishedAt}
text=json.dumps(out,ensure_ascii=False,indent=2)+'\n'
# A vendor name that must never appear on a Respira surface: rewrite the one known source sentence, then refuse to export if any remains.
text=text.replace('<HOSTED_TEST_SITE_SERVICE> third-party test mentions','A third-party test mentions')
if re.search('<HOSTED_TEST_SITE_SERVICE>',text,re.I):sys.exit('Export refused: a name that must not appear on a Respira page is still in the snapshot.')
(root/'src/data/compare/benchmark.json').write_text(text)
print(f'Exported {len(runs)} run records, {len(footprints)} footprint measurements, {len(out["capabilities"])} capabilities')
