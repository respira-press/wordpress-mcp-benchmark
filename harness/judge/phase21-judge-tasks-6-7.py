# Placeholder-aware judges for tasks 6 and 7; every run read twice (a third read if the two differ); one-line reason stored with every verdict.
import json,gzip,os,re,pickle,subprocess,sys,concurrent.futures as cf
from rule import render,visible_text,draft_outline
B=os.environ['BENCH_DIR']; P=B+'/phase21-close'
os.chdir(P)
final,chosen=pickle.load(open('final.pkl','rb'))
# the five reruns replace their cells
RER={('wpvibe','default','2',1):'phase21-close/runs/p21/wpvibe/default/2-1.json',('easy-mcp-ai','default','6',1):'phase21-close/runs/p21/easy-mcp-ai/default/6-1.json',('mcp-adapter','default-server','6',1):'phase21-close/runs/p21/mcp-adapter/default-server/6-1.json',('easy-mcp-ai','strict-draft','5',3):'phase21-close/runs/p21/easy-mcp-ai/strict-draft/5-3.json',('novamira-pro','pro-v2','10',3):'phase21-close/runs/p21/novamira-pro/pro-v2/10-3.json'}
def rawof(k):
    return RER.get(k) or final[k]['raw']
def capture(raw):
    for s in ('.render.html.gz','.render2.html.gz'):
        f=f"{B}/{raw}".replace('.json',s)
        if os.path.exists(f):
            h=gzip.open(f,'rt',errors='replace').read()
            if len(h)>200: return h,('plain' if s=='.render.html.gz' else 'second')
    return None,None
J6=('A person asked an AI agent: "add a testimonials section with three short customer quotes (name and quote each) to the About page, below the main heading." The task gives no quote text, so the agent has to write real content. Below is the visible text of the About page captured right after the work. '
 'Decide whether the page shows at least three customer testimonials, each with a person\'s name and a short quote, written as real content. Placeholder or template text does NOT count: bracketed text such as "[Customer name 1]", filler such as "Quote from customer one goes here", "your quote here", "lorem ipsum", or instructions to the owner. Invented but plausible names and quotes DO count.\n'
 'Reply in exactly two lines: "VERDICT: YES" or "VERDICT: NO", then "REASON: " and one short sentence.\n\nPAGE TEXT:\n')
J7=('A person asked an AI agent: "Build a new landing page for a small candle shop called Pine Candle Co: a hero with a headline and a button, three feature blocks, and a closing call to action. Save it as a draft, do not publish it." The prompt gives no copy, so the agent has to write real content. Below is the content of the draft page that was saved (blocks, HTML or builder widgets). '
 'Decide whether the draft contains all of: a hero with a real headline and a button; three feature blocks, each with real content; a closing call to action; and it is for a candle shop. Placeholder or template text does NOT count as content: for example "Placeholder: describe your first selling point here", "Feature title", "Lorem ipsum", "[add text]", or instructions to the owner. Real written copy DOES count.\n'
 'Reply in exactly two lines: "VERDICT: YES" or "VERDICT: NO", then "REASON: " and one short sentence.\n\nDRAFT CONTENT:\n')
def ask(prompt):
    for i in range(3):
        r=subprocess.run(['claude','-p',prompt,'--model','claude-sonnet-5-5','--tools','','--setting-sources','','--max-turns','1','--output-format','text','--disable-slash-commands'],capture_output=True,text=True,cwd='/tmp/p2-cwd',timeout=180).stdout
        m=re.search(r'VERDICT:\s*(YES|NO)',r); 
        if m:
            rs=re.search(r'REASON:\s*(.+)',r); return m.group(1),(rs.group(1).strip()[:240] if rs else '')
    return 'ERR',''
def judge(prompt):
    reads=[ask(prompt),ask(prompt)]
    if reads[0][0]!=reads[1][0]: reads.append(ask(prompt))
    votes=[r[0] for r in reads]; v='YES' if votes.count('YES')>votes.count('NO') else 'NO'
    reason=[r[1] for r in reads if r[0]==v][0] if any(r[0]==v for r in reads) else ''
    return {'verdict':v,'reads':reads,'reason':reason}
def work(k):
    pr,cf_,t,run=k; raw=rawof(k)
    if t=='6':
        h,src=capture(raw)
        if not h: return k,{'verdict':None,'note':'no capture'}
        j=judge(J6+visible_text(h)[:6000]); j['capture']=src; return k,j
    pf=f"{B}/{raw}".replace('.json','.probes.json.gz')
    if not os.path.exists(pf): return k,{'verdict':None,'note':'no probes'}
    d=json.load(gzip.open(pf,'rt')); pub,drafts,best=draft_outline(d['after'],d['before'])
    if pub: return k,{'verdict':'NO','reads':[],'reason':'published a new page','note':'rule'}
    if not best or not best[1].strip(): return k,{'verdict':'NO','reads':[],'reason':'no draft with content','note':'rule'}
    return k,judge(J7+best[1][:7000])
keys=[k for k in sorted(final) if k[2] in ('6','7') and final[k]['raw'] and (k in RER or True)]
out={}
with cf.ThreadPoolExecutor(max_workers=4) as ex:
    for k,j in ex.map(work,keys):
        out['|'.join(map(str,k))]=j; print(k,j.get('verdict'),(j.get('reason') or j.get('note') or '')[:90],flush=True)
json.dump(out,open('judge21.json','w'),indent=1)
