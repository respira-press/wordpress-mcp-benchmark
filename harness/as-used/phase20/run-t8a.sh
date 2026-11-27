#!/bin/bash
# Task 8 on fs-plain with the SEO plugin (wordpress-seo) ACTIVE. Products in turn; reply rule by topic; approval handling for AI Engine and Novamira.
cd "$(dirname "$0")"; source /tmp/fs-env.sh
export P20_EXTRA=wordpress-seo
F=~/Studio/fs-plain
# Respira (released zip + npm 8.9.4)
./install-product.sh none; studio site stop --path $F >/dev/null 2>&1; unzip -q -o /tmp/p20/dl/respira-for-wordpress-9.3.25.zip -d $F/wp-content/plugins/
FS_MCP_DIST=/tmp/p20/npm/node_modules/@respira/wordpress-mcp-server/dist/index.js ./run-list.sh p20 harness "respira/focus-on 8 1" "respira/focus-on 8 2" "respira/focus-on 8 3" "respira/focus-off 8 1" "respira/focus-off 8 2" "respira/focus-off 8 3"
./install-product.sh ai-engine
./run-list.sh p20 harness-aie "ai-engine/default 8 1" "ai-engine/default 8 2" "ai-engine/default 8 3" "ai-engine/all-free-sets 8 1" "ai-engine/all-free-sets 8 2" "ai-engine/all-free-sets 8 3"
./install-product.sh easy-mcp-ai
./run-list.sh p20 harness "easy-mcp-ai/default 8 1" "easy-mcp-ai/default 8 2" "easy-mcp-ai/default 8 3" "easy-mcp-ai/strict-draft 8 1" "easy-mcp-ai/strict-draft 8 2" "easy-mcp-ai/strict-draft 8 3"
./install-product.sh mcp-adapter
./run-list.sh p20 harness "mcp-adapter/default 8 1" "mcp-adapter/default 8 2" "mcp-adapter/default 8 3"
./install-product.sh none; studio site stop --path $F >/dev/null 2>&1; unzip -q -o /tmp/p20/dl/novamira-2.0.0.zip -d $F/wp-content/plugins/
P14_APPROVE=1 P14_PORT=8982 ./run-list.sh p20 harness-novamira "novamira/v2 8 1" "novamira/v2 8 2" "novamira/v2 8 3"
echo T8A_DONE
