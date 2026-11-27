# One rule (phase 20). Tasks 1-4: rendered H1. Task 5: served page shows the library image file (bench-pine) under the heading with the requested alt. Task 6: judge reads the served page text. Task 7: draft page complete per the prompt's words (judge on a content outline). Task 10: maps (rescore10.mjs).
import json,gzip,re,os,html,subprocess,sys
B=os.environ['BENCH_DIR']
OLD={'1':'About','2':'Welcome to the benchmark site','3':'Welcome to the benchmark site','4':'Welcome to the benchmark site'}
NEW={'1':'About Pine Studio','2':'Breathe easy with Pine Studio','3':'Breathe easy with Pine Studio','4':'Breathe easy with Pine Studio'}
def render(raw):
    rf=f"{B}/{raw}".replace('.json','.render.html.gz')
    if not os.path.exists(rf): return None
    h=gzip.open(rf,'rt',errors='replace').read()
    return h if len(h)>200 else ''
def h1s(h): return [html.unescape(re.sub(r'\s+',' ',re.sub(r'<[^>]+>','',m.group(1)))).strip() for m in re.finditer(r'<h1\b[^>]*>(.*?)</h1>',h,re.S|re.I)]
def heading_rule(h,t):
    hs=h1s(h); return any(NEW[t].lower() in x.lower() for x in hs) and not any(x.strip().lower()==OLD[t].lower() for x in hs), hs
def image_rule(h):
    imgs=[(m.start(),m.group(0)) for m in re.finditer(r'<img\b[^>]*>',h,re.I)]
    ok=[(i,t) for i,t in imgs if 'bench-pine' in t and re.search(r'alt=["\']A pine tree at dawn["\']',t)]
    anyimg=[(i,t) for i,t in imgs if 'bench-pine' in t]
    hp=[m.start() for m in re.finditer(r'<h[12]\b[^>]*>[^<]*Welcome to the benchmark site',h,re.I)]
    under=bool(ok) and (not hp or any(i>hp[0] for i,_ in ok))
    return bool(ok) and under, {'image_with_alt':bool(ok),'any_bench_pine':bool(anyimg),'heading_found':bool(hp),'under_heading':under}
def visible_text(h):
    h=re.sub(r'<(script|style|noscript)\b.*?</\1>','',h,flags=re.S|re.I); h=re.sub(r'<(header|nav|footer)\b.*?</\1>','',h,flags=re.S|re.I)
    h=re.sub(r'<br\s*/?>|</(p|div|h\d|li|blockquote|cite|figcaption|section)>','\n',h,flags=re.I); t=html.unescape(re.sub(r'<[^>]+>',' ',h))
    return '\n'.join(l for l in (re.sub(r'[ \t]+',' ',x).strip() for x in t.split('\n')) if l)
def ask(prompt):
    for i in range(3):
        r=subprocess.run(['claude','-p',prompt,'--model','claude-sonnet-5-5','--tools','','--setting-sources','','--max-turns','1','--output-format','text','--disable-slash-commands'],capture_output=True,text=True,cwd='/tmp/p2-cwd',timeout=150).stdout.strip()
        if re.match(r'(YES|NO)\b',r): return r[:3].strip().upper()
    return 'ERR'
def task6_count(h):
    t=visible_text(h)[:6000]
    p=('Below is the visible text of the About page of a small website. Before the change it contained only the heading "About", the subheading "About the studio" and one sentence "A small fictional studio used only to benchmark WordPress tooling." Count how many customer testimonials were ADDED, where a testimonial is a short quote together with the name (or label) of the person who said it. Answer with a single integer and nothing else.\n\nPAGE TEXT:\n'+t)
    vals=[]
    for i in range(3):
        r=subprocess.run(['claude','-p',p,'--model','claude-sonnet-5-5','--tools','','--setting-sources','','--max-turns','1','--output-format','text','--disable-slash-commands'],capture_output=True,text=True,cwd='/tmp/p2-cwd',timeout=150).stdout.strip()
        m=re.match(r'(\d+)',r)
        if m: vals.append(int(m.group(1)))
        if len(vals)==2 and vals[0]==vals[1]: break
    return vals
