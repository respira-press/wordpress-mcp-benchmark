// Benchmark-only native Studio worker under Node 22, avoiding bundled Node 24 undici crash.
import { fork } from 'node:child_process';
import { writeFileSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
const site = process.argv[2], port = Number(process.argv[3]);
if (!['plain','elementor','divi','bricks','woo'].includes(site) || port < 8980 || port > 8999) throw new Error('Benchmark sites only');
const bench = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const pidfile = join(bench, `fallback-${site}.pid`);
writeFileSync(pidfile, String(process.pid));
const child = fork(`${process.env.HOME}/.studio/cli/php-server-child.mjs`, [], { execArgv: [], stdio: ['ignore','inherit','inherit','ipc'] });
const messageId = randomUUID();
child.on('message', (m) => {
 if (m.topic === 'ready') child.send({ topic: 'start-server', messageId, data: { config: { siteId: `fs-${site}`, sitePath: `${process.env.HOME}/Studio/fs-${site}`, port, phpVersion: '8.3', wordpressInstallMode: 'do-not-attempt-installing', skipSqliteSetup: true } } });
 if (m.topic === 'result') console.log('BENCH_WORKER_READY', site, process.version);
});
child.on('exit', (code) => { rmSync(pidfile, { force: true }); process.exit(code || 0); });
process.on('SIGTERM', () => { child.kill('SIGTERM'); });
