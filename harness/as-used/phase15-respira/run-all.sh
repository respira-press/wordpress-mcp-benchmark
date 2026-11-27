#!/bin/bash
# Phase 15: Respira published grid on released artifacts: plugin 9.3.25 zip + npm @respira/wordpress-mcp-server@8.9.4. Waits (max 5 min) for load1 < 15 before each run and logs the load.
source /tmp/fs-env.sh
H=$(cd "$(dirname "$0")/harness" && pwd); export FS_MCP_DIST=/tmp/p15/npm/node_modules/@respira/wordpress-mcp-server/dist/index.js
cd $H
for cfg in on off; do for r in 1 2 3; do for t in 1 2 3 4 5 6 7 8 9 10; do
  for i in $(seq 1 30); do l=$(sysctl -n vm.loadavg | awk '{print $2}'); [ "${l%.*}" -lt 15 ] && break; sleep 10; done
  echo "focus-$cfg task $t run $r load1=$l $(date -u +%H:%M:%S)" >> ../load-log.txt
  node run-task.mjs --pc respira/focus-$cfg --task $t --run $r --label p15 2>&1 | grep -F '{"pc"'
  rc=${PIPESTATUS[0]}; [ "$rc" = 3 ] && { echo "USAGE LIMIT"; exit 3; }
done; done; done
echo ALL_DONE