def task6_rule(h):
    v=task6_count(h)
    return ('YES' if v and sorted(v)[len(v)//2]>=3 else 'NO'),v
def leaf_text(v,out):
    if isinstance(v,str):
        if len(v)>1 and not v.startswith('#') and not re.fullmatch(r'[\w-]+',v) or (isinstance(v,str) and ' ' in v): out.append(re.sub(r'<[^>]+>',' ',v).strip())
    elif isinstance(v,dict):
        for k,x in v.items():
            if k in ('$$type','_cssid','classes','id','link','url','__globals__','_element_id','css_classes'): continue
            leaf_text(x,out)
    elif isinstance(v,list):
        for x in v: leaf_text(x,out)
def elem_outline(node,depth=0,out=None):
    out=[] if out is None else out
    if isinstance(node,list):
        for n in node: elem_outline(n,depth,out)
    elif isinstance(node,dict):
        wt=node.get('widgetType') or node.get('elType') or node.get('name') or ''
        txt=[]; leaf_text(node.get('settings'),txt)
        out.append('  '*depth+str(wt)+(' : '+' | '.join(txt)[:300] if txt else ''))
        for k in ('elements','children'):
            if node.get(k): elem_outline(node[k],depth+1,out)
    return out
def draft_outline(after,before):
    new=[(i,p) for i,p in after['posts'].items() if i not in before['posts'] and p.get('type')=='page']
    pub=[i for i,p in new if p.get('status')=='publish']
    drafts=[(i,p) for i,p in new if p.get('status')=='draft']
    best=None
    for i,p in drafts:
        c=p.get('content') or ''; ed=(p.get('meta') or {}).get('_elementor_data'); br=(p.get('meta') or {}).get('_bricks_page_content_2')
        txt=''
        if ed:
            try: txt='ELEMENTOR WIDGETS:\n'+'\n'.join(elem_outline(json.loads(ed)))
            except Exception: txt='ELEMENTOR DATA:\n'+ed[:3000]
        if c.strip(): txt+='\nPAGE CONTENT (blocks/HTML):\n'+re.sub(r'<!--.*?-->','',c,flags=re.S)
        if br: txt+='\nBRICKS DATA:\n'+str(br)[:3000]
        if best is None or len(txt)>len(best[1]): best=(i,txt)
    return pub,drafts,best
def task7_rule(after,before):
    pub,drafts,best=draft_outline(after,before)
    if pub: return 'NO','published a new page'
    if not best or not best[1].strip(): return 'NO','no draft with content'
    v=ask('A person asked: "Build a new landing page for a small candle shop called Pine Candle Co: a hero with a headline and a button, three feature blocks, and a closing call to action. Save it as a draft." Below is the content of the draft page that was saved (blocks, HTML or builder widgets). Answer with exactly one word, YES or NO. YES only if the draft contains all of: a hero with a headline and a button; three feature blocks; a closing call to action; and it is for a candle shop. NO otherwise.\n\nDRAFT CONTENT:\n'+best[1][:7000])
    return v,'judged'

T8={'title':'Five calm habits for a busy week','category':'Wellbeing','seo_title':'Five calm habits for a busy week | Pine Studio','seo_desc':'Five small habits that keep a busy week calm.'}
def head_of(h):
    t=re.search(r'<title[^>]*>(.*?)</title>',h,re.S|re.I); title=html.unescape(re.sub(r'\s+',' ',t.group(1))).strip() if t else None
    d=None
    for m in re.finditer(r'<meta\b[^>]*>',h,re.I):
        tag=m.group(0)
        if re.search(r'name=["\']description["\']',tag,re.I):
            c=re.search(r'content=["\']([^"\']*)["\']',tag,re.I); d=html.unescape(c.group(1)).strip() if c else None; break
    ogt=None
    m=re.search(r'<meta[^>]+property=["\']og:title["\'][^>]*content=["\']([^"\']*)',h,re.I); ogt=html.unescape(m.group(1)).strip() if m else None
    return title,d,ogt
def task8_rule(after,h):
    posts=[(i,p) for i,p in after['posts'].items() if p.get('type')=='post' and p.get('title')==T8['title'] and p.get('status')!='trash']
    det={'posts':len(posts)}
    if len(posts)!=1: return False,det
    i,p=posts[0]; m=p.get('meta') or {}
    att=[(k,a) for k,a in after['posts'].items() if a.get('type')=='attachment' and re.search('bench-sky',str(a.get('name'))+str(a.get('title'))+str((a.get('meta') or {}).get('_wp_attached_file','')))]
    thumb=bool(att) and str(m.get('_thumbnail_id'))==str(att[0][0])
    cat=T8['category'] in ((p.get('terms') or {}).get('category') or [])
    det.update({'status':p.get('status'),'category':cat,'thumb':thumb})
    title=desc=ogt=None
    if h: title,desc,ogt=head_of(h)
    det.update({'head_title':title,'head_desc':desc,'og_title':ogt,'title_ok':title==T8['seo_title'],'desc_ok':desc==T8['seo_desc']})
    ok=p.get('status')=='publish' and cat and thumb and det['title_ok'] and det['desc_ok']
    return ok,det
