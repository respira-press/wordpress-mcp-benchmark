#!/bin/bash
# usage: make-site.sh <site> : fresh Studio site fs-<site> (PHP 8.3) with the bench-<site> plugin and theme copies (other products' plugins present but inactive). Writes the port to port.txt.
source /tmp/fs-env.sh
s=$1; F=~/Studio/fs-$s
studio site create --path $F --name fs-$s --php 8.3 --skip-browser --skip-log-details >/dev/null 2>&1
PORT=$(studio site list --format json 2>/dev/null | python3 -c "
import sys,json
for x in json.load(sys.stdin):
  if x['name']=='fs-$s': print(x['port'])"); echo $PORT > $(dirname $0)/port.txt
studio site stop --path $F >/dev/null 2>&1
rm -rf $F/wp-content/plugins/* $F/wp-content/themes/*; cp -R ~/Studio/bench-$s/wp-content/plugins/. $F/wp-content/plugins/; cp -R ~/Studio/bench-$s/wp-content/themes/. $F/wp-content/themes/
echo "fs-$s port $PORT"
