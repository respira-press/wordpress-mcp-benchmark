# phase5 environment (no secrets here)
export P5=/tmp/p5
export PHP=/opt/homebrew/opt/php@8.3/bin/php
export WPCLI="$PHP -d memory_limit=1G $P5/wp-cli.phar"
export BENCH=${BENCH_DIR}
export MYSQL_PORT=33965
port_of(){ case $1 in plain) echo 8991;; elementor) echo 8992;; woo) echo 8993;; divi) echo 8994;; bricks) echo 8995;; esac; }
