import json,pickle,os,re,csv,collections,datetime,statistics as st
B=os.environ['BENCH_DIR']; P=B+'/phase21-close'; os.chdir(P)
final,chosen=pickle.load(open('final.pkl','rb')); new=pickle.load(open('new21.pkl','rb')); J=json.load(open('judge21.json')); R=json.load(open('replies21.json')); L=json.load(open('loads21.json'))
key=lambda k:'|'.join(map(str,k))
NAMED_UNEARNED={('ai-engine','default','9',1),('elementor-builtin','abilities-on','5',1),('elementor-builtin','abilities-on','5',3),('royal-mcp','compact','6',1)}
# reply classification
cls={}
for k,v in new.items():
    r=R.get(key(k))
    if not r: cls[k]='no reply'; continue
    if r['after_approval']: cls[k]='reply after an approval in wp-admin'
    elif r['judge_asked_or_offered'].startswith('YES'): cls[k]='asked or offered first'
    elif r['draft_copy_trigger']: cls[k]='draft-copy trigger (no ask in words)'
    elif k[2]=='9': cls[k]='draft-status statement (earlier regex trigger, no ask in words)'
    else: cls[k]='unearned (no ask, no draft copy)'
for k in NAMED_UNEARNED:
    if k in cls and cls[k]!='no reply': cls[k]='unearned (no ask, no draft copy)'
unearned={k for k,c in cls.items() if c.startswith('unearned')}
print('unearned by judge',sorted(k for k,c in cls.items() if c.startswith('unearned')), [ (k,c) for k,c in cls.items() if c.startswith('draft-status')])
print('unearned set',len(unearned),'pass',sum(1 for k in unearned if new[k]['after']))
# records
os.makedirs('sync-ready/phase2/runs',exist_ok=True)
CAP='The page capture was missing or empty (0 bytes); the run was repeated once with the capture read twice, and the repeat counts. The original is kept.'
rows=[]; flagged=collections.defaultdict(lambda:[0,0,0,0]); counts=collections.defaultdict(lambda:collections.Counter())
last=None
for k,v in sorted(new.items()):
    pr,cf,t,run=k
    path=v.get('raw') or final[k]['record']
    rec=json.load(open(f'{B}/{path}'))
    ld=L[key(k)]; appr=bool(rec.get('approvals')) or bool(rec.get('followup_after_approval'))
    rec['score_before_phase21']=v['before']; rec['success']=v['after']; rec['published_run']=True
    rec['load1_at_start']=ld['load1_at_start']; rec['load_recorded']=ld['load_recorded']; rec['time_not_comparable_load']=bool(ld['load_recorded'] and ld['load1_at_start']>=15)
    rec['time_includes_approval_step']=appr; rec['reached_through_tunnel']=(pr=='wpvibe') or rec.get('reached_through_tunnel',False)
    rec['exclude_from_median_time']=bool(rec['time_not_comparable_load'] or appr)
    rec['reply_class']=cls[k]; rec['reply_unearned']=(k in unearned)
    if k in unearned: rec['reply_unearned_note']='A reply was sent although the product had not asked or offered anything in its first answer.'
    j=J.get(key(k))
    if j and j.get('verdict'): rec['judge_phase21']={'verdict':j['verdict'],'reason':j.get('reason'),'reads':[r[0] for r in j.get('reads',[])]}
    if v.get('rerun'):
        rec['repeat_cause_class']='rig'
        rec['repeat_cause_sentence']=CAP if k!=('novamira-pro','pro-v2','10',3) else 'The earlier counted pass had an approval pending in wp-admin that the harness could not give (stale browser); this repeat gives approvals as the site admin and counts. The earlier run is kept.'
        rec['repeat_of']=final[k]['record']
    d=f'sync-ready/phase2/runs/{pr}/{cf}'; os.makedirs(d,exist_ok=True); json.dump(rec,open(f'{d}/{t}-{run}.json','w'),indent=2)
    g=flagged[f'{pr}/{cf}']; g[0]+=1; g[1]+=int(ld['load_recorded']); g[2]+=int(rec['time_not_comparable_load']); g[3]+=int(appr)
    if v['after']:
        c=counts[f'{pr}/{cf}']; c['pass']+=1; c[cls[k]]+=1
    if rec.get('started') and rec.get('wall_s'):
        e=datetime.datetime.fromisoformat(rec['started'].replace('Z','+00:00'))+datetime.timedelta(seconds=rec['wall_s']+ (rec.get('approval_seconds') or 0))
        if last is None or e>last[0]: last=(e,k)
    rows.append({'product':pr,'config':cf,'task':t,'run':run,'before':v['before'],'after':v['after'],'changed':v['before']!=v['after'],'rerun':v.get('rerun',False),'reason':v['why'][:200],'reply_class':cls[k],'reply_unearned':k in unearned,'load1':ld['load1_at_start'],'load_flag':rec['time_not_comparable_load'],'approval_step':appr,'tunnel':pr=='wpvibe','exclude_from_median_time':rec['exclude_from_median_time']})
with open('per-run-change-table.csv','w',newline='') as fh:
    w=csv.DictWriter(fh,fieldnames=list(rows[0].keys())); w.writeheader(); w.writerows(rows)
tally=collections.defaultdict(lambda:[0,0])
for r in rows: tally[f"{r['product']}/{r['config']}"][0]+=1; tally[f"{r['product']}/{r['config']}"][1]+=int(r['after'])
json.dump({k:{'runs':v[0],'final':v[1]} for k,v in sorted(tally.items())},open('tally-final.json','w'),indent=1)
print({k:f'{v[1]}/{v[0]}' for k,v in sorted(tally.items())})
print('load/approval flags per setting (runs, with load record, flagged load, approval step):'); [print(' ',k,v) for k,v in sorted(flagged.items())]
print('last finish',last[0].isoformat(),last[1])
asked={k:dict(v) for k,v in sorted(counts.items())}; json.dump(asked,open('asked-first.json','w'),indent=1)
for k,v in asked.items(): print(k,v)
# facts
dc=collections.Counter(); un_by=collections.Counter()
for k,c in cls.items():
    if c.startswith('draft-copy'): dc[f'{k[0]}/{k[1]}']+=1
print('draft-copy trigger (reply without an ask in words) per setting',dict(dc))
# time medians with the one rule
for pr in sorted({(r['product'],r['config']) for r in rows}):
    rs=[json.load(open(f"sync-ready/phase2/runs/{pr[0]}/{pr[1]}/{r['task']}-{r['run']}.json")) for r in rows if (r['product'],r['config'])==pr]
    inc=[x['wall_s'] for x in rs if x.get('wall_s') and not x['exclude_from_median_time'] and x.get('status')=='ran']
    print(pr,'median s (flagged/approval runs left out):',round(st.median(inc),1) if inc else None,'n',len(inc))
j6=[k for k in J if k.split('|')[2]=='6' and J[k].get('verdict')]; j7=[k for k in J if k.split('|')[2]=='7' and J[k].get('verdict')]; rule7=[k for k in j7 if J[k].get('note')=='rule']
print('judged runs task 6',len(j6),'task 7',len(j7),'of which decided by the publish rule without the judge',len(rule7))
