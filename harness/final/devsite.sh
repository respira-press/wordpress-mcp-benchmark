#!/bin/bash
# usage: devsite.sh <plain|elementor> <PORT> <reset|sync>   dev copies fs-dev-*, reset from the benchmark snapshot or sync the plugin from the worktree
source /tmp/fs-env.sh
S=$1; PORT=$2; CMD=$3
B=${BENCH_DIR}
F=~/Studio/fs-dev-$S; SRC=~/Studio/fix-$S
case $S in plain) OLDP=8962;; elementor) OLDP=8963;; esac
W=${RESPIRA_WORKTREE}/wordpress-plugin
if [ "$CMD" = reset ]; then
  studio site stop --path $F >/dev/null 2>&1; sleep 1
  rm -rf $F/wp-content/plugins/* $F/wp-content/themes/*
  cp -R $SRC/wp-content/plugins/. $F/wp-content/plugins/; cp -R $SRC/wp-content/themes/. $F/wp-content/themes/
  rm -rf $F/wp-content/plugins/respira-for-wordpress
  grep -q RESPIRA_DEV_MODE $F/wp-config.php || sed -i.bak "s#/\* That's all, stop editing#define( 'RESPIRA_DEV_MODE', true );\n/* That's all, stop editing#" $F/wp-config.php
  rm -f $F/wp-content/database/.ht.sqlite-wal $F/wp-content/database/.ht.sqlite-shm
  python3 - "$B/raw/secrets/snapshots/$S.sqlite" "$F/wp-content/database/.ht.sqlite" $OLDP $PORT <<'P'
import sys
d=open(sys.argv[1],'rb').read().replace(('localhost:'+sys.argv[3]).encode(),('localhost:'+sys.argv[4]).encode())
open(sys.argv[2],'wb').write(d)
P
  rm -rf $F/wp-content/uploads; cp -R $B/raw/secrets/snapshots/$S-uploads $F/wp-content/uploads
fi
rsync -a --delete --exclude tests --exclude vendor --exclude node_modules $W/respira-for-wordpress/ $F/wp-content/plugins/respira-for-wordpress/
if [ "$CMD" = reset ]; then studio site start --path $F --skip-browser --skip-log-details >/dev/null 2>&1; fi
echo ok
