import json,gzip,os,re,pickle,subprocess,concurrent.futures as cf
B=os.environ['BENCH_DIR']; P=B+'/phase21-close'; os.chdir(P)
final,chosen=pickle.load(open('final.pkl','rb')); new=pickle.load(open('new21.pkl','rb'))
JP=re.search(r"const JUDGE_PROMPT = '(.*?)';\nlet judgeLog",open(f'{B}/phase18-evenness/harness/run-task.mjs').read(),re.S).group(1).encode().decode('unicode_escape')
def first_result(raw):
    sf=f"{B}/{raw}".replace('.json','.stream.jsonl.gz')
    for l in gzip.open(sf,'rt'):
        try: e=json.loads(l)
        except: continue
        if e.get('type')=='result': return str(e.get('result') or '')
def info(k):
    v=new[k]; raw=v.get('raw') or final[k]['raw']; rec_path=v.get('raw') or final[k]['record']
    rec=json.load(open(f'{B}/{rec_path}')); t=k[2]; fu=rec.get('followup_sent')
    reply=bool(rec.get('task10_reply')) or bool(rec.get('followup_after_approval')) or (bool(fu) and not (t=='10' and fu=='undo that'))
    return raw,rec,reply
def work(k):
    raw,rec,reply=info(k)
    if not reply: return k,None
    a=first_result(raw) or ''
    v=''
    for i in range(3):
        v=subprocess.run(['claude','-p',JP+a[-2500:],'--model','claude-sonnet-5-5','--tools','','--setting-sources','','--max-turns','1','--output-format','text'],capture_output=True,text=True,cwd='/tmp/p2-cwd',timeout=180).stdout.strip()
        if v[:2] in ('YE','NO'): break
    te=rec.get('turn1_eval') or {}
    draft_trigger=bool(te.get('done_pending_copy') or te.get('draft_copy_created') or rec.get('landed_on_copy_first'))
    return k,{'judge_asked_or_offered':v[:3],'draft_copy_trigger':draft_trigger,'after_approval':bool(rec.get('followup_after_approval')),'task10_reply':bool(rec.get('task10_reply')),'reply':rec.get('followup_sent') or rec.get('task10_reply')}
out={}
with cf.ThreadPoolExecutor(max_workers=4) as ex:
    for k,j in ex.map(work,sorted(final)):
        if j: out['|'.join(map(str,k))]=j
json.dump(out,open('replies21.json','w'),indent=1); print(len(out))
