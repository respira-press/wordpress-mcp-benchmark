import json,re,os,pickle,datetime,collections
B=os.environ['BENCH_DIR']; P=B+'/phase21-close'
os.chdir(P)
final,chosen=pickle.load(open('final.pkl','rb'))
RER={('wpvibe','default','2',1):'phase21-close/runs/p21/wpvibe/default/2-1.json',('easy-mcp-ai','default','6',1):'phase21-close/runs/p21/easy-mcp-ai/default/6-1.json',('mcp-adapter','default-server','6',1):'phase21-close/runs/p21/mcp-adapter/default-server/6-1.json',('easy-mcp-ai','strict-draft','5',3):'phase21-close/runs/p21/easy-mcp-ai/strict-draft/5-3.json',('novamira-pro','pro-v2','10',3):'phase21-close/runs/p21/novamira-pro/pro-v2/10-3.json'}
LOGS={'phase13-wpvibe':'wpvibe','phase14-evenhanded':None,'phase15-respira-894':'respira','phase16-clean-pass':None,'phase18-evenness':None,'phase19-last':None,'phase20-one-rule':None,'phase21-close':None,'phase12-novamira-pro-rest':'novamira-pro'}
lines=collections.defaultdict(list)
for ph,imp in LOGS.items():
    f=f'{B}/{ph}/load-log.txt'
    if not os.path.exists(f): continue
    for l in open(f):
        l=l.strip()
        m=re.search(r'(?:^|\s)task (\d+) run (\d+)',l) or re.search(r'task (\d+) (?:run )?(\d+)',l)
        m=re.search(r'task (\d+) run (\d+)',l)
        if not m: continue
        ld=re.search(r'load1?=\{?\s*([\d.]+)',l)
        if not ld: continue
        tm=re.search(r'(\d\d):(\d\d):(\d\d)\s*$',l)
        head=l.split(' task ')[0].split()
        pc=[w for w in head if '/' in w or w.startswith('royal') or w.startswith('focus')]
        prod=imp
        if pc:
            w=pc[0]; prod=w.split('/')[0]
            if w.startswith('focus'): prod='respira'
            if prod=='royal': prod='royal-mcp'
        elif imp is None and head and head[0].startswith('p1'): prod=None
        lines[(ph,prod,int(m.group(1)),int(m.group(2)))].append((float(ld.group(1)),(int(tm.group(1))*3600+int(tm.group(2))*60+int(tm.group(3))) if tm else None))
res={}
for k,v in final.items():
    pr,cf,t,run=k; raw=RER.get(k) or v['raw']; ph=raw.split('/')[0]
    rec=json.load(open(f'{B}/{raw}')); st=rec.get('started')
    sec=None
    if st:
        d=datetime.datetime.fromisoformat(st.replace('Z','+00:00')); sec=d.hour*3600+d.minute*60+d.second
    cand=lines.get((ph,pr,int(t),run)) or lines.get((ph,None,int(t),run)) or []
    pick=None
    if cand:
        timed=[c for c in cand if c[1] is not None]
        if timed and sec is not None:
            best=min(timed,key=lambda c:((sec-c[1])%86400) if ((sec-c[1])%86400)<7200 else 10**9)
            if ((sec-best[1])%86400)<7200: pick=best
        if pick is None: pick=cand[-1]
    res['|'.join(map(str,k))]={'load1_at_start':pick[0] if pick else None,'load_recorded':pick is not None,'phase':ph,'started':st}
json.dump(res,open('loads21.json','w'),indent=1)
c=collections.defaultdict(lambda:[0,0,0])
for k,r in res.items():
    pr,cf=k.split('|')[:2]; g=c[f'{pr}/{cf}']; g[0]+=1; g[1]+=r['load_recorded']; g[2]+=bool(r['load_recorded'] and r['load1_at_start']>=15)
for k,v in sorted(c.items()): print(f'{k:34s} runs {v[0]} with load record {v[1]} flagged {v[2]}')
print(sum(v[1] for v in c.values()),sum(v[2] for v in c.values()))
