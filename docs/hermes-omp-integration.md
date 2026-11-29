# Delegate coding tasks from Hermes to OMP

Hermes interprets the user's request, delegates a task, and verifies the result. The MCP bridge passes the working directory and acceptance criteria to OMP, which analyzes or edits the code in a single run.

## Connect Hermes to OMP

Use the [README configuration example](../README.md#hermes-config-example) for your active Hermes profile. Register the bridge under `mcp_servers` with the server key `oh-my-pi` and add the repository's `skills` directory under `skills.external_dirs`.

```bash
hermes mcp test oh-my-pi
hermes chat
```

Confirm that the connection test lists `delegate_coding_task` and `doctor`. In a new chat, ask Hermes to perform a coding task or run `/omp-delegation` to load the skill explicitly. When Hermes uses Tool Search, it loads the tool schema through `tool_describe` and delegates through `tool_call`.

## Delegation examples

| User request | What Hermes does |
| --- | --- |
| “Trace how configuration is located and loaded in `/work/example`.” | Delegates with `inspect`, asks OMP for the relevant files and entry points, and verifies the key findings. |
| “Fix how `/work/example` handles empty configuration values.” | Checks for existing changes, delegates with `edit`, then reviews the diff and runs the relevant tests. |

An analysis request passes these arguments to the MCP tool.

```json
{
  "cwd": "/work/example",
  "intent": "inspect",
  "task": "Trace configuration loading and identify which file handles empty values.",
  "acceptanceCriteria": "Cite the entry point and the function that applies defaults."
}
```

`inspect` exposes OMP's read and search tools. `edit` adds file-editing tools. Hermes runs shell commands and tests. The `cwd` field takes an absolute path that the MCP server can access. OMP uses the MCP server's operating system permissions.

## Troubleshooting

| Symptom or error | What to check |
| --- | --- |
| Delegation tool is missing | Check the active profile's MCP configuration and `tools.include`. Run `hermes mcp test oh-my-pi`, then start a new chat. With Tool Search enabled, the tool may be listed in the deferred catalog. |
| `omp_unavailable` | Run `doctor` to check the launcher. If your OMP installation needs Bun and Hermes cannot find it on `PATH`, set `BUN_BIN` to the Bun executable's absolute path. |
| `invalid_workspace` | Check that Hermes' terminal and the MCP server can access the same checkout. |
| `omp_failed` | Read the returned error. Use `doctor` to check the launcher and check the OMP model configuration and provider authentication if needed. |
| `workspaceNeedsReview: true` | Check the working tree and diff for partial changes before continuing. Preserve existing changes and resume the remaining work. |
| `timeout` | Set `OMP_TIMEOUT_MS` in milliseconds if needed. Set Hermes' `timeout` in seconds a few seconds above the bridge deadline. |

MCP clients can use `prompt` with `mode: "text"` for the final response or `mode: "json"` for raw JSONL events.
