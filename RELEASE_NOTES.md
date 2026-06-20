# Release Notes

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
