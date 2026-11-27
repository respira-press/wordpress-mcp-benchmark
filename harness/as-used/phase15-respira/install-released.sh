#!/bin/bash
# Released artifacts exactly as a customer gets them: unzip into plugins.
for s in plain elementor woo divi bricks; do
  F=~/Studio/fs-$s; studio site stop --path $F >/dev/null 2>&1 || true
  rm -rf $F/wp-content/plugins/respira-for-wordpress $F/wp-content/plugins/respira-woocommerce-addon
  unzip -q /tmp/p15/dl/respira-for-wordpress-9.3.25.zip -d $F/wp-content/plugins/
  [ $s = woo ] && unzip -q /tmp/p15/dl/respira-woocommerce-addon-4.1.10.zip -d $F/wp-content/plugins/
done; echo installed
