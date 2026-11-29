import assert from 'node:assert/strict';
import { mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

test('MCP discovers and calls the bridge tools over stdio', async t => {
  const dir = await realpath(await mkdtemp(join(tmpdir(), 'hermes-omp-')));
  const omp = join(dir, 'omp');
  await writeFile(omp, `#!${process.execPath}
const { appendFileSync, readFileSync } = require('node:fs');
const args = process.argv.slice(2);
if (args.includes('--version')) {
  console.log('omp/test');
} else {
  const prompt = readFileSync(0, 'utf8');
  if (prompt === 'request an error') {
    console.error('fixture error');
    process.exitCode = 2;
  } else if (prompt.includes('simulate partial change')) {
    appendFileSync('partial.txt', 'edit\\n');
    console.error('fixture stopped after a change');
    process.exitCode = 2;
  } else if (args.includes('--no-tools')) {
    console.log(JSON.stringify({ args, cwd: process.cwd(), prompt }));
  } else if (args.includes('text')) {
    console.log(prompt);
  } else {
    console.log(JSON.stringify({ args, cwd: process.cwd(), prompt }));
    console.log(JSON.stringify({ type: 'agent_end' }));
  }
}
`, { mode: 0o755 });

  const client = new Client({ name: 'bridge-test', version: '1.0.0' });
  t.after(async () => {
    await client.close();
    await rm(dir, { recursive: true, force: true });
  });
  await client.connect(new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL('../src/index.js', import.meta.url))],
    env: { OMP_BIN: omp, BUN_BIN: '', OMP_MODEL: 'fixture/model' },
  }));

  const { tools } = await client.listTools();
  assert.deepEqual(tools.map(tool => tool.name).sort(), ['delegate_coding_task', 'doctor', 'prompt']);

  const doctor = await client.callTool({ name: 'doctor' });
  assert.deepEqual(JSON.parse(doctor.content[0].text).checks, [
    { name: 'omp', command: omp, ok: true, output: 'omp/test' },
  ]);

  const prompt = '안녕하세요\n두 번째 줄';
  const json = await client.callTool({ name: 'prompt', arguments: { prompt, cwd: dir, noSession: true } });
  assert.deepEqual(json.content[0].text.split('\n').map(line => JSON.parse(line)), [
    { args: ['--mode', 'json', '--no-session', `--cwd=${dir}`], cwd: dir, prompt },
    { type: 'agent_end' },
  ]);
  const text = await client.callTool({ name: 'prompt', arguments: { prompt, mode: 'text' } });
  assert.equal(text.content[0].text, prompt);

  const failure = await client.callTool({ name: 'prompt', arguments: { prompt: 'request an error' } });
  assert.equal(failure.isError, true);
  assert.match(failure.content[0].text, /omp exited with code 2: fixture error/);

  const task = { cwd: dir, task: 'Find the setup flow', acceptanceCriteria: 'Identify the entry point' };
  for (const [intent, tools] of [['inspect', 'read,grep,glob'], ['edit', 'read,grep,glob,edit,write']]) {
    const result = await client.callTool({ name: 'delegate_coding_task', arguments: { ...task, intent } });
    assert.equal(result.isError, undefined);
    const { cwd, intent: reportedIntent, output } = result.structuredContent;
    assert.equal(cwd, dir);
    assert.equal(reportedIntent, intent);
    assert.deepEqual(JSON.parse(result.content[0].text), result.structuredContent);
    const child = JSON.parse(output);
    assert.equal(child.cwd, dir);
    assert.ok(child.args.includes('--no-tools'));
    assert.ok(child.args.includes('--no-session'));
    assert.ok(child.args.includes('--model=fixture/model'));
    assert.ok(child.args.includes(`--tools=${tools}`));
    assert.match(child.prompt, /Find the setup flow[\s\S]*Identify the entry point/);
  }

  for (const cwd of ['relative', join(dir, 'missing'), omp]) {
    const invalid = await client.callTool({
      name: 'delegate_coding_task', arguments: { ...task, cwd, intent: 'edit' },
    });
    assert.equal(invalid.isError, true);
    assert.equal(JSON.parse(invalid.content[0].text).code, 'invalid_workspace');
    assert.equal(JSON.parse(invalid.content[0].text).workspaceNeedsReview, false);
  }

  const partial = await client.callTool({
    name: 'delegate_coding_task', arguments: { ...task, task: 'simulate partial change', intent: 'edit' },
  });
  assert.equal(partial.isError, true);
  assert.deepEqual(JSON.parse(partial.content[0].text), {
    code: 'omp_failed', message: 'omp exited with code 2: fixture stopped after a change', workspaceNeedsReview: true,
  });
  assert.equal(await readFile(join(dir, 'partial.txt'), 'utf8'), 'edit\n');
});
