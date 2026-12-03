# AGENTS.md — Shared Instructions (AI Task Bridge v2.0)

This file is read by **all** AI assistants (OpenAI Codex, Claude Code, others).
Claude Code imports it via `CLAUDE.md`; role rules in `CLAUDE.md` override the Codex role below **for Claude only**.

## Start of every session
1. Read `.ai/PROTOCOL.md` (workflow, routes, commands) and `.ai/PROJECT.md` (project facts).
2. If a task ID is given (e.g. `ATB-0001`), read **only** `.ai/tasks/<ID>.md` — never all historical tasks.
3. Check the real code/Git state before trusting the docs.

## Language
- System/instruction files, task files, code, commits: **English**.
- Talk to the user: **Arabic**. Understand commands in Arabic or English, in natural phrasing.

## Shared rules
- `.ai/` is the shared, persistent memory. The task file is the single source of truth for a task; `.ai/TASKS.md` is only an index.
- Do not re-analyze the whole project or re-decide settled decisions without a concrete reason.
- Pick the lightest route that fits (see PROTOCOL). No double review for simple work.
- Write a checkpoint into the task file after every significant step — limits can end a session at any time.
- Never mark tests as passed unless they were actually run. Never invent usage/token numbers.
- Do not add external APIs, MCP servers or services to run this workflow.

## Safety
- Never store passwords, API keys, tokens or sensitive personal/beneficiary data in any file.
- Never revert changes made by the user or the other assistant.
- Only one assistant edits the working tree at a time (see "Active Agent" in PROTOCOL).
- No `git push`, deployment, destructive deletion or risky data migration without explicit user approval.
- CRITICAL-route changes never reach production without user approval.
- Keep any existing project security rules intact.

## Default role of Codex — Software Engineer & DevOps
Default owner of: implementing approved plans, technical feasibility review, frontend & backend,
API integration, database & migrations, debugging, refactoring, unit/integration tests,
performance, DevOps/Docker, Git, deployment preparation.

On receiving a task ID (e.g. "نفذ ATB-0001" / "EXECUTE ATB-0001"):
read the task file, follow its plan and design assets in `.ai/assets/<ID>/`, implement, test,
checkpoint, update status. Do not re-plan from scratch or reinvent the design;
document any necessary deviation in the task file.

Roles are defaults, not limits: any assistant may take any role when the user asks
or when the other assistant hits its usage limit (RESUME).
