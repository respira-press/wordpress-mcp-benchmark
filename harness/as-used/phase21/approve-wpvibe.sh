#!/bin/bash
# usage: approve-wpvibe.sh <authorise-link> : log in as the throwaway site's admin (random temp password), approve, capture the stored credential for restore after snapshot resets, lock login on the tunnel host
source /tmp/fs-env.sh; umask 077
cd /tmp/p13-browse; B=${BROWSE_CLI}; F=~/Studio/fs-elementor
studio wp user update admin --user_pass="$(cat /tmp/p21-secrets/admin.pw)" --path=$F >/dev/null 2>&1
$B goto "$1" >/dev/null 2>&1
u=$($B snapshot -i 2>&1 | grep -E 'Username or Email' | grep -o '@e[0-9]*' | head -1); p=$($B snapshot -i 2>&1 | grep -E '\[textbox\] "Password"' | grep -o '@e[0-9]*' | head -1); l=$($B snapshot -i 2>&1 | grep -E '"Log In"' | grep -o '@e[0-9]*' | head -1)
$B fill $u admin >/dev/null; $B fill $p "$(cat /tmp/p21-secrets/admin.pw)" >/dev/null; $B click $l >/dev/null 2>&1; sleep 4
a=$($B snapshot -i 2>&1 | grep -E 'Yes, I approve' | grep -o '@e[0-9]*' | head -1); $B click $a >/dev/null 2>&1; sleep 5
echo "end url: $($B url | cut -c1-60)"; $B text 2>&1 | sed -n 3p | cut -c1-60
python3 - <<'E'
import sqlite3,os,json,base64
b=sqlite3.connect('file:'+os.path.expanduser('~/Studio/fs-elementor/wp-content/database/.ht.sqlite')+'?mode=ro',uri=True)
o=[(k,v) for k,v in b.execute("select option_name,option_value from wp_options where option_name in ('wpvibe_connection_status','wpvibe_last_active','wpvibe_last_active_site')")]
u=b.execute("select meta_value from wp_usermeta where user_id=1 and meta_key='_application_passwords'").fetchone()
enc=lambda v: "base64_decode('"+base64.b64encode(v.encode()).decode()+"')"
code="<?php\n"+"".join(f"update_option({json.dumps(k)}, maybe_unserialize({enc(v)}));\n" for k,v in o)+(f"update_user_meta(1, '_application_passwords', maybe_unserialize({enc(u[0])}));\n" if u else "")+"echo 'RESTORED';\n"
open('/tmp/p21-secrets/restore-elementor.php','w').write(code); os.chmod('/tmp/p21-secrets/restore-elementor.php',0o600); print('app password captured:',bool(u),'options',len(o))
E
sed -i.bak "s/'P13_LOCK_LOGIN', false/'P13_LOCK_LOGIN', true/" $F/wp-content/mu-plugins/p13-tunnel-host.php; rm -f $F/wp-content/mu-plugins/*.bak
$B goto about:blank >/dev/null 2>&1
