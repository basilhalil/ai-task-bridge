# Project Context

> Update only on lasting, important changes. Keep it short.

## Identity
- **Name:** ai-task-bridge (open source, planned license MIT)
- **Purpose:** collaboration protocol between Claude Code and OpenAI Codex (shared memory in `.ai/`,
  task IDs, role split) to improve quality and reduce wasted usage limits. Built with its own protocol.
- **Task prefix:** `ATB`
- **Path:** `D:\AI Task Bridge`

## Current state (2026-12-03)
- No source code yet; only the v2.0 workflow files. Implementation is planned in `ATB-0001`.
- **Not a Git repository yet** (ATB-0001 step 0 asks the user before `git init`).
- No `.gitignore` yet. `.ai/`, `AGENTS.md`, `CLAUDE.md` must stay tracked.

## Tech stack (decided in ATB-0001, not yet implemented)
- Node.js ≥ 22, ESM, zero runtime dependencies; tests with `node:test`.
- npm package `ai-task-bridge`, CLI bins `ai-task-bridge` / `atb`.
- Product source in `templates/`; this repo's own `.ai/` is a dogfood instance, not the template.

## Commands
| Purpose | Command |
|---|---|
| Test | `npm test` (after ATB-0001 M1) |
| Check install | `node bin/atb.js doctor --budget` (after M4) |

## Permanent decisions
- Instruction files in English; communication with the user in Arabic.
- No external APIs/MCP/services, no telemetry, no network access in the CLI.
- No push / publish / deploy without explicit user approval.
