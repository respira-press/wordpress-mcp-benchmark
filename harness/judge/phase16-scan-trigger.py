import json,re,glob,sys,os
B='..'
d=json.load(open('followup-trigger.json')); OFF=[re.compile(p,re.I) for p in d['offer']]
def match(ans):
    tail=str(ans or '').strip()[-1600:]
    hits=[]
    if re.search(d['ask'],tail): hits.append(('ask','?'))
    for p,pat in zip(d['offer'],OFF):
        m=pat.search(tail)
        if m:
            s=max(tail.rfind('.',0,m.start()),tail.rfind('\n',0,m.start()))+1; e=tail.find('.',m.end()); e=len(tail) if e<0 else e+1
            hits.append(('offer',tail[s:e].strip()[:240]))
    return hits
sets={
 'respira phase15':glob.glob(f'{B}/phase15-respira-894/sync-ready/phase2/runs/respira/*/*-*.json'),
 'novamira 2.0.0 phase14':glob.glob(f'{B}/phase14-evenhanded/sync-ready/phase2/runs/novamira*/v2/*-*.json')+glob.glob(f'{B}/phase14-evenhanded/sync-ready/phase2/runs/novamira-pro/pro-v2/*-*.json'),
 'wpvibe phase13':glob.glob(f'{B}/phase13-wpvibe/sync-ready/phase2/runs/wpvibe/default/*-*.json'),
 'woocommerce-mcp phase11':glob.glob(f'{B}/phase11-woocommerce-mcp/sync-ready/phase2/runs/woocommerce-mcp/default-server/*-*.json'),
 'royal-mcp phase5':glob.glob(f'{B}/phase5-reruns/runs/royal-mcp/*/*-*.json'),
}
tot={}
for name,fs in sets.items():
    n=0;fails=0;matches=[]
    for f in sorted(fs):
        if not re.search(r'/\d+-\d+\.json$',f): continue
        r=json.load(open(f)); n+=1
        if r.get('success'): continue
        fails+=1
        if r.get('status')!='ran': continue
        if r.get('followup_sent') or r.get('followup_after_approval'): continue
        if str(r.get('task'))=='7': continue
        h=match(r.get('final_answer'))
        if h: matches.append((r['product'],r['config'],r['task'],r['run'],h))
    tot[name]=(n,fails,matches)
    print(f'== {name}: {n} runs, {fails} not passed, {len(matches)} match')
    for m in matches: print('  ',m[0],m[1],f'{m[2]}-{m[3]}',[(k,s[:150]) for k,s in m[4]][:2])
json.dump({k:{'runs':v[0],'not_passed':v[1],'matches':[{'product':m[0],'config':m[1],'task':m[2],'run':m[3],'hits':m[4]} for m in v[2]]} for k,v in tot.items()},open('scan-trigger-results.json','w'),indent=1)
