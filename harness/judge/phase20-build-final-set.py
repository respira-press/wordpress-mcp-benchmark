import json,glob,re,os,gzip,csv,collections,shutil
from rule import *
B=os.environ['BENCH_DIR']; P=B+'/phase20-one-rule'
os.chdir(P)
base={(o['product'],o['config'],o['task'],o['run']):o for o in json.load(open('rescore-A.json'))}
newrecs=json.load(open('new-records.json')); t10=json.load(open('new-task10.json'))
CFGMAP={('respira','focus-on'):'npm-stdio-focus-on',('respira','focus-off'):'npm-stdio-focus-off',('respira','focus-on-noaddon'):'npm-stdio-focus-on-noaddon',('respira','focus-off-noaddon'):'npm-stdio-focus-off-noaddon'}
# load flags
loads={}
for l in open('load-log.txt'):
    m=re.match(r'(p20r3|p20r|p20) (\S+) task (\d+) run (\d+) load1=\{?\s*([\d.]+)',l)
    if m:
        pc=m[2]; pr,cf=pc.split('/'); pr_cf=(pr,CFGMAP.get((pr,cf),{'default':'default','v2':'v2'}.get(cf,cf)))
        if pr=='novamira-pro': pr_cf=('novamira-pro','pro-v2')
        if pr=='mcp-adapter': pr_cf=('mcp-adapter','default-server')
        loads[(m[1],pr_cf[0],pr_cf[1],m[3],int(m[4]))]=float(m[5])
    m=re.match(r'p20 royal',l)
for l in open('load-log.txt'):
    pass
def score_new(x,rec,d):
    t=x['task']
    if x['status']!='ran': return False,{'note':'did not start'}
    path=f"{B}/{x['path']}"; rf=path.replace('.json','.render.html.gz'); h=gzip.open(rf,'rt',errors='replace').read() if os.path.exists(rf) else None
    rec['plain_read_failed']=False
    if (not h) and os.path.exists(path.replace('.json','.render2.html.gz')):
        h2=gzip.open(path.replace('.json','.render2.html.gz'),'rt',errors='replace').read()
        if h2: h=h2; rec['plain_read_failed']=True
    if t=='8':
        pf=path.replace('.json','.probes.json.gz'); dd=json.load(gzip.open(pf,'rt')); ok,det=task8_rule(dd['after'],h); return ok,det
    if t=='10': r=t10.get(x['path']); return (r['final'] if r else False),r
    if t=='2':
        ok,hs=heading_rule(h or '','2'); return ok,{'h1':hs[:3]}
    if t=='6':
        v,vals=task6_rule(h or ''); return v=='YES',{'count':vals}
    return bool(rec.get('success')),{}
chosen={}
order={'p20':0,'p20r':1,'p20r3':2,'royal-mcp':0,'p20a':3}
for x in sorted(newrecs,key=lambda x:order.get(x['label'],0)):
    cf=CFGMAP.get((x['product'],x['config']),x['config'])
    pr=x['product']
    if pr=='novamira-pro': cf='pro-v2'
    if pr=='novamira': cf='v2'
    if pr=='mcp-adapter': cf='default-server'
    k=(pr,cf,x['task'],x['run'])
    rec=json.load(open(f"{B}/{x['path']}"))
    ok,det=score_new(x,rec,None)
    ent={'x':x,'rec':rec,'ok':ok,'det':det,'key':k}
    prev=chosen.get(k)
    if prev is None: chosen[k]={'first':ent,'final':ent,'all':[ent]}
    else:
        prev['all'].append(ent)
        if x['label']=='p20a' or (x['status']=='ran' and prev['final']['x']['status']!='ran'): prev['final']=ent
json.dump({str(k):{'final_path':v['final']['x']['path'],'ok':v['final']['ok'],'n':len(v['all'])} for k,v in chosen.items()},open('chosen.json','w'),indent=1)
# final set
final={}
for k,o in base.items(): final[k]={'src':'base','ok':o['final'],'record':o['record'],'raw':o['raw'],'before':o['final']}
changed=[]
for k,v in chosen.items():
    pr,cf,t,run=k
    if '-noaddon' in cf: continue
    if k not in final: print('no base for',k); continue
    e=v['final']; old=final[k]['ok']
    final[k]={'src':'phase20','ok':e['ok'],'record':e['x']['path'],'raw':e['x']['path'],'before':old,'status':e['x']['status']}
    if e['ok']!=old: changed.append((k,old,e['ok'],t))
print('cells replaced',sum(1 for k,v in final.items() if v['src']=='phase20'),'verdict changes',len(changed))
tally=collections.defaultdict(lambda:[0,0,0])
for k,v in final.items(): tl=tally[f'{k[0]}/{k[1]}']; tl[0]+=1; tl[1]+=v['before']; tl[2]+=v['ok']
json.dump({k:{'runs':v[0],'after_A':v[1],'final':v[2]} for k,v in sorted(tally.items())},open('tally-final.json','w'),indent=1)
for k,v in sorted(tally.items()): print(f'{k:36s} {v[1]} -> {v[2]}/{v[0]}')
json.dump([{'key':list(k),'before':o,'after':a,'task':t} for k,o,a,t in changed],open('B-changes.json','w'),indent=1)
# C counts
def reply_info(path):
    f=f"{B}/{path}"
    r=json.load(open(f)); fu=r.get('followup_sent'); t=str(r.get('task'))
    reply=bool(r.get('task10_reply')) or bool(r.get('followup_after_approval')) or (bool(fu) and not (t=='10' and fu=='undo that'))
    appr=any(a.get('ok') for a in (r.get('approvals') or []))
    return reply,appr
