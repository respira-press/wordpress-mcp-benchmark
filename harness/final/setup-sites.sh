#!/bin/bash
# Own copies of the five benchmark sites (fs-*), same plugins and themes as fix-*, so nothing the benchmark agent uses is touched.
set -e
for s in plain elementor woo divi bricks; do
  F=~/Studio/fs-$s; S=~/Studio/fix-$s
  studio site stop --path $F >/dev/null 2>&1 || true
  rm -rf $F/wp-content/plugins/* $F/wp-content/themes/*
  cp -R $S/wp-content/plugins/. $F/wp-content/plugins/
  cp -R $S/wp-content/themes/. $F/wp-content/themes/
  rm -rf $F/wp-content/plugins/respira-for-wordpress $F/wp-content/plugins/respira-woocommerce-addon
  grep -q RESPIRA_DEV_MODE $F/wp-config.php || sed -i.bak "s#/\* That's all, stop editing#define( 'RESPIRA_DEV_MODE', true );\n/* That's all, stop editing#" $F/wp-config.php
done
