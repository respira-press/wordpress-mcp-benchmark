#!/bin/bash
# Builds MySQL-backed copies of the five bench sites for the Royal MCP re-run. Usage: build-mysql-sites.sh plain elementor ...
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; . "$HERE/env.sh"; set -a; . "$BENCH/raw/secrets/admin.env"; set +a
SITES=("$@")
for s in "${SITES[@]}"; do
  D=$P5/sites/$s; PORT=$(port_of $s); DB=p5_$s; B=$HOME/Studio/bench-$s
  rm -rf "$D"; mkdir -p "$D"; cp -R $P5/wpcore/wordpress/. "$D/"
  mysql -h127.0.0.1 -P$MYSQL_PORT -uroot -e "DROP DATABASE IF EXISTS $DB; CREATE DATABASE $DB CHARACTER SET utf8mb4;"
  rm -rf "$D/wp-content/themes/"*; mkdir -p "$D/wp-content/themes" "$D/wp-content/plugins"
  cp -R $B/wp-content/themes/. "$D/wp-content/themes/"
  cp -R $B/wp-content/plugins/royal-mcp "$D/wp-content/plugins/"
  [ $s = elementor ] && cp -R $B/wp-content/plugins/elementor "$D/wp-content/plugins/"
  [ $s = woo ] && cp -R $B/wp-content/plugins/woocommerce "$D/wp-content/plugins/"
  W="$WPCLI --path=$D"
  $W config create --dbname=$DB --dbuser=wpb --dbpass=<LOCAL_DB_PASSWORD> --dbhost=127.0.0.1:$MYSQL_PORT --skip-check --quiet
  $W config set WP_DEBUG false --raw; $W config set WP_DEBUG_DISPLAY false --raw
  $W core install --url=http://localhost:$PORT --title="Bench Site" --admin_user=admin --admin_password="$ADMIN_PASS" --admin_email=admin@example.test --skip-email
  $W option update siteurl http://localhost:$PORT; $W option update home http://localhost:$PORT
  $W rewrite structure '/%year%/%monthnum%/%day%/%postname%/' --quiet
  case $s in plain) T=twentytwentyfive;; elementor) T=hello-elementor;; woo) T=storefront;; divi) T=Divi;; bricks) T=bricks;; esac
  $W theme activate $T
  [ $s = elementor ] && $W plugin activate elementor
  [ $s = woo ] && $W plugin activate woocommerce
  BENCH_BUILDER=$s BENCH_IMG_DIR=$BENCH/scripts/seed $W eval-file $BENCH/scripts/seed/seed.php
  [ $s = woo ] && $W eval-file $BENCH/scripts/seed/seed-woo.php
  $W option get siteurl; $W core version
  echo "built $s on $DB port $PORT"
done
