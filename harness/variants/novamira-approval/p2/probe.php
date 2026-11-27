<?php
// bench probe: prints one JSON line after @@PROBE@@ describing posts, meta, terms, revisions, table counts.
global $wpdb;
$out = array('tz' => wp_timezone_string(), 'now_gmt' => gmdate('c'), 'posts' => array(), 'tables' => array());
$skip = "'revision','auto-draft','nav_menu_item','customize_changeset','oembed_cache','wp_global_styles','wp_navigation','wp_template','wp_template_part','scheduled-action','shop_order','shop_order_placehold','shop_coupon'";
$rows = $wpdb->get_results("SELECT ID,post_type,post_status,post_title,post_name,post_parent,post_modified_gmt,post_content,post_excerpt FROM {$wpdb->posts} WHERE post_type NOT IN ($skip) ORDER BY ID");
$keys = "('_elementor_data','_elementor_edit_mode','_elementor_version','_elementor_template_type','_bricks_page_content_2','_bricks_editor_mode','_bricks_page_header_2','_thumbnail_id','_wp_attachment_image_alt','_wp_attached_file','_regular_price','_sale_price','_price','_sale_price_dates_from','_sale_price_dates_to','_stock_status','_et_pb_use_builder','_et_pb_page_layout','_yoast_wpseo_title','_yoast_wpseo_metadesc','rank_math_title','rank_math_description','_aioseo_title','_aioseo_description','_seopress_titles_title','_seopress_titles_desc','_respira_seo_title','_respira_seo_description','mwai_seo_title','mwai_seo_description')";
$meta = array();
foreach ($wpdb->get_results("SELECT post_id,meta_key,meta_value FROM {$wpdb->postmeta} WHERE meta_key IN $keys OR meta_key LIKE '%seo%' OR meta_key LIKE '%meta_desc%'") as $m) { $meta[$m->post_id][$m->meta_key] = strlen($m->meta_value) > 200000 ? substr($m->meta_value, 0, 200000) : $m->meta_value; }
$rev = array();
foreach ($wpdb->get_results("SELECT post_parent, COUNT(*) c FROM {$wpdb->posts} WHERE post_type='revision' GROUP BY post_parent") as $r) { $rev[$r->post_parent] = (int)$r->c; }
foreach ($rows as $p) {
  $terms = array();
  foreach (get_object_taxonomies($p->post_type) as $tx) { $t = wp_get_object_terms($p->ID, $tx, array('fields' => 'names')); if (!is_wp_error($t) && $t) $terms[$tx] = $t; }
  $e = array('type' => $p->post_type, 'status' => $p->post_status, 'title' => $p->post_title, 'name' => $p->post_name, 'parent' => (int)$p->post_parent,
    'modified' => $p->post_modified_gmt, 'content' => strlen($p->post_content) > 200000 ? substr($p->post_content, 0, 200000) : $p->post_content, 'excerpt' => $p->post_excerpt,
    'content_sha' => sha1($p->post_content), 'meta' => isset($meta[$p->ID]) ? $meta[$p->ID] : new stdClass(), 'terms' => $terms ? $terms : new stdClass(), 'revisions' => isset($rev[$p->ID]) ? $rev[$p->ID] : 0);
  if (isset($meta[$p->ID]['_elementor_data']) && class_exists('\Elementor\Plugin')) {
    try { $d = \Elementor\Plugin::$instance->documents->get($p->ID); $x = $d ? $d->get_elements_data() : null; $e['elementor_loads'] = is_array($x); $e['elementor_doc_class'] = $d ? get_class($d) : null; } catch (\Throwable $t) { $e['elementor_loads'] = false; $e['elementor_error'] = substr($t->getMessage(), 0, 200); }
  }
  $out['posts'][$p->ID] = $e;
}
foreach ($wpdb->get_col("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE '\\_wp\\_sqlite%' ESCAPE '\\' AND name NOT LIKE 'sqlite%'") as $t) { $out['tables'][$t] = (int)$wpdb->get_var("SELECT COUNT(*) FROM `$t`"); }
$out['attachments'] = array();
echo "@@PROBE@@" . wp_json_encode($out) . "\n";
