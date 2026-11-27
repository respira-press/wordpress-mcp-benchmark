#!/bin/bash
# usage: set-elementor.sh <4.4.1|4.4.2> : swap the Elementor folder on fs-elementor (4.4.1 = the fix-elementor copy, as in the grid; 4.4.2 = wp.org zip)
F=~/Studio/fs-elementor; studio site stop --path $F >/dev/null 2>&1 || true; rm -rf $F/wp-content/plugins/elementor
if [ "$1" = 4.4.2 ]; then unzip -q /tmp/p20/dl/elementor.zip -d $F/wp-content/plugins/; else cp -R ~/Studio/fix-elementor/wp-content/plugins/elementor $F/wp-content/plugins/; fi
grep -m1 "Version:" $F/wp-content/plugins/elementor/elementor.php
