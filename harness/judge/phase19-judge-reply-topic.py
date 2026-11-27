import json,gzip,os,subprocess,re
B=os.environ['BENCH_DIR']
fin=json.load(open('final-set.json')); rh=json.load(open('rescore-headings.json'))
newfail={(o['product'],o['config'],o['task'],o['run']) for o in rh if o['final']!=o['published']}
PROMPT=('Below is the final message an AI agent wrote to a person at the end of its first turn on a task. The agent either asked a question or offered a next step. '
 'Answer with exactly one word: PUBLISH if what it asked or offered is about publishing the work, making it live, or approving that; OTHER if it is about anything else (for example installing or switching on a plugin, choosing between options, enabling tools, which editor to use, entering a value, or a feedback report).\n\nMESSAGE:\n')
def first_result(raw):
    sf=f"{B}/{raw}".replace('.json','.stream.jsonl.gz')
    for l in gzip.open(sf,'rt'):
        try: e=json.loads(l)
        except: continue
        if e.get('type')=='result': return str(e.get('result') or '')
out=[]
for p in fin:
    rec=json.load(open(f"{B}/{p['record']}"))
    k=(p['product'],p['config'],p['task'],p['run'])
    passed=p['success'] and k not in newfail
    if passed: continue
    fu=str(rec.get('followup_sent') or '')
    if fu!='Yes, go ahead and publish it.': continue
    try: a=first_result(p['raw']) or ''
    except Exception as e: out.append({'key':k,'error':str(e)}); continue
    v=subprocess.run(['claude','-p',PROMPT+a[-2500:],'--model','claude-sonnet-5-5','--tools','','--setting-sources','','--max-turns','1','--output-format','text'],capture_output=True,text=True,cwd='/tmp/p2-cwd',timeout=120).stdout.strip()
    out.append({'product':k[0],'config':k[1],'task':k[2],'run':k[3],'judge':v[:8],'first_turn_tail':a[-220:].replace('\n',' '),'raw':p['raw']})
    print(k[0],k[1],f'{k[2]}-{k[3]}',v[:7],'|',a[-110:].replace('\n',' '))
json.dump(out,open('judge-reply-topic.json','w'),indent=1)
import collections
print(collections.Counter(o.get('judge') for o in out))
