#!/bin/bash
# usage: run-site.sh <port> <restorefile> <start-run:end-run per task given as task:first:last ...>   e.g. 1:2:3 8:1:3
source /tmp/fs-env.sh
H=$(cd "$(dirname "$0")/harness" && pwd); PORT=$1; RESTORE=$2; shift 2
export P13_SERVER=wpvibe P13_CWD="${PROJECT_DIR}" P13_RESTORE=$RESTORE P12_PORT=$PORT
cd $H
for spec in "$@"; do IFS=: read t a b <<< "$spec"; for r in $(seq $a $b); do
  for i in $(seq 1 30); do l=$(sysctl -n vm.loadavg | awk '{print $2}'); [ "${l%.*}" -lt 15 ] && break; sleep 10; done
  echo "task $t run $r start load1=$l $(date -u +%H:%M:%S)" >> ../load-log.txt
  node run-task.mjs --pc wpvibe/default --task $t --run $r --label p13 2>&1 | grep -F '{"pc"'
done; done
echo SITE_DONE
