#!/bin/bash
# usage: run-list.sh <label> <harness-dir> "<pc> <task> <run>" ... : one run per spec, in order; waits (max 1 min) for load1 < 15 and logs the load.
source /tmp/fs-env.sh
L=$1; H=$(cd "$(dirname "$0")/$2" && pwd); shift 2
export P14_APPROVE=${P14_APPROVE:-}
cd $H
for spec in "$@"; do read -r pc t r <<< "$spec"
  for i in $(seq 1 6); do l=$(sysctl -n vm.loadavg | awk '{print $2}'); [ "${l%.*}" -lt 15 ] && break; sleep 10; done
  echo "$L $pc task $t run $r load1=$l $(date -u +%H:%M:%S)" >> ../load-log.txt
  node run-task.mjs --pc $pc --task $t --run $r --label $L 2>&1 | grep -F '{"pc"' | cut -c1-170
done
echo LIST_DONE
