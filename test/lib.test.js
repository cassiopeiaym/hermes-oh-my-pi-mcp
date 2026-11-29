import test from 'node:test';
import assert from 'node:assert/strict';
import { buildOmpArgs, runCommand } from '../src/lib.js';

test('buildOmpArgs includes flags in the expected order', () => {
  const args = buildOmpArgs({
    cwd: '/tmp/project',
    model: 'gpt-5.2',
    provider: 'openai',
    profile: 'hermes',
    noSession: true,
    mode: 'json',
  });

  assert.deepEqual(args, [
    '--mode', 'json',
    '--no-session',
    '--cwd=/tmp/project',
    '--model=gpt-5.2',
    '--provider=openai',
    '--profile=hermes',
  ]);
});

test('runCommand terminates a child that exceeds the timeout', async () => {
  await assert.rejects(runCommand(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], {
    timeout: 100,
  }), /timed out after 100 ms/);
});

test('runCommand terminates a child when a call is cancelled', async () => {
  const controller = new AbortController();
  const result = runCommand(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], {
    signal: controller.signal,
  });
  controller.abort();
  await assert.rejects(result, /call cancelled/);
});

test('runCommand bounds captured output', async () => {
  await assert.rejects(runCommand(process.execPath, ['-e', 'process.stdout.write(Buffer.alloc(5 * 1024 * 1024))']),
    /stdout exceeded/);
});
