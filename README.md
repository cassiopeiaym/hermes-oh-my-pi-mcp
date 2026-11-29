# hermes-oh-my-pi-mcp

A bridge for delegating repository analysis, reviews, and requested code changes from Hermes Agent to [oh-my-pi / omp](https://omp.sh/). Hermes picks the task, sends the working directory and acceptance criteria, then verifies the result.

## MCP tools

- `delegate_coding_task` runs a scoped OMP task with an absolute `cwd`, `task`, `acceptanceCriteria`, and `intent`. Use `inspect` for analysis and review, or `edit` when the user has requested changes.
- `doctor` verifies that the configured OMP launcher runs.
- `prompt` remains available to MCP clients that want raw one-shot text or JSONL output.

## Release notes

- [RELEASE_NOTES.md](RELEASE_NOTES.md)

Use this file to see what changed in each published version.

## Requirements

- Node.js 20+
- An executable `omp` on `PATH` or an absolute `OMP_BIN` path
- Bun on `PATH` for the npm installation of `omp`. Set `BUN_BIN` to an absolute path to use Bun explicitly for that install. Omit `BUN_BIN` for a standalone OMP binary.

## Install oh-my-pi

```bash
npm install -g @oh-my-pi/pi-coding-agent
```

See the [OMP quickstart](https://omp.sh/docs/quickstart) for other installation methods and model provider setup.

## Install the bridge from GitHub

```bash
git clone https://github.com/cassiopeiaym/hermes-oh-my-pi-mcp.git
cd hermes-oh-my-pi-mcp
npm ci
npm test
npm run doctor
```

## Hermes config example

Merge these entries into `~/.hermes/config.yaml` for your active profile. Keep the server key `oh-my-pi` so the bundled skill can match the tool name. Use absolute paths for your installation. [Hermes MCP configuration](https://hermes-agent.nousresearch.com/docs/user-guide/features/mcp) · [Hermes external skill directories](https://hermes-agent.nousresearch.com/docs/user-guide/features/skills#external-skill-directories)

```yaml
mcp_servers:
  oh-my-pi:
    command: /absolute/path/to/node
    args: [/absolute/path/to/hermes-oh-my-pi-mcp/src/index.js]
    timeout: 130
    tools:
      include: [delegate_coding_task, doctor]
    env:
      OMP_BIN: /absolute/path/to/omp
      BUN_BIN: /absolute/path/to/bun  # For an npm-installed omp when Bun is outside PATH

skills:
  external_dirs:
    - /absolute/path/to/hermes-oh-my-pi-mcp/skills
```

Check the MCP connection, then start a new Hermes chat to load the skill.

```bash
hermes mcp test oh-my-pi
hermes chat
```

Try asking Hermes to “Trace how configuration is loaded in `/path/to/repo` and cite the entry points” or “Update the validation function and its tests in `/path/to/repo`.” The skill tells Hermes when to delegate, how to select `inspect` or `edit`, and which evidence to check before reporting back. Use `/omp-delegation` to load the skill explicitly.

With Tool Search enabled, Hermes can load the delegation tool's schema with `tool_describe` and invoke it through `tool_call`. [Hermes Tool Search](https://hermes-agent.nousresearch.com/docs/user-guide/features/tool-search)

OMP needs a configured model and provider. Set `OMP_MODEL` under the server's `env` to pin a model for delegation. If the provider uses an environment variable for its credential, configure it under the same `env` block. `cwd` must refer to the same checkout that Hermes can inspect through its terminal tools.

## Verification and recovery

- `inspect` exposes OMP's read and search tools. `edit` also exposes its file-editing tools. Hermes runs the relevant tests and checks the diff using its own tools.
- `doctor` checks the launcher. A real delegation also checks the model connection.
- If an edit fails and returns `workspaceNeedsReview: true`, inspect the checkout and preserve partial changes before continuing.
- Each run has a 120-second default deadline and a 4 MiB cap per captured stream. Set `OMP_TIMEOUT_MS` under `env` to change the deadline. Keep Hermes' `timeout` in seconds slightly above the bridge deadline. The delegation report is capped at 12,000 characters and marks a truncated response.

See the [Hermes–OMP integration guide](docs/hermes-omp-integration.md) for MCP request examples and troubleshooting.
