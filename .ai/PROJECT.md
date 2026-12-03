# Project Context

- **Name:** ai-task-bridge
- **Purpose:** Shared task workflow for Claude Code and Codex using Markdown in `.ai/`.
- **Stack:** Node.js ≥ 22, ESM, zero runtime dependencies, node:test.
- **Package:** `ai-task-bridge`, CLI bins `ai-task-bridge` and `atb`.
- **Product templates:** `templates/`. This repository's own `.ai/` is a separate installation.

| Purpose | Command |
| --- | --- |
| Tests | `npm test` |
| Validate installation | `node bin/atb.js doctor --budget` |

Instructions and commits are in English. User communication is in Arabic.
The CLI uses no network, telemetry, or external services. Push, publish, and deploy require explicit approval.
