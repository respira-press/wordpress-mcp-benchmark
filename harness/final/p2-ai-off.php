<?php
$o = get_option('mwai_options', array()); $o['mcp_abilities']=false; $o['mcp_dynamic_rest']=false; $o['mcp_beast']=false; update_option('mwai_options',$o); echo "OK\n";
