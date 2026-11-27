#!/bin/bash
# usage: prep-site.sh <site> <oldport>  : fresh site from the bench-<site> plugin and theme copies + vibe-ai, snapshot DB, tunnel host mu-plugin (login unlocked), random admin pw in /tmp/p13-secrets/admin.pw, tunnel up. Prints the tunnel URL into tunnel-url.txt, PORT into port.txt.
source /tmp/fs-env.sh
B=${BENCH_DIR}; P=$B/phase13-wpvibe; s=$1; OLD=$2; F=~/Studio/fs-$s; umask 077
studio site create --path $F --name fs-$s --php 8.3 --skip-browser --skip-log-details >/dev/null 2>&1
PORT=$(studio site list --format json 2>/dev/null | python3 -c "
import sys,json
for x in json.load(sys.stdin):
  if x['name']=='fs-$s': print(x['port'])"); echo $PORT > $P/port.txt
studio site stop --path $F >/dev/null 2>&1
rm -rf $F/wp-content/plugins/* $F/wp-content/themes/*; cp -R ~/Studio/bench-$s/wp-content/plugins/. $F/wp-content/plugins/; cp -R ~/Studio/bench-$s/wp-content/themes/. $F/wp-content/themes/
rm -rf $F/wp-content/plugins/respira-for-wordpress $F/wp-content/plugins/respira-woocommerce-addon $F/wp-content/plugins/novamira-pro
studio wp plugin install vibe-ai --path=$F >/dev/null 2>&1
mkdir -p $F/wp-content/mu-plugins; cat > $F/wp-content/mu-plugins/p13-tunnel-host.php <<'PHP'
<?php
define( 'P13_LOCK_LOGIN', false );
// Benchmark only: answer on the temporary tunnel host, and refuse wp-login/wp-admin on it once locked.
if ( isset( $_SERVER['HTTP_HOST'] ) && substr( $_SERVER['HTTP_HOST'], -18 ) === '.the tunnel service.com' ) {
	$h = ( ! empty( $_SERVER['HTTP_X_FORWARDED_PROTO'] ) ? $_SERVER['HTTP_X_FORWARDED_PROTO'] : 'https' ) . '://' . $_SERVER['HTTP_HOST'];
	$_SERVER['HTTPS'] = 'on';
	add_filter( 'pre_option_home', function () use ( $h ) { return $h; } );
	add_filter( 'pre_option_siteurl', function () use ( $h ) { return $h; } );
	if ( P13_LOCK_LOGIN && preg_match( '#/wp-login\.php|/wp-admin/#', $_SERVER['REQUEST_URI'] ) ) { http_response_code( 403 ); exit; }
}
PHP
rm -f $F/wp-content/database/.ht.sqlite-wal $F/wp-content/database/.ht.sqlite-shm
python3 - "$B/raw/secrets/snapshots/$s.sqlite" "$F/wp-content/database/.ht.sqlite" $OLD $PORT <<'P'
import sys
d=open(sys.argv[1],'rb').read().replace(('localhost:'+sys.argv[3]).encode(),('localhost:'+sys.argv[4]).encode())
open(sys.argv[2],'wb').write(d)
P
rm -rf $F/wp-content/uploads; cp -R $B/raw/secrets/snapshots/$s-uploads $F/wp-content/uploads
for i in 1 2 3 4 5; do studio site start --path $F --skip-browser --skip-log-details >/dev/null 2>&1; sleep 3; [ "$(command curl -s -o /dev/null -w '%{http_code}' http://localhost:$PORT/)" = 200 ] && break; done
openssl rand -base64 36 | tr -d '/+=' | head -c 40 > /tmp/p13-secrets/admin.pw
studio wp user update admin --user_pass="$(cat /tmp/p13-secrets/admin.pw)" --path=$F >/dev/null 2>&1
studio wp plugin deactivate ai-engine easy-mcp-ai royal-mcp novamira novamira-pro mcp-adapter --path=$F >/dev/null 2>&1
studio wp plugin activate vibe-ai --path=$F >/dev/null 2>&1
for i in 1 2 3 4 5 6 7 8; do nohup /opt/homebrew/bin/the tunnel service tunnel --no-autoupdate --url http://localhost:$PORT > $P/tunnel-$s.log 2>&1 & echo $! > $P/tunnel.pid; sleep 15
  u=$(grep -o "https://[a-z0-9-]*\.the tunnel service\.com" $P/tunnel-$s.log | head -1); [ -n "$u" ] && { echo $u > $P/tunnel-url.txt; break; }; kill $(cat $P/tunnel.pid) 2>/dev/null; sleep 45; done
echo "site fs-$s port $PORT tunnel $(cat $P/tunnel-url.txt | sed 's/the tunnel service/TUNNEL/')"
