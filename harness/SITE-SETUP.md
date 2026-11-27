# Building the five test sites

Tools used: WordPress Studio CLI 1.16.0 (`studio`), WordPress 7.1.5, PHP 8.3, Node 22 or later. Ports 8981 and up were assigned by Studio; edit the port constants in `final/run-task.mjs` and `final/p2/studio-fallback.mjs` to match yours.

```
mkdir -p "$BENCH_DIR/raw/secrets"
echo "ADMIN_PASS=$(openssl rand -hex 12)" > "$BENCH_DIR/raw/secrets/admin.env"; . "$BENCH_DIR/raw/secrets/admin.env"
for s in plain elementor divi bricks woo; do
  studio site create --path ~/Studio/bench-$s --name bench-$s --php 8.3 --wp latest --admin-password "$ADMIN_PASS" --skip-browser --skip-log-details
done
# Divi 5.10.1 and Bricks 2.3.4 are licensed themes: copy your own licensed copies into the Divi and Bricks sites, then activate them
studio wp plugin install elementor --activate --path=~/Studio/bench-elementor
studio wp theme install hello-elementor --activate --path=~/Studio/bench-elementor
studio wp plugin install woocommerce --activate --path=~/Studio/bench-woo
studio wp theme install storefront --activate --path=~/Studio/bench-woo
phase1-footprint-and-seed/seed.sh      # identical content on every site, plus 25 sample products on the shop site
```

Versions used: Elementor 4.4.1 (4.4.2 for the Elementor MCP product), Hello Elementor 3.5.2, Divi 5.10.1, Bricks 2.3.4, WooCommerce 11.3.1, Storefront 4.6.2, Twenty Twenty-Five 1.5. The plain site also holds the Yoast SEO plugin, active for task 8.

Then take a copy of each seeded site's database file and uploads folder (the snapshots the runner resets from), build the `fs-*` copies with `final/setup-sites.sh`, and install the product under test with `final/install-product.sh` or by hand. Credentials for each product are read from environment variables, for example `APPBASIC_<site>` (base64 of `admin:` plus an application password created with `studio wp user application-password create admin bench-mcp --porcelain`). `phase1-footprint-and-seed/measure-mcp.mjs` measures a product's tool list (initialize result plus the full tools list, as bytes and tokens).
