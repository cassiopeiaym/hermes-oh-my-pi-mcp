---
name: omp-delegation
description: Delegate multi-file code analysis, review, and requested edits to OMP, then verify the result.
---

# Delegate coding work to OMP

Use `mcp__oh_my_pi__delegate_coding_task` for a multi-file investigation, code review, or requested implementation. When Hermes uses Tool Search, load the schema with `tool_describe` and invoke it through `tool_call`. Handle quick lookups and final verification with Hermes tools.

1. Resolve the target checkout to an absolute path that the MCP server can access. Before an edit, check `git status --short` in that checkout and note existing user changes.
2. Use `inspect` for analysis and review. Use `edit` when the user has requested code changes. Give OMP one bounded `task` with the relevant files, user constraints, and concrete `acceptanceCriteria`.
3. Treat OMP's report as a starting point. For analysis, verify important findings against the files. For edits, inspect `git status --short`, the scoped diff, and any new files. Run the relevant checks with Hermes tools. Report the changes and checks you actually verified.
4. If delegation is unavailable, use `mcp__oh_my_pi__doctor` when available and continue with Hermes tools. If the run timed out or returned `workspaceNeedsReview: true`, inspect the workspace before continuing an edit. Preserve partial work and existing user changes. Continue only the remaining work with Hermes tools or a new, narrowly scoped delegation.

Keep edits to the same checkout sequential and base each follow-up on the current files and verified results.
