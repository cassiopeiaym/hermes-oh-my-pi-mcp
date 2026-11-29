import { realpath, stat } from 'node:fs/promises';
import { isAbsolute } from 'node:path';
import { buildOmpArgs, ompExitMessage, promptTimeout, runOmp } from './lib.js';

const MAX_RESULT_CHARS = 12_000;
const TOOLS = { inspect: 'read,grep,glob', edit: 'read,grep,glob,edit,write' };
const ERROR_CODES = new Map([
  ['OMP_UNAVAILABLE', 'omp_unavailable'],
  ['ENOENT', 'omp_unavailable'],
  ['EACCES', 'omp_unavailable'],
  ['OMP_INVALID_CONFIG', 'invalid_configuration'],
  ['OMP_CANCELLED', 'cancelled'],
  ['OMP_TIMEOUT', 'timeout'],
  ['OMP_OUTPUT_LIMIT', 'output_limit'],
]);

function failure(code, message, workspaceNeedsReview = false) {
  return {
    isError: true,
    content: [{ type: 'text', text: JSON.stringify({ code, message, workspaceNeedsReview }) }],
  };
}

export async function delegateCodingTask(input, { signal }) {
  const { intent, task, acceptanceCriteria } = input;
  if (!isAbsolute(input.cwd)) return failure('invalid_workspace', 'cwd must be an absolute path.');

  let cwd;
  try {
    cwd = await realpath(input.cwd);
    if (!(await stat(cwd)).isDirectory()) {
      return failure('invalid_workspace', 'cwd must be a directory.');
    }
  } catch {
    return failure('invalid_workspace', 'cwd must be accessible from the MCP server host.');
  }
  if (signal.aborted) return failure('cancelled', 'omp call cancelled before launch');

  const args = buildOmpArgs({ cwd, model: process.env.OMP_MODEL?.trim(), noSession: true, mode: 'text' });
  args.push('--no-title', '--no-tools', `--tools=${TOOLS[intent]}`, '--no-lsp', '--approval-mode=write');
  const prompt = [
    `Complete the following ${intent === 'inspect' ? 'analysis' : 'code-editing'} task for Hermes. Work within the given workspace.`,
    `Task\n${task}`,
    `Acceptance criteria\n${acceptanceCriteria}`,
    'Report findings or changes with file paths. Include unresolved issues and checks Hermes should run.',
  ].join('\n\n');

  let result;
  try {
    result = await runOmp(args, { cwd, input: prompt, signal, timeout: promptTimeout() });
  } catch (error) {
    const code = ERROR_CODES.get(error.code) ?? 'omp_failed';
    const mayHaveRun = code !== 'omp_unavailable' && code !== 'invalid_configuration';
    return failure(code, error.message, intent === 'edit' && mayHaveRun);
  }

  const workspaceNeedsReview = intent === 'edit';
  if (result.code !== 0) return failure('omp_failed', ompExitMessage(result), workspaceNeedsReview);
  const output = result.stdout.trim();
  if (!output) return failure('empty_response', 'omp exited without a final response.', workspaceNeedsReview);

  const summary = { cwd, intent, output: output.slice(0, MAX_RESULT_CHARS), outputTruncated: output.length > MAX_RESULT_CHARS };
  return { structuredContent: summary, content: [{ type: 'text', text: JSON.stringify(summary) }] };
}
