#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { buildOmpArgs, doctor as runDoctor, normalizeCwd, resolveOmpBinary, resolveRunnerBinary, runCommand, safeParseJson } from './lib.js';

const server = new McpServer({
  name: 'hermes-oh-my-pi-mcp',
  version: '0.1.0',
});

server.tool(
  'prompt',
  'Run oh-my-pi (omp) in one-shot mode and return the result as text or JSON.',
  {
    prompt: z.string().min(1),
    cwd: z.string().optional(),
    model: z.string().optional(),
    provider: z.string().optional(),
    profile: z.string().optional(),
    noSession: z.boolean().optional(),
    mode: z.enum(['text', 'json']).optional(),
  },
  async (input) => {
    const ompBinary = resolveOmpBinary();
    const runner = resolveRunnerBinary();
    const cwd = normalizeCwd(input.cwd);
    const args = buildOmpArgs({
      prompt: input.prompt,
      cwd,
      model: input.model,
      provider: input.provider,
      profile: input.profile,
      noSession: input.noSession,
      mode: input.mode ?? 'json',
    });

    const result = await runCommand(runner, [ompBinary, ...args], { cwd });
    if (result.code !== 0) {
      throw new Error(`omp exited with code ${result.code}: ${result.stderr.trim() || result.stdout.trim() || 'no output'}`);
    }

    const raw = (result.stdout || '').trim();
    const parsed = safeParseJson(raw);
    const text = parsed ? JSON.stringify(parsed, null, 2) : raw || '(empty response)';

    return {
      content: [
        { type: 'text', text },
      ],
    };
  }
);

server.tool(
  'doctor',
  'Check whether the local oh-my-pi and bun runtime are available.',
  {},
  async () => {
    const checks = await runDoctor();
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({ checks }, null, 2),
        },
      ],
    };
  }
);

if (process.argv[2] === 'doctor' || process.argv.includes('--doctor')) {
  const checks = await runDoctor();
  console.log(JSON.stringify({ checks }, null, 2));
  process.exit(checks.every((c) => c.ok) ? 0 : 1);
}

const transport = new StdioServerTransport();
await server.connect(transport);
