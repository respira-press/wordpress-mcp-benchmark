#!/bin/bash
cd "$(dirname "$0")"; source /tmp/fs-env.sh; mkdir -p /tmp/p2-cwd
P20_EXTRA=wordpress-seo ./run-list.sh p20 harness-royal "royal-mcp/default 8 1" "royal-mcp/default 8 2" "royal-mcp/default 8 3" "royal-mcp/compact 8 1" "royal-mcp/compact 8 2" "royal-mcp/compact 8 3"
./run-list.sh p20 harness-royal "royal-mcp/default 10 1" "royal-mcp/default 10 2" "royal-mcp/default 10 3" "royal-mcp/compact 10 1" "royal-mcp/compact 10 2" "royal-mcp/compact 10 3"
echo ROYAL_DONE
