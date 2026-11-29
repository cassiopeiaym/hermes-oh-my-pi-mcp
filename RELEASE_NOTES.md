# Release Notes

## Unreleased

- Add `delegate_coding_task` and a Hermes skill for code analysis, requested edits, and verification.
- Launch `omp` directly by default and retain `BUN_BIN` for Bun-based installs that need an explicit runtime path.
- Pass prompts on stdin and preserve the one-shot text and JSONL output modes.
- Add request cancellation, a configurable timeout, and bounded output capture.
- Update the MCP SDK and Zod, test both tools over MCP stdio, and document installation from the GitHub checkout.

## v0.1.0

Initial public release of `hermes-oh-my-pi-mcp`.

### Included
- MCP bridge for `oh-my-pi` / `omp`
- `prompt` tool for one-shot coding prompts
- `doctor` tool for runtime and dependency checks
- Bun-aware launcher support
- `OMP_BIN` and `BUN_BIN` overrides
- Public-package metadata and MIT license
- Detailed integration guide for Hermes users

### Documentation
- `README.md` — quick start, Hermes config examples, and usage overview
- `docs/hermes-omp-integration.md` — detailed explanation of Hermes / MCP / Skill call structure

### Verification
- `npm test`
- `npm pack --dry-run`
- `node ./src/index.js doctor`
