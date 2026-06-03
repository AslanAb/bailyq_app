import { exec, spawn } from 'node:child_process';

const COMPLETION_MARKER = 'Exported: dist';
const KILL_DELAY_MS = 1_000;

let killed = false;
let killTimer;
let outputBuffer = '';

const child = spawn('npx expo export --platform web', {
  stdio: ['inherit', 'pipe', 'pipe'],
  env: { ...process.env, CI: '1' },
  shell: true,
});

function killProcessTree() {
  killed = true;

  if (process.platform === 'win32') {
    exec(`taskkill /PID ${child.pid} /T /F`, () => {
      process.exit(0);
    });
    return;
  }

  child.kill('SIGTERM');
  setTimeout(() => {
    if (!child.killed) {
      child.kill('SIGKILL');
    }
  }, 5_000).unref();
}

function handleOutput(chunk) {
  const text = chunk.toString();
  outputBuffer += text;
  process.stdout.write(chunk);

  if (killed || !outputBuffer.includes(COMPLETION_MARKER)) {
    return;
  }

  killTimer = setTimeout(killProcessTree, KILL_DELAY_MS);
}

child.stdout.on('data', handleOutput);
child.stderr.on('data', (chunk) => {
  outputBuffer += chunk.toString();
  process.stderr.write(chunk);

  if (!killed && outputBuffer.includes(COMPLETION_MARKER)) {
    clearTimeout(killTimer);
    killTimer = setTimeout(killProcessTree, KILL_DELAY_MS);
  }
});

child.on('close', (code) => {
  clearTimeout(killTimer);

  if (killed) {
    process.exit(0);
    return;
  }

  process.exit(code ?? 1);
});

child.on('error', (error) => {
  console.error(error);
  process.exit(1);
});
