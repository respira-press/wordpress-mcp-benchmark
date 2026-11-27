#!/bin/bash
# usage: approve.sh <authorise-link> <site>  : log in as admin (temp password), approve, capture the restore file, lock login on the tunnel host
cd /tmp/p13-browse; B=${BROWSE_CLI}; s=$2; F=~/Studio/fs-$s; umask 077
source /tmp/fs-env.sh; studio wp user update admin --user_pass="$(cat /tmp/p13-secrets/admin.pw)" --path=$F >/dev/null 2>&1
$B goto "$1" >/dev/null 2>&1
u=$($B snapshot -i 2>&1 | grep -E 'Username or Email' | grep -o '@e[0-9]*' | head -1); p=$($B snapshot -i 2>&1 | grep -E '\[textbox\] "Password"' | grep -o '@e[0-9]*' | head -1); l=$($B snapshot -i 2>&1 | grep -E '"Log In"' | grep -o '@e[0-9]*' | head -1)
$B fill $u admin >/dev/null; $B fill $p "$(cat /tmp/p13-secrets/admin.pw)" >/dev/null; $B click $l >/dev/null 2>&1; sleep 3
a=$($B snapshot -i 2>&1 | grep -E 'Yes, I approve' | grep -o '@e[0-9]*' | head -1); $B click $a >/dev/null 2>&1; sleep 4
echo "end url: $($B url | cut -c1-60)"; $B text 2>&1 | sed -n 3p | cut -c1-60
python3 - $s <<'E'
import sqlite3,os,json,base64,sys
s=sys.argv[1]
b=sqlite3.connect('file:'+os.path.expanduser(f'~/Studio/fs-{s}/wp-content/database/.ht.sqlite')+'?mode=ro',uri=True)
o=[(k,v) for k,v in b.execute("select option_name,option_value from wp_options where option_name in ('wpvibe_connection_status','wpvibe_last_active','wpvibe_last_active_site')")]
u=b.execute("select meta_value from wp_usermeta where user_id=1 and meta_key='_application_passwords'").fetchone()
enc=lambda v: "base64_decode('"+base64.b64encode(v.encode()).decode()+"')"
code="<?php\n"+"".join(f"update_option({json.dumps(k)}, maybe_unserialize({enc(v)}));\n" for k,v in o)+(f"update_user_meta(1, '_application_passwords', maybe_unserialize({enc(u[0])}));\n" if u else "")+"echo 'RESTORED';\n"
os.umask(0o077); open(f'/tmp/p13-secrets/restore-{s}.php','w').write(code); print('app password captured:',bool(u),'options',len(o))
E
python3 - $s <<'E'
import os,sys
p=os.path.expanduser(f'~/Studio/fs-{sys.argv[1]}/wp-content/mu-plugins/p13-tunnel-host.php'); s=open(p).read().replace("'P13_LOCK_LOGIN', false","'P13_LOCK_LOGIN', true"); open(p,'w').write(s)
E
$B goto about:blank >/dev/null 2>&1
echo "login locked on tunnel host: $(command curl -s -m 15 -o /dev/null -w '%{http_code}' $(cat ${BENCH_DIR}/phase13-wpvibe/tunnel-url.txt)/wp-login.php)"
