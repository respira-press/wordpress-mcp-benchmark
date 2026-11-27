#!/bin/bash
# usage: run-cells.sh <label> <task> <runs> <pc>...   one site (P14_PORT from port.txt); waits (max 5 min) for load1 < 15 before each run and logs the load
source /tmp/fs-env.sh
H=$(cd "$(dirname "$0")/harness" && pwd); L=$1; T=$2; N=$3; shift 3
export P14_PORT=$(cat "$H/../port.txt")
cd $H
for pc in "$@"; do for r in $(seq 1 $N); do
  for i in $(seq 1 30); do l=$(sysctl -n vm.loadavg | awk '{print $2}'); [ "${l%.*}" -lt 15 ] && break; sleep 10; done
  echo "$L $pc task $T run $r load1=$l $(date -u +%H:%M:%S)" >> ../load-log.txt
  node run-task.mjs --pc $pc --task $T --run $r --label $L 2>&1 | grep -F '{"pc"'
done; done
echo CELLS_DONE
