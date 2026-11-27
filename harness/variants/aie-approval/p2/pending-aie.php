<?php
// Benchmark only: list AI Engine MCP approval requests waiting for the owner (read only).
$items = get_option( 'mwai_mcp_approvals', array() ); $out = array();
if ( is_array( $items ) ) { foreach ( $items as $it ) { if ( is_array( $it ) && isset( $it['status'] ) && 'pending' === $it['status'] ) { $out[] = array( 'id' => isset( $it['key'] ) ? $it['key'] : '', 'ability' => isset( $it['tool'] ) ? $it['tool'] : null, 'summary' => isset( $it['summary'] ) ? $it['summary'] : null, 'attention' => null ); } } }
echo 'PENDING_JSON=' . wp_json_encode( $out ) . "\n";
