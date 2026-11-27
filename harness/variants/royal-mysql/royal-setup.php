<?php
// Same option as the set-up script setup-pass2.sh: enabled, API key, user 1. Key comes from the environment.
$k = getenv('ROYAL_KEY'); $st = get_option('royal_mcp_settings', array()); $st['enabled']=true; $st['api_key']=$k; $st['api_key_user_id']=1; unset($st['api_key_hash']); update_option('royal_mcp_settings', $st); echo "OK\n";
