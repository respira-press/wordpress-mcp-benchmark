#!/bin/bash
cd "$(dirname "$0")"
./run-list.sh p19 harness-royal "royal-mcp/compact 4 1" "royal-mcp/compact 9 3" "royal-mcp/compact 9 2" "royal-mcp/compact 8 3" "royal-mcp/compact 4 3" "royal-mcp/compact 4 2" "royal-mcp/default 4 1" "royal-mcp/default 8 1" "royal-mcp/default 9 3" "royal-mcp/default 9 2" "royal-mcp/default 9 1" "royal-mcp/default 8 3" "royal-mcp/default 4 3" "royal-mcp/default 4 2" "royal-mcp/default 8 2"
echo BATCHR_DONE
