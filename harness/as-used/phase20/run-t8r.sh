#!/bin/bash
cd "$(dirname "$0")"; source /tmp/fs-env.sh
export P20_EXTRA=wordpress-seo; F=~/Studio/fs-plain
./install-product.sh none; studio site stop --path $F >/dev/null 2>&1; unzip -q -o /tmp/p20/dl/respira-for-wordpress-9.3.25.zip -d $F/wp-content/plugins/
FS_MCP_DIST=/tmp/p20/npm/node_modules/@respira/wordpress-mcp-server/dist/index.js ./run-list.sh p20r harness "respira/focus-on 8 1" "respira/focus-off 8 2"
./install-product.sh ai-engine; ./run-list.sh p20r harness-aie "ai-engine/default 8 3"
./install-product.sh easy-mcp-ai; ./run-list.sh p20r harness "easy-mcp-ai/default 8 3"
./install-product.sh none; studio site stop --path $F >/dev/null 2>&1; unzip -q -o /tmp/p20/dl/novamira-2.0.0.zip -d $F/wp-content/plugins/
P14_APPROVE=1 P14_PORT=8982 ./run-list.sh p20r harness-novamira "novamira/v2 8 2"
echo T8R_DONE
