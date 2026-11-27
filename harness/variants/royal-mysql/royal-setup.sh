#!/bin/bash
. "$(dirname "$0")/env.sh"; set -a; . $BENCH/raw/secrets/pass2.env; set +a
for s in "$@"; do k=ROYAL_$s; export ROYAL_KEY="${!k}"
  /tmp/p5/wp5 --path=/tmp/p5/sites/$s plugin activate royal-mcp 2>&1 | tail -2; /tmp/p5/wp5 --path=/tmp/p5/sites/$s eval-file $(dirname "$0")/royal-setup.php; done
