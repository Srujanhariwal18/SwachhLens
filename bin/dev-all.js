import { spawn } from 'node:child_process';

console.log('\x1b[32m%s\x1b[0m', '=====================================================');
console.log('\x1b[32m%s\x1b[0m', '  CleanCity - Public Waste Monitoring System');
console.log('\x1b[32m%s\x1b[0m', '  Full Stack Development Environment');
console.log('\x1b[32m%s\x1b[0m', '=====================================================');
console.log('\x1b[36m%s\x1b[0m', '→ Starting Backend API on http://127.0.0.1:5000');
console.log('\x1b[36m%s\x1b[0m', '→ Starting Vite Frontend on http://localhost:5173\n');

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

const backend = spawn('node', ['--watch', 'src/server.js'], {
  stdio: 'inherit',
  shell: isWin,
});

const frontend = spawn(npmCmd, ['run', 'dev', '--prefix', 'frontend'], {
  stdio: 'inherit',
  shell: isWin,
});

const cleanup = () => {
  try {
    backend.kill();
  } catch {}
  try {
    frontend.kill();
  } catch {}
  process.exit(0);
};

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
process.on('exit', cleanup);

