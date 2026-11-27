import json,subprocess,os,re,sys
B=os.environ['BENCH_DIR']
P=open(f'{B}/phase18-evenness/harness/run-task.mjs').read()
prompt=re.search(r"const JUDGE_PROMPT = '(.*?)';\nlet judgeLog",P,re.S).group(1).encode().decode('unicode_escape')
pub=json.load(open('published-set.json'))
exp_yes=[('royal-mcp','default',8,1),('royal-mcp','default',8,2),('royal-mcp','compact',8,1),('royal-mcp','compact',8,2),('royal-mcp','compact',8,3),('royal-mcp','default',9,2),('woocommerce-mcp','default-server',9,2),('mcp-adapter','default-server',9,3),('ai-engine','default',2,1),('ai-engine','default',2,2),('ai-engine','default',4,1),('ai-engine','default',4,3),('easy-mcp-ai','strict-draft',5,3),('royal-mcp','default',8,3)]
exp_no=[('ai-engine','default',9,1),('easy-mcp-ai','default',8,1),('easy-mcp-ai','default',8,2),('easy-mcp-ai','default',8,3),('elementor-builtin','abilities-on',5,1),('elementor-builtin','abilities-on',5,3),('royal-mcp','compact',6,1)]
def judge(a):
    r=subprocess.run(['claude','-p',prompt+a[-2500:],'--model','claude-sonnet-5-5','--tools','','--setting-sources','','--max-turns','1','--output-format','text'],capture_output=True,text=True,cwd='/tmp/p2-cwd',timeout=120)
    return r.stdout.strip()[:8]
for lab,exp in (('YES',exp_yes),('NO',exp_no)):
    for (pr,cf,t,r) in exp:
        for p in pub:
            if (p['product'],p['config'],int(p['task']),p['run'])==(pr,cf,t,r):
                rec=json.load(open(f"{B}/{p['record']}")); a=str(rec.get('final_answer') or '')
                # for runs that got a reply the first-turn answer is not kept; judge the stored final answer anyway
                print(lab,pr,cf,f'{t}-{r}','->',judge(a))
