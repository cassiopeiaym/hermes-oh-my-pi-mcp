# hermes-oh-my-pi-mcp

A tiny Hermes-friendly bridge for [oh-my-pi / omp](https://omp.sh/).

It exposes two MCP tools:

- `prompt` — run `omp` in one-shot mode and return the output
- `doctor` — verify `omp` and `bun` are available locally

## Why this exists

Hermes works well with MCP, plugins, and custom tools. oh-my-pi already provides a strong CLI/runtime, so this bridge lets Hermes users call it without reimplementing the agent stack.

## Requirements

- Node.js 20+
- `omp` installed and on `PATH`
- `bun` installed and on `PATH` because `omp` is Bun-based

## Install oh-my-pi

```bash
npm install -g @oh-my-pi/pi-coding-agent
```

If the `omp` binary fails with `bun: No such file or directory`, install Bun 1.3.14+ and retry.

## Local development

```bash
npm install
npm test
npm run doctor
```

## Run as an MCP server

```bash
npx hermes-oh-my-pi-mcp
```

Or from source:

```bash
node ./src/index.js
```

## Hermes config example

Add this to Hermes MCP config:

```json
{
  "mcpServers": {
    "oh-my-pi": {
      "command": "npx",
      "args": ["-y", "hermes-oh-my-pi-mcp"]
    }
  }
}
```

If you want to point Hermes at a local checkout instead:

```json
{
  "mcpServers": {
    "oh-my-pi": {
      "command": "node",
      "args": ["/absolute/path/to/hermes-oh-my-pi-mcp/src/index.js"]
    }
  }
}
```

## Notes

- The bridge runs `omp` in a one-shot JSON-friendly mode and returns the text response.
- Set `OMP_BIN` if your binary is not just `omp`.
- Set `BUN_BIN` if Bun is installed somewhere custom.
