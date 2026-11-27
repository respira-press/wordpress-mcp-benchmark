#!/bin/bash
# usage: run-grid.sh <label> "<pc list>" "<task list>" <runs> : per pc, per round, per task. Waits (max 5 min) for load1 < 15 and logs the load. Extended follow-up trigger is in the harness.
source /tmp/fs-env.sh
H=$(cd "$(dirname "$0")/harness" && pwd); L=$1; PCS=$2; TS=$3; N=$4
export P16_ELEM_SNAP=$(cd "$H/.." && pwd)/snap-elementor-442
[ "$P16_ELEM_ON" != 1 ] && unset P16_ELEM_SNAP
cd $H
for pc in $PCS; do for r in $(seq 1 $N); do for t in $TS; do
  for i in $(seq 1 6); do l=$(sysctl -n vm.loadavg | awk '{print $2}'); [ "${l%.*}" -lt 15 ] && break; sleep 10; done
  echo "$L $pc task $t run $r load1=$l $(date -u +%H:%M:%S)" >> ../load-log.txt
  node run-task.mjs --pc $pc --task $t --run $r --label $L 2>&1 | grep -F '{"pc"'
done; done; done
echo GRID_DONE
