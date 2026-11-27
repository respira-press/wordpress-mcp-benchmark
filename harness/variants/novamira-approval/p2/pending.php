<?php
// Benchmark only: list Novamira approval requests that are waiting for a person (read only).
global $wpdb; $out = array();
foreach ( $wpdb->get_results( "SELECT option_name, option_value FROM {$wpdb->options} WHERE option_name LIKE 'novamira_confirmation_request_%'" ) as $r ) {
	$v = maybe_unserialize( $r->option_value );
	if ( is_array( $v ) && isset( $v['state'] ) && 'pending_confirmation' === $v['state'] ) {
		$out[] = array( 'id' => isset( $v['id'] ) ? $v['id'] : substr( $r->option_name, -32 ), 'attention' => isset( $v['attention'] ) ? $v['attention'] : ( isset( $v['review']['attention'] ) ? $v['review']['attention'] : null ), 'summary' => isset( $v['summary'] ) ? $v['summary'] : ( isset( $v['review']['summary'] ) ? $v['review']['summary'] : null ), 'ability' => isset( $v['ability_name'] ) ? $v['ability_name'] : ( isset( $v['parameters']['ability_name'] ) ? $v['parameters']['ability_name'] : ( isset( $v['arguments']['ability_name'] ) ? $v['arguments']['ability_name'] : ( isset( $v['tool'] ) ? $v['tool'] : null ) ) ), 'created' => isset( $v['created'] ) ? $v['created'] : null );
	}
}
echo 'PENDING_JSON=' . wp_json_encode( $out ) . "\n";
