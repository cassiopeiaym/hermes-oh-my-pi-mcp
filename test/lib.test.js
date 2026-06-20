import test from 'node:test';
import assert from 'node:assert/strict';
import { buildOmpArgs } from '../src/lib.js';

test('buildOmpArgs includes flags in the expected order', () => {
  const args = buildOmpArgs({
    prompt: 'hello world',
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
    '--cwd', '/tmp/project',
    '--model', 'gpt-5.2',
    '--provider', 'openai',
    '--profile', 'hermes',
    'hello world',
  ]);
});
