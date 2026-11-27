#!/usr/bin/env bash
# Seeds one or all bench sites with identical content. Usage: seed.sh [plain|elementor|divi|bricks|woo ...]
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
SITES=("$@"); [ ${#SITES[@]} -eq 0 ] && SITES=(plain elementor divi bricks woo)
[ -f "$HERE/seed/bench-pine.png" ] || php "$HERE/seed/make-images.php" "$HERE/seed"
for s in "${SITES[@]}"; do
  echo "== seeding bench-$s"
  BENCH_BUILDER=$s BENCH_IMG_DIR="$HERE/seed" studio wp eval-file "$HERE/seed/seed.php" --path="$HOME/Studio/bench-$s" 2>&1 | grep -vE '[│╭╰]|^$|Update available' | tail -5
done
for s in "${SITES[@]}"; do
  if [ "$s" = woo ]; then studio wp eval-file "$HERE/seed/seed-woo.php" --path="$HOME/Studio/bench-woo" 2>&1 | grep -vE '[│╭╰]|^$|Update available' | tail -3; fi
done
