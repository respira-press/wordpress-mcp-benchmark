#!/bin/bash
# usage: drive.sh <label> <mcp-dist-index.js> <on|off> <run> <task...>
source /tmp/fs-env.sh
L=$1; export FS_MCP_DIST=$2; F=$3; R=$4; shift 4
cd "$(dirname "$0")"
for t in "$@"; do
  /opt/homebrew/bin/node run-task.mjs --pc respira/focus-$F --task $t --run $R --label $L 2>&1 | tail -2
  rc=${PIPESTATUS[0]}; if [ "$rc" = 3 ]; then echo "USAGE LIMIT, stopping"; exit 3; fi
done
