#!/bin/bash
# usage: install-code.sh <repo-root>   (copies the plugin and add-on under test into the fs-* sites)
W=$1/wordpress-plugin
for s in plain elementor woo divi bricks; do
  F=~/Studio/fs-$s
  studio site stop --path $F >/dev/null 2>&1 || true
  rsync -a --delete --exclude tests --exclude vendor --exclude node_modules $W/respira-for-wordpress/ $F/wp-content/plugins/respira-for-wordpress/
  [ $s = woo ] && rsync -a --delete --exclude tests $W/respira-woocommerce-addon/ $F/wp-content/plugins/respira-woocommerce-addon/
done
echo installed from $1
