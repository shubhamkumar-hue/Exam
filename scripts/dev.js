// Rebuilds the pages and restarts the server when a file changes. One command for Windows, Mac and Linux.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { build } from 'vite';

// The build switches NODE_ENV to production. The server must not inherit that.
const env = { ...process.env };
const root = path.resolve(import.meta.dirname, '..');
await build({ configFile: path.join(root, 'web', 'vite.config.js'), mode: 'development', logLevel: 'warn', build: { watch: {} } });
const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', '--env-file-if-exists=.env', '--watch', path.join('server', 'index.js')], { cwd: root, env, stdio: 'inherit' });
server.on('exit', (code) => process.exit(code ?? 0));
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { server.kill(); process.exit(0); });
