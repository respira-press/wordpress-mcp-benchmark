<?php
$o = get_option('mwai_options', array()); $o['mcp_abilities']=true; $o['mcp_dynamic_rest']=true; $o['mcp_beast']=true; update_option('mwai_options',$o); echo "OK\n";
