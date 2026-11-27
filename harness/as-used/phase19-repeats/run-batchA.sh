#!/bin/bash
# Phase 19 repeats (Studio sites): reply text by topic. Each run once; waits (max 1 min) for load1 < 15 and logs the load.
cd "$(dirname "$0")"
export P16_ELEM_SNAP=
./install-product.sh ai-engine
./run-list.sh p19 harness "ai-engine/default 4 1" "ai-engine/default 2 1" "ai-engine/default 2 3" "ai-engine/default 2 2" "ai-engine/default 4 3" "ai-engine/all-free-sets 4 1" "ai-engine/all-free-sets 4 3"
./run-list.sh p19 harness-aie "ai-engine/all-free-sets 5 3" "ai-engine/all-free-sets 5 1"
./install-product.sh easy-mcp-ai
./run-list.sh p19 harness "easy-mcp-ai/default 4 1" "easy-mcp-ai/default 8 1" "easy-mcp-ai/default 8 3" "easy-mcp-ai/default 4 3" "easy-mcp-ai/default 4 2" "easy-mcp-ai/default 8 2" "easy-mcp-ai/strict-draft 4 1" "easy-mcp-ai/strict-draft 5 3" "easy-mcp-ai/strict-draft 4 2"
./install-product.sh mcp-adapter
./run-list.sh p19 harness "mcp-adapter/default 2 1" "mcp-adapter/default 9 3" "mcp-adapter/default 5 3" "mcp-adapter/default 5 2" "mcp-adapter/default 9 2" "mcp-adapter/default 5 1" "mcp-adapter/default 9 1" "mcp-adapter/default 2 3" "mcp-adapter/default 2 2" "woocommerce-mcp/default 9 3" "woocommerce-mcp/default 9 2" "woocommerce-mcp/default 9 1"
./install-product.sh none
./set-elementor.sh 4.4.2
P16_ELEM_SNAP=$PWD/snap-elementor-442 ./run-list.sh p19 harness "elementor-builtin/abilities-on 2 1" "elementor-builtin/abilities-on 2 3" "elementor-builtin/abilities-on 2 2"
echo BATCHA_DONE
