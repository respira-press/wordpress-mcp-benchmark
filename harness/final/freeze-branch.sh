#!/bin/bash
# usage: freeze-branch.sh <name>  : snapshot the worktree's plugin and built mcp-server into ${RESPIRA_WORKTREE}-<name>-frozen
set -e
SRC=${RESPIRA_WORKTREE}; DST=${RESPIRA_WORKTREE}-$1-frozen
rm -rf $DST; mkdir -p $DST/mcp-server $DST/wordpress-plugin $DST/plugins
rsync -a --exclude node_modules --exclude 'dist/__tests__' $SRC/mcp-server/ $DST/mcp-server/
ln -s $SRC/mcp-server/node_modules $DST/mcp-server/node_modules
rsync -a $SRC/wordpress-plugin/respira-for-wordpress $SRC/wordpress-plugin/respira-woocommerce-addon $DST/wordpress-plugin/
cp -R $SRC/plugins/respira-wordpress $DST/plugins/ 2>/dev/null || true
echo frozen $DST
