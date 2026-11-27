#!/bin/bash
# usage: install-product.sh <ai-engine|easy-mcp-ai|mcp-adapter|none> : same five clean sites, other products' folders removed, the product's newest release unzipped (wp.org zips in /tmp/p16/dl)
for s in plain elementor woo divi bricks; do
  F=~/Studio/fs-$s; studio site stop --path $F >/dev/null 2>&1 || true
  for d in ai-engine easy-mcp-ai royal-mcp novamira novamira-pro respira-for-wordpress respira-woocommerce-addon; do rm -rf $F/wp-content/plugins/$d; done
  case $1 in
   ai-engine|easy-mcp-ai) unzip -q /tmp/p16/dl/$1.zip -d $F/wp-content/plugins/;;
   mcp-adapter) rm -rf $F/wp-content/plugins/mcp-adapter; unzip -q /tmp/p16/dl/mcp-adapter.zip -d $F/wp-content/plugins/;;
  esac
done; echo "installed $1"
