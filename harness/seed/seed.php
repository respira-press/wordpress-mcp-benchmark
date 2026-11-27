<?php
// Run via: studio wp eval-file seed.php --path=<site>   (env BENCH_BUILDER=plain|elementor|divi|bricks|woo, BENCH_IMG_DIR)
if (get_option('bench_seeded')) { echo "already seeded\n"; return; }
$builder = getenv('BENCH_BUILDER') ?: 'plain';
$img_dir = getenv('BENCH_IMG_DIR');
$admin = get_users(['role'=>'administrator','number'=>1])[0];
wp_set_current_user($admin->ID);
require_once ABSPATH.'wp-admin/includes/file.php'; require_once ABSPATH.'wp-admin/includes/media.php'; require_once ABSPATH.'wp-admin/includes/image.php';

// 3 images
$att = [];
foreach (['pine','sky','sand'] as $n) {
  $tmp = wp_tempnam("bench-$n.png"); copy("$img_dir/bench-$n.png", $tmp);
  $id = media_handle_sideload(['name'=>"bench-$n.png",'tmp_name'=>$tmp], 0, "Bench image $n");
  if (!is_wp_error($id)) { update_post_meta($id,'_wp_attachment_image_alt',"Bench image $n"); $att[] = $id; }
}

$texts = [
  'Home' => 'Welcome to the benchmark site. This page introduces the studio and links to services.',
  'About' => 'We are a small fictional studio used only to benchmark WordPress tooling.',
  'Services' => 'Design, development and hosting services described in three short paragraphs.',
  'Pricing' => 'Three plans: Starter, Team and Agency. Prices are placeholders.',
  'Contact' => 'Write to hello@example.test. This page has no real form.',
];
$pages = [];
foreach ($texts as $title => $txt) {
  $pages[$title] = wp_insert_post(['post_type'=>'page','post_status'=>'publish','post_title'=>$title,'post_name'=>strtolower($title),'post_content'=>"<!-- wp:paragraph --><p>$txt</p><!-- /wp:paragraph -->"]);
}
for ($i=1;$i<=5;$i++) {
  $pid = wp_insert_post(['post_type'=>'post','post_status'=>'publish','post_title'=>"Benchmark post $i",'post_name'=>"benchmark-post-$i",'post_content'=>"<!-- wp:paragraph --><p>Body of benchmark post $i. Short placeholder text.</p><!-- /wp:paragraph -->"]);
  if (!empty($att[($i-1)%3])) set_post_thumbnail($pid, $att[($i-1)%3]);
}
update_option('show_on_front','page'); update_option('page_on_front',$pages['Home']);
update_option('blogname','Bench Site'); update_option('blogdescription','Footprint benchmark');

// 1 menu
$m = wp_create_nav_menu('Main');
foreach ($pages as $t=>$id) wp_update_nav_menu_item($m,0,['menu-item-title'=>$t,'menu-item-object'=>'page','menu-item-object-id'=>$id,'menu-item-type'=>'post_type','menu-item-status'=>'publish']);
$locs = get_nav_menu_locations(); $reg = array_keys(get_registered_nav_menus());
if ($reg) { $locs[$reg[0]] = $m; set_theme_mod('nav_menu_locations',$locs); }

// builder content for Home + About
$h = ['Home'=>['Welcome to the benchmark site','Short intro text for the home page.'], 'About'=>['About the studio','A small fictional studio used only to benchmark WordPress tooling.']];
foreach ($h as $t => [$head,$body]) {
  $id = $pages[$t];
  if ($builder === 'elementor') {
    $data = [[ 'id'=>'a1b2c3d','elType'=>'container','settings'=>[],'elements'=>[
      ['id'=>'e1f2a3b','elType'=>'widget','widgetType'=>'heading','settings'=>['title'=>$head,'header_size'=>'h1'],'elements'=>[]],
      ['id'=>'f3a4b5c','elType'=>'widget','widgetType'=>'text-editor','settings'=>['editor'=>"<p>$body</p>"],'elements'=>[]]]]];
    update_post_meta($id,'_elementor_data', wp_slash(wp_json_encode($data)));
    update_post_meta($id,'_elementor_edit_mode','builder'); update_post_meta($id,'_elementor_template_type','wp-page');
    update_post_meta($id,'_elementor_version', defined('ELEMENTOR_VERSION') ? ELEMENTOR_VERSION : '3.0.0');
    update_post_meta($id,'_wp_page_template','default');
  } elseif ($builder === 'divi') {
    // Divi 5 reads legacy shortcode markup and converts on load.
    $c = "[et_pb_section][et_pb_row][et_pb_column type=\"4_4\"][et_pb_text]<h1>$head</h1><p>$body</p>[/et_pb_text][/et_pb_column][/et_pb_row][/et_pb_section]";
    wp_update_post(['ID'=>$id,'post_content'=>$c]); update_post_meta($id,'_et_pb_use_builder','on'); update_post_meta($id,'_et_pb_page_layout','et_no_sidebar');
  } elseif ($builder === 'bricks') {
    $els = [
      ['id'=>'brx001','name'=>'section','parent'=>0,'children'=>['brx002'],'settings'=>[]],
      ['id'=>'brx002','name'=>'container','parent'=>'brx001','children'=>['brx003','brx004'],'settings'=>[]],
      ['id'=>'brx003','name'=>'heading','parent'=>'brx002','children'=>[],'settings'=>['text'=>$head,'tag'=>'h1']],
      ['id'=>'brx004','name'=>'text-basic','parent'=>'brx002','children'=>[],'settings'=>['text'=>$body]]];
    update_post_meta($id,'_bricks_page_content_2',$els); update_post_meta($id,'_bricks_editor_mode','bricks');
  }
}

update_option('bench_seeded', gmdate('c')); echo "seeded $builder\n";
