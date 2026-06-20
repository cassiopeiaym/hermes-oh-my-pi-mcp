import { spawn } from 'node:child_process';
import { accessSync, constants } from 'node:fs';
import { delimiter, join, resolve as resolvePath } from 'node:path';

export function resolveCommand(envKey, fallback) {
  const value = process.env[envKey]?.trim();
  return value || fallback;
}

export function findExecutable(command) {
  if (!command) return null;
  if (command.includes('/') || command.includes('\\')) {
    try {
      accessSync(command, constants.X_OK);
      return command;
    } catch {
      return null;
    }
  }

  for (const part of (process.env.PATH || '').split(delimiter)) {
    if (!part) continue;
    const candidate = join(part, command);
    try {
      accessSync(candidate, constants.X_OK);
      return candidate;
    } catch {
      continue;
    }
  }
  return null;
}

export function resolveOmpBinary() {
  const configured = resolveCommand('OMP_BIN', 'omp');
  return findExecutable(configured) || configured;
}

export function resolveRunnerBinary() {
  return resolveCommand('BUN_BIN', 'bun');
}

export function buildOmpArgs({ prompt, cwd, model, provider, profile, noSession = false, mode = 'json' }) {
  const args = [];
  if (mode) args.push('--mode', mode);
  if (noSession) args.push('--no-session');
  if (cwd) args.push('--cwd', cwd);
  if (model) args.push('--model', model);
  if (provider) args.push('--provider', provider);
  if (profile) args.push('--profile', profile);
  args.push(prompt);
  return args;
}

export function normalizeCwd(cwd) {
  return cwd ? resolvePath(cwd) : undefined;
}

export async function runCommand(command, args, options = {}) {
  return await new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: { ...process.env, ...(options.env || {}) },
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => (stdout += chunk));
    child.stderr.on('data', (chunk) => (stderr += chunk));
    child.on('error', reject);
    child.on('close', (code) => {
      resolve({ code: code ?? 1, stdout, stderr });
    });
  });
}

export function safeParseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function doctor() {
  const ompBin = resolveCommand('OMP_BIN', 'omp');
  const bunBin = resolveCommand('BUN_BIN', 'bun');
  const checks = [];

  try {
    const omp = await runCommand(bunBin, [ompBin, '--version']);
    checks.push({ name: 'omp', command: ompBin, ok: omp.code === 0, output: (omp.stdout || omp.stderr).trim() });
  } catch (error) {
    checks.push({ name: 'omp', command: ompBin, ok: false, output: error instanceof Error ? error.message : String(error) });
  }

  try {
    const bun = await runCommand(bunBin, ['--version']);
    checks.push({ name: 'bun', command: bunBin, ok: bun.code === 0, output: (bun.stdout || bun.stderr).trim() });
  } catch (error) {
    checks.push({ name: 'bun', command: bunBin, ok: false, output: error instanceof Error ? error.message : String(error) });
  }

  return checks;
}
