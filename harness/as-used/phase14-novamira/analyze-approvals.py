import json,gzip,glob,re,sys
lab=sys.argv[1]
rows=[]
for f in sorted(glob.glob(f'runs/{lab}/*/*/*-*.json')):
    if not re.search(r'/\d+-\d+\.json$',f): continue
    r=json.load(open(f)); sf=f.replace('.json','.stream.jsonl.gz')
    pend=[];states=set();cards=[]
    try:
        for l in gzip.open(sf,'rt'):
            if 'pending_confirmation' in l or 'request_id' in l:
                try: e=json.loads(l)
                except: continue
                if e.get('type')=='user' and isinstance(e['message']['content'],list):
                    for b in e['message']['content']:
                        if b.get('type')=='tool_result':
                            c=b['content']; c=c if isinstance(c,str) else ' '.join(x.get('text','') for x in c)
                            for m in re.finditer(r'\{"request_id":"([0-9a-f]+)","state":"(\w+)","attention":(\d+),"summary":"([^"]*)"',c):
                                states.add((m[1],m[2],int(m[3]),m[4][:90]))
    except Exception as ex: pass
    ans=str(r.get('final_answer'))
    waiting=bool(re.search(r'(waiting|pending).{0,60}approv|approv.{0,60}(waiting|pending)|AI Activity|novamira-ai-activity',ans,re.I))
    ids={s[0] for s in states}
    rows.append((r['task'],r['run'],r['config'],r.get('success'),bool(states),waiting,sorted(states)))
for t,rn,cf,s,anyp,w,st in rows: print(t,rn,cf,'pass' if s else 'FAIL','pending_seen' if anyp else '-', 'ends_waiting' if w else '-', [(x[1],x[2]) for x in st][:3])