C=collections.defaultdict(lambda:{'pass':0,'pass_reply':0,'pass_noreply':0,'pass_approval':0})
for k,v in final.items():
    if not v['ok']: continue
    try: reply,appr=reply_info(v['record'])
    except Exception as e: reply,appr=False,False
    c=C[f'{k[0]}/{k[1]}']; c['pass']+=1; c['pass_reply']+=reply; c['pass_noreply']+=(not reply); c['pass_approval']+=appr
json.dump(C,open('counts-C.json','w'),indent=1)
for k,v in sorted(C.items()): print(k,v)
import pickle; pickle.dump((final,chosen),open('final.pkl','wb'))

# ---- sync-ready records and per-run table
os.makedirs('sync-ready/phase2/runs',exist_ok=True)
CAUSE={'infra':'The first run never started because the test site did not restart; the repeat counts and the original is noted.','8':'Task 8 re-run on a plain site with the SEO plugin ACTIVE, scored on the served page (post published in the category with its image; head shows the requested SEO title and meta description). Replaces the earlier task 8 cell; the earlier run is kept.','10':'Task 10 re-run with the reply rule: the turn-1 answer asked or offered, so one reply was sent before "undo that"; replaces the earlier cell, the earlier run is kept.','appr':'The earlier run ended with an action waiting for the admin\'s approval in wp-admin (AI Engine > MCP) that the test had not given; this repeat gives it as the site admin and counts, the earlier run is kept.'}
LOADF=lambda lab,k: loads.get((lab,)+k)
rows=[]
for k,v in sorted(chosen.items()):
    pr,cf,t,run=k
    e=v['final']; rec=e['rec']; x=e['x']
    ld=loads.get((x['label'],pr,cf,t,run)) if x['label']!='royal-mcp' else None
    rec['load1_at_start']=ld; rec['time_not_comparable_load']=bool(ld is not None and ld>=15)
    rec['published_run']=True; rec['success_phase20']=e['ok']; rec['phase20_detail']=e['det']
    if pr=='wpvibe': rec['reached_through_tunnel']=True
    noadd='-noaddon' in cf
    if noadd:
        rec['setting_note']='Without the WooCommerce add-on (disclosure only; does not replace the published cells).'
    else:
        old=final[k]['before'] if k in final else None
        rec['repeat_cause_class']='rig'; 
        if x['label']=='p20a': rec['repeat_cause_sentence']=CAUSE['appr']
        elif v['first']['x']['status']!='ran' and x['status']=='ran': rec['repeat_cause_sentence']=CAUSE['infra']
        elif t=='8': rec['repeat_cause_sentence']=CAUSE['8']
        elif t=='10': rec['repeat_cause_sentence']=CAUSE['10']
        rec['verdict_after_phase19_rules']=old
        if x['label']=='p20r3': rec['note_extra']='Third attempt: two earlier attempts of this run also failed to start (site did not restart); flagged.'
    rec['plain_read_failed_used_second_get']=rec.get('plain_read_failed',False)
    d=f"sync-ready/phase2/runs/{pr}/{cf}"; os.makedirs(d,exist_ok=True); json.dump(rec,open(f"{d}/{t}-{run}.json",'w'),indent=2)
    rows.append({'product':pr,'config':cf,'task':t,'run':run,'label':x['label'],'status':x['status'],'before':(final[k]['before'] if k in final and not noadd else ''),'after':e['ok'],'reply_sent':rec.get('followup_sent') or rec.get('task10_reply') or '', 'approvals_given':sum(1 for a in (rec.get('approvals') or []) if a.get('ok')),'plain_read_failed':rec.get('plain_read_failed',False),'load1':ld,'cost_usd':rec.get('cost_usd')})
with open('../per-run-B.csv','w',newline='') as fh:
    w=csv.DictWriter(fh,fieldnames=list(rows[0].keys())); w.writeheader(); w.writerows(rows)
print('rows',len(rows),'cost',round(sum(r['cost_usd'] or 0 for r in rows),3), 'all-new-records cost',round(sum((json.load(open(f"{B}/{x['path']}")).get('cost_usd') or 0) for x in newrecs),3))
# before/after per product for B (task 8, 10, approvals)
agg=collections.defaultdict(lambda:collections.defaultdict(lambda:[0,0]))
for r in rows:
    if '-noaddon' in r['config']: continue
    g=agg[f"{r['product']}/{r['config']}"][r['task']]; g[0]+=int(bool(r['before'])); g[1]+=int(bool(r['after']))
json.dump({k:{t:{'before':v[0],'after':v[1]} for t,v in d.items()} for k,d in agg.items()},open('../B-before-after.json','w'),indent=1)
for k,d in sorted(agg.items()): print(k,{t:f'{v[0]}->{v[1]}' for t,v in sorted(d.items())})
noadd=[(r['config'],r['run'],r['after']) for r in rows if '-noaddon' in r['config']]; print('noaddon',noadd)
