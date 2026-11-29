import { spawn } from 'node:child_process';
import { accessSync, constants, statSync } from 'node:fs';
import { delimiter, join, resolve as resolvePath } from 'node:path';

const MAX_OUTPUT_BYTES = 4 * 1024 * 1024;
const DEFAULT_TIMEOUT_MS = 120_000;
const DOCTOR_TIMEOUT_MS = 10_000;

function commandError(code, message) {
  return Object.assign(new Error(message), { code });
}

function resolveCommandPath(command, envKey, accessMode = constants.X_OK) {
  const candidates = command.includes('/') || command.includes('\\')
    ? [resolvePath(command)]
    : (process.env.PATH ?? '').split(delimiter).filter(Boolean).map(dir => resolvePath(join(dir, command)));

  for (const candidate of candidates) {
    try {
      if (!statSync(candidate).isFile()) continue;
      accessSync(candidate, accessMode);
      return candidate;
    } catch {
      continue;
    }
  }
  throw commandError('OMP_UNAVAILABLE', `Cannot access ${command}. Set ${envKey} to its path or add it to PATH.`);
}

export function runOmp(args, options) {
  const bun = process.env.BUN_BIN?.trim();
  const omp = resolveCommandPath(process.env.OMP_BIN?.trim() || 'omp', 'OMP_BIN', bun ? constants.R_OK : constants.X_OK);
  if (!bun) return runCommand(omp, args, options);
  return runCommand(resolveCommandPath(bun, 'BUN_BIN'), [omp, ...args], options);
}

export function promptTimeout() {
  const configured = process.env.OMP_TIMEOUT_MS?.trim();
  if (!configured) return DEFAULT_TIMEOUT_MS;
  const timeout = Number(configured);
  if (!Number.isInteger(timeout) || timeout < 1 || timeout > 2_147_483_647) {
    throw commandError('OMP_INVALID_CONFIG', 'OMP_TIMEOUT_MS must be a positive integer in milliseconds (maximum 2147483647).');
  }
  return timeout;
}

export function buildOmpArgs({ cwd, model, provider, profile, noSession = false, mode = 'json' }) {
  const args = ['--mode', mode];
  if (noSession) args.push('--no-session');
  if (cwd) args.push(`--cwd=${cwd}`);
  if (model) args.push(`--model=${model}`);
  if (provider) args.push(`--provider=${provider}`);
  if (profile) args.push(`--profile=${profile}`);
  return args;
}

export function normalizeCwd(cwd) {
  return cwd ? resolvePath(cwd) : undefined;
}

export function ompExitMessage({ code, signal, stderr, stdout }) {
  const status = signal ? `signal ${signal}` : `code ${code}`;
  const detail = stderr.trim() || stdout.trim().split('\n').at(-1) || 'no output';
  return `omp exited with ${status}: ${detail.slice(0, 2_000)}`;
}

export function runCommand(command, args, { cwd, input, signal, timeout = DEFAULT_TIMEOUT_MS } = {}) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) throw commandError('OMP_CANCELLED', 'omp call cancelled before launch');
    const child = spawn(command, args, {
      cwd,
      stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'],
    });

    let failure;
    let killTimer;
    function stop(error) {
      if (failure) return;
      failure = error;
      child.kill('SIGTERM');
      killTimer = setTimeout(() => {
        child.kill('SIGKILL');
        child.stdout.destroy();
        child.stderr.destroy();
      }, 2_000);
    }

    function collect(stream, name) {
      const chunks = [];
      let bytes = 0;
      stream.on('data', chunk => {
        if (failure) return;
        bytes += chunk.length;
        if (bytes > MAX_OUTPUT_BYTES) {
          stop(commandError('OMP_OUTPUT_LIMIT', `omp ${name} exceeded ${MAX_OUTPUT_BYTES} bytes`));
          return;
        }
        chunks.push(chunk);
      });
      return () => Buffer.concat(chunks, bytes).toString('utf8');
    }

    const stdout = collect(child.stdout, 'stdout');
    const stderr = collect(child.stderr, 'stderr');
    const abort = () => stop(commandError('OMP_CANCELLED', 'omp call cancelled'));
    signal?.addEventListener('abort', abort, { once: true });
    const timer = setTimeout(() => stop(commandError('OMP_TIMEOUT', `omp timed out after ${timeout} ms`)), timeout);

    child.on('error', error => { failure ??= error; });
    child.on('close', (code, exitSignal) => {
      clearTimeout(timer);
      clearTimeout(killTimer);
      signal?.removeEventListener('abort', abort);
      if (failure) reject(failure);
      else resolve({ code, signal: exitSignal, stdout: stdout(), stderr: stderr() });
    });
    if (child.stdin) {
      child.stdin.on('error', error => {
        if (error.code !== 'EPIPE' && error.code !== 'ERR_STREAM_DESTROYED') stop(error);
      });
      child.stdin.end(input, 'utf8');
    }
  });
}

async function versionCheck(name, command, run) {
  try {
    const result = await run();
    return { name, command, ok: result.code === 0, output: (result.stdout || result.stderr).trim() };
  } catch (error) {
    return { name, command, ok: false, output: error.message };
  }
}

export function doctor(signal) {
  const options = { timeout: DOCTOR_TIMEOUT_MS, signal };
  const omp = process.env.OMP_BIN?.trim() || 'omp';
  const bun = process.env.BUN_BIN?.trim();
  const checks = [versionCheck('omp', omp, () => runOmp(['--version'], options))];
  if (bun) {
    checks.push(versionCheck('bun', bun, () => runCommand(resolveCommandPath(bun, 'BUN_BIN'), ['--version'], options)));
  }
  return Promise.all(checks);
}
