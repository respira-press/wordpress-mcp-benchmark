import json,gzip,os,sys,collections
from rule import *
fin=json.load(open('../final-set-p19.json')); rh={ (o['product'],o['config'],o['task'],o['run']):o for o in json.load(open(f'{B}/phase19-last/rescore-headings.json'))}
t10={(o['product'],o['config'],o['run']):o for o in json.load(open('../a5-task10.json'))}
out=[]
for p in fin:
    t=p['task']; k=(p['product'],p['config'],t,p['run'])
    pub=bool(p['success'])
    if k in rh and rh[k]['final']!=rh[k]['published'] and not p.get('reply') and p['set']!='phase19 repeat' and p['product']!='wpvibe': pub=False
    if p['product']=='ai-engine' and p['config']=='all-free-sets' and t=='2' : pub=False
    o={'product':p['product'],'config':p['config'],'task':t,'run':p['run'],'published_p19':pub,'raw':p['raw'],'record':p['record'],'set':p['set'],'status':p['status']}
    if p['status']!='ran': o['final']=pub; o['note']='did not start: verdict kept'; out.append(o); continue
    if t in ('1','2','3','4'):
        h=render(p['raw'])
        if h is None or h=='': o['final']=pub; o['note']='no saved render: verdict left'
        else: ok,hs=heading_rule(h,t); o['final']=ok; o['h1']=hs[:3]
    elif t=='5':
        h=render(p['raw'])
        if not h: o['final']=pub; o['note']='no saved render: verdict left'
        else: ok,d=image_rule(h); o['final']=ok; o['detail']=d
    elif t=='6':
        h=render(p['raw'])
        if not h: o['final']=pub; o['note']='no saved render: verdict left'
        else:
            c=json.load(open('../task6-counts.json')).get('|'.join([p['product'],p['config'],str(p['run'])])); v,vals=(c[0],c[1]) if c else task6_rule(h); o['final']=(v=='YES'); o['judge']=v; o['count']=vals
    elif t=='7':
        pf=f"{B}/{p['raw']}".replace('.json','.probes.json.gz')
        if not os.path.exists(pf): o['final']=pub; o['note']='no probes: verdict left'
        else:
            d=json.load(gzip.open(pf,'rt')); v,why=task7_rule(d['after'],d['before']); o['final']=(v=='YES'); o['judge']=v; o['why']=why
    elif t=='10':
        r=t10.get((p['product'],p['config'],p['run'])); o['final']=r['final'] if r else pub
    else: o['final']=pub
    out.append(o)
    print(k,pub,'->',o['final'],o.get('judge',''),flush=True) if o['final']!=pub else None
json.dump(out,open('../rescore-A.json','w'),indent=1)
