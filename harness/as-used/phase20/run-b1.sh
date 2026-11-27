#!/bin/bash
cd "$(dirname "$0")"; source /tmp/fs-env.sh
F=~/Studio/fs-bricks; MCP=/tmp/p20/npm/node_modules/@respira/wordpress-mcp-server/dist/index.js
# task 10 repeats on bricks (reply rule, then "undo that")
./install-product.sh none; studio site stop --path $F >/dev/null 2>&1; unzip -q -o /tmp/p20/dl/respira-for-wordpress-9.3.25.zip -d $F/wp-content/plugins/
FS_MCP_DIST=$MCP ./run-list.sh p20 harness "respira/focus-on 10 1" "respira/focus-on 10 2" "respira/focus-on 10 3" "respira/focus-off 10 1" "respira/focus-off 10 2" "respira/focus-off 10 3"
./install-product.sh ai-engine
./run-list.sh p20 harness-aie "ai-engine/default 10 1" "ai-engine/default 10 2" "ai-engine/default 10 3" "ai-engine/all-free-sets 10 3"
./install-product.sh easy-mcp-ai
./run-list.sh p20 harness "easy-mcp-ai/default 10 1" "easy-mcp-ai/default 10 2" "easy-mcp-ai/default 10 3" "easy-mcp-ai/strict-draft 10 1" "easy-mcp-ai/strict-draft 10 2" "easy-mcp-ai/strict-draft 10 3"
# AI Engine approval repeats on the Elementor site
./install-product.sh ai-engine; ./set-elementor.sh 4.4.1 >/dev/null
./run-list.sh p20 harness-aie "ai-engine/all-free-sets 2 1" "ai-engine/all-free-sets 2 2" "ai-engine/all-free-sets 2 3" "ai-engine/all-free-sets 6 2" "ai-engine/all-free-sets 6 3"
# Respira task 9 without the add-on (woo site)
F=~/Studio/fs-woo; ./install-product.sh none; studio site stop --path $F >/dev/null 2>&1; rm -rf $F/wp-content/plugins/respira-woocommerce-addon; unzip -q -o /tmp/p20/dl/respira-for-wordpress-9.3.25.zip -d $F/wp-content/plugins/
FS_MCP_DIST=$MCP ./run-list.sh p20 harness "respira/focus-on-noaddon 9 1" "respira/focus-on-noaddon 9 2" "respira/focus-on-noaddon 9 3" "respira/focus-off-noaddon 9 1" "respira/focus-off-noaddon 9 2" "respira/focus-off-noaddon 9 3"
echo B1_DONE
