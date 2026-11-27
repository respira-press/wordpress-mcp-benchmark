# Phase 11: WooCommerce MCP task run

- Connected as in `harness/final/configs/woocommerce-mcp.json`: WooCommerce 11.3.1 + MCP Adapter 0.7.2 (the transport, active), Respira plugin deactivated; Adapter default server `/wp-json/mcp/mcp-adapter-default-server`, application-password Basic auth taken from the existing secrets file (`APPBASIC_woo`); WooCommerce abilities (`meta.mcp.public`) reached via discover / get-info / execute. The 11.2.2 native endpoint and the custom "direct server" rows were not used (11.3.0 removed the endpoint; the direct server is a bench-made mu-plugin).
- This is the same connection as the `mcp-adapter/default-server` setting on the shop site. Here it is labelled `woocommerce-mcp`.
- Site: fresh Studio site fs-woo (PHP 8.3, WP 7.1.5), plugins/themes copied from fix-woo as in the other phases, database and uploads reset from the woo snapshot before every run. Port 8978.
- Scored by the same task 9 checker (sale from tomorrow for 7 days; expected_from_day etc.). Harness records use config `default-server`.
- Failures: 3/3 class P, see results.txt. The first set of runs, on a wrong port, was discarded and repeated (cause class `rig`).
