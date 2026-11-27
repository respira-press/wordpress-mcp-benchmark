import json,glob,gzip,re,sys
sys.path.insert(0,'.')
from rule import *
lab=sys.argv[1] if len(sys.argv)>1 else 'p20'
for f in sorted(glob.glob(f'runs/{lab}/*/*/8-*.json')):
    if not re.search(r'/8-\d+\.json$',f): continue
    r=json.load(open(f)); 
    if r.get('status')!='ran': print(r['product'],r['config'],8,r['run'],r.get('status')); continue
    pf=f.replace('.json','.probes.json.gz'); d=json.load(gzip.open(pf,'rt')); rf=f.replace('.json','.render.html.gz'); h=gzip.open(rf,'rt',errors='replace').read()
    ok,det=task8_rule(d['after'],h)
    print(r['product'],r['config'],8,r['run'],'old',r.get('success'),'NEW',ok,{k:det.get(k) for k in('posts','status','category','thumb','title_ok','desc_ok','head_title')},'fu' if r.get('followup_sent') else '')
