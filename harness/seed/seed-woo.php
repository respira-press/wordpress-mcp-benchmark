<?php
// Imports WooCommerce's bundled sample products (idempotent). Run on bench-woo only.
if (get_option('bench_woo_seeded')) { echo "woo already seeded\n"; return; }
$admin = get_users(['role'=>'administrator','number'=>1])[0]; wp_set_current_user($admin->ID);
$csv = WP_PLUGIN_DIR.'/woocommerce/sample-data/sample_products.csv';
require_once WC_ABSPATH.'includes/import/abstract-wc-product-importer.php';
require_once WC_ABSPATH.'includes/import/class-wc-product-csv-importer.php';
$imp = new WC_Product_CSV_Importer($csv, ['parse'=>true,'mapping'=>[]]);
$r = $imp->import();
echo "woo products imported: ".count($r['imported'])." failed: ".count($r['failed'])." updated: ".count($r['updated'])."\n";
update_option('bench_woo_seeded', gmdate('c'));
