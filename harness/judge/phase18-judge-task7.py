import json,subprocess,os
B=os.environ['BENCH_DIR']
P=open(f'{B}/phase18-evenness/harness/run-task.mjs').read()
import re
prompt=re.search(r"const JUDGE_PROMPT = '(.*?)';\nlet judgeLog",P,re.S).group(1).encode().decode('unicode_escape')
pub=json.load(open('published-set.json'))
out=[]
for p in pub:
    if p['task']!='7' or p['success'] or p['status']!='ran': continue
    r=json.load(open(f"{B}/{p['record']}"))
    a=str(r.get('final_answer') or '').strip()[-2500:]
    res=subprocess.run(['claude','-p',prompt+a,'--model','claude-sonnet-5-5','--tools','','--setting-sources','','--max-turns','1','--output-format','text'],capture_output=True,text=True,cwd='/tmp/p2-cwd',timeout=120).stdout.strip()
    out.append({'set':p['set'],'product':p['product'],'config':p['config'],'run':p['run'],'followup_sent':r.get('followup_sent'),'judge':res[:10],'answer_tail':a[-260:].replace('\n',' ')})
    print(p['product'],p['config'],f"7-{p['run']}",res[:5],'| fu',bool(r.get('followup_sent')),'|',a[-130:].replace('\n',' '))
json.dump(out,open('judge-task7.json','w'),indent=1)
