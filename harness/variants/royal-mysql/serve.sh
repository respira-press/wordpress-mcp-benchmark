#!/bin/bash
# serve.sh start|stop|status [site...] : PHP built-in server per MySQL site (own PIDs under /tmp/p5/pids)
. "$(dirname "$0")/env.sh"; mkdir -p $P5/pids $P5/logs
act=$1; shift; SITES=("$@"); [ ${#SITES[@]} -eq 0 ] && SITES=(plain elementor woo divi bricks)
for s in "${SITES[@]}"; do
  PORT=$(port_of $s); PF=$P5/pids/$s.pid
  case $act in
   start) if [ -f $PF ] && kill -0 $(cat $PF) 2>/dev/null; then continue; fi
     (cd $P5/sites/$s && PHP_CLI_SERVER_WORKERS=6 nohup $PHP -d memory_limit=512M -d max_execution_time=300 -d date.timezone=UTC -d display_errors=0 -d error_log=$P5/logs/php-$s.log -S localhost:$PORT -t $P5/sites/$s > $P5/logs/srv-$s.out 2>&1 & echo $! > $PF) ;;
   stop) [ -f $PF ] && kill $(cat $PF) 2>/dev/null; rm -f $PF ;;
   status) [ -f $PF ] && kill -0 $(cat $PF) 2>/dev/null && echo "$s up pid $(cat $PF)" || echo "$s down";;
  esac
done
