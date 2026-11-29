#!/usr/bin/env node
import { createRequire } from 'node:module';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { delegateCodingTask } from './delegation.js';
import { buildOmpArgs, doctor as runDoctor, normalizeCwd, ompExitMessage, promptTimeout, runOmp } from './lib.js';

const { name, version } = createRequire(import.meta.url)('../package.json');
const server = new McpServer({ name, version });

server.registerTool('delegate_coding_task', {
  description: 'Delegate a scoped repository analysis, code review, or requested code edit to oh-my-pi. Use for work spanning multiple files. Returns a short report for the caller to verify.',
  inputSchema: {
    cwd: z.string().min(1).describe('Absolute path to the workspace on the MCP server host'),
    intent: z.enum(['inspect', 'edit']).describe('Use inspect for analysis or review. Use edit when the user requests changes.'),
    task: z.string().trim().min(1).describe('Give the goal, relevant files, and scope of this task'),
    acceptanceCriteria: z.string().trim().min(1).describe('Describe the evidence or observable result required to complete the task'),
  },
}, delegateCodingTask);

server.registerTool(
  'prompt',
  {
    description: 'Run oh-my-pi (omp) once and return the final text or a newline-delimited JSON event stream (default).',
    inputSchema: {
      prompt: z.string().refine(value => value.trim().length > 0, 'Prompt must contain text'),
      cwd: z.string().optional(),
      model: z.string().optional(),
      provider: z.string().optional(),
      profile: z.string().optional(),
      noSession: z.boolean().optional(),
      mode: z.enum(['text', 'json']).optional(),
    },
  },
  async (input, { signal }) => {
    const cwd = normalizeCwd(input.cwd);
    const result = await runOmp(buildOmpArgs({ ...input, cwd }), {
      cwd,
      input: input.prompt,
      signal,
      timeout: promptTimeout(),
    });
    if (result.code !== 0) {
      throw new Error(ompExitMessage(result));
    }

    return {
      content: [{ type: 'text', text: result.stdout.trim() || '(empty response)' }],
    };
  }
);

server.registerTool(
  'doctor',
  { description: 'Check whether the configured oh-my-pi launcher runs.' },
  async ({ signal }) => {
    const checks = await runDoctor(signal);
    return { content: [{ type: 'text', text: JSON.stringify({ checks }, null, 2) }] };
  }
);

if (process.argv[2] === 'doctor' || process.argv.includes('--doctor')) {
  const checks = await runDoctor();
  console.log(JSON.stringify({ checks }, null, 2));
  process.exitCode = checks.every(c => c.ok) ? 0 : 1;
} else {
  await server.connect(new StdioServerTransport());
}
